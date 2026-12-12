//! Backup otomatis dari iPhone lewat aplikasi Pintasan (Shortcuts).
//!
//! Pintasan memakai token pribadi (header `Authorization: Bearer <token>`). Token hanya berlaku
//! untuk endpoint `/api/backup/*`, tidak bisa membuka atau menghapus file lain.
//! Respons sengaja berupa teks pendek ("baru", "ada", "ok") agar mudah dibandingkan di Pintasan.

use axum::{
    body::Body,
    extract::{FromRequestParts, Path, Query, State},
    http::{header, request::Parts, HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use serde_json::json;
use tokio::io::AsyncWriteExt;

use crate::{
    auth::{self, CurrentUser},
    error::{AppError, AppResult},
    files, media, upload, util, St,
};

/// Batas body Cloudflare (paket gratis) 100 MB.
pub const MAX_UPLOAD: u64 = 100 * 1000 * 1000;
const DEFAULT_FOLDER: &str = "Kamera iPhone";

// ---------- token ----------

pub struct TokenUser {
    pub id: i64,
}

impl FromRequestParts<St> for TokenUser {
    type Rejection = Response;
    async fn from_request_parts(parts: &mut Parts, st: &St) -> Result<Self, Self::Rejection> {
        let deny = |m: &str| (StatusCode::UNAUTHORIZED, m.to_string()).into_response();
        let token = parts
            .headers
            .get(header::AUTHORIZATION)
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.strip_prefix("Bearer ").or_else(|| v.strip_prefix("bearer ")))
            .map(|v| v.trim().to_string())
            .ok_or_else(|| deny("token tidak ada"))?;
        let row: Option<(i64, i64)> =
            sqlx::query_as("SELECT id, user_id FROM api_tokens WHERE token_hash = ?")
                .bind(util::sha256_hex(&token))
                .fetch_optional(&st.db)
                .await
                .map_err(|_| (StatusCode::INTERNAL_SERVER_ERROR, "error").into_response())?;
        let (tid, uid) = row.ok_or_else(|| deny("token tidak valid"))?;
        let _ = sqlx::query("UPDATE api_tokens SET last_used_at = ? WHERE id = ?")
            .bind(util::now())
            .bind(tid)
            .execute(&st.db)
            .await;
        Ok(TokenUser { id: uid })
    }
}

#[derive(sqlx::FromRow, Serialize)]
pub struct TokenRow {
    id: i64,
    name: String,
    created_at: i64,
    last_used_at: Option<i64>,
}

pub async fn list_tokens(State(st): State<St>, user: CurrentUser) -> AppResult<Json<serde_json::Value>> {
    let tokens = sqlx::query_as::<_, TokenRow>(
        "SELECT id, name, created_at, last_used_at FROM api_tokens WHERE user_id = ? ORDER BY created_at DESC",
    )
    .bind(user.id)
    .fetch_all(&st.db)
    .await?;
    Ok(Json(json!({ "tokens": tokens })))
}

#[derive(Deserialize)]
pub struct NewToken {
    name: Option<String>,
}

pub async fn create_token(
    State(st): State<St>,
    user: CurrentUser,
    Json(req): Json<NewToken>,
) -> AppResult<Json<serde_json::Value>> {
    let name = req.name.as_deref().map(str::trim).filter(|n| !n.is_empty()).unwrap_or("iPhone");
    if name.len() > 60 {
        return Err(AppError::bad("Nama token terlalu panjang"));
    }
    let token = format!("idv_{}", util::random_hex(24));
    sqlx::query("INSERT INTO api_tokens (user_id, name, token_hash, created_at) VALUES (?, ?, ?, ?)")
        .bind(user.id)
        .bind(name)
        .bind(util::sha256_hex(&token))
        .bind(util::now())
        .execute(&st.db)
        .await?;
    Ok(Json(json!({ "token": token, "name": name })))
}

pub async fn delete_token(
    State(st): State<St>,
    user: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<Json<serde_json::Value>> {
    sqlx::query("DELETE FROM api_tokens WHERE id = ? AND user_id = ?")
        .bind(id)
        .bind(user.id)
        .execute(&st.db)
        .await?;
    Ok(Json(json!({ "ok": true })))
}

pub async fn status(State(st): State<St>, user: CurrentUser) -> AppResult<Json<serde_json::Value>> {
    let (count, last): (i64, Option<i64>) =
        sqlx::query_as("SELECT COUNT(*), MAX(created_at) FROM backup_seen WHERE user_id = ?")
            .bind(user.id)
            .fetch_one(&st.db)
            .await?;
    Ok(Json(json!({ "count": count, "last": last })))
}

// ---------- endpoint untuk Pintasan ----------

fn text(code: StatusCode, s: &str) -> Response {
    (code, [(header::CONTENT_TYPE, "text/plain; charset=utf-8")], s.to_string()).into_response()
}

pub async fn ping(State(st): State<St>, user: TokenUser) -> AppResult<Response> {
    let (name,): (String,) = sqlx::query_as("SELECT username FROM users WHERE id = ?")
        .bind(user.id)
        .fetch_one(&st.db)
        .await?;
    Ok(text(StatusCode::OK, &format!("ok {name}")))
}

#[derive(Deserialize)]
pub struct BackupQ {
    name: Option<String>,
    taken: Option<String>,
    folder: Option<String>,
}

/// Kunci anti-duplikat: nama tanpa ekstensi (huruf kecil) + waktu diambil.
fn dedupe_key(name: &str, taken: Option<i64>, size: Option<u64>) -> Option<String> {
    let base = util::split_ext(name.trim()).0.to_lowercase();
    if base.is_empty() {
        return None;
    }
    match (taken, size) {
        (Some(t), _) => Some(format!("{base}|t{t}")),
        (None, Some(s)) => Some(format!("{base}|s{s}")),
        _ => None,
    }
}

async fn seen(st: &St, uid: i64, key: &str) -> AppResult<bool> {
    let r: Option<(i64,)> = sqlx::query_as("SELECT 1 FROM backup_seen WHERE user_id = ? AND key = ?")
        .bind(uid)
        .bind(key)
        .fetch_optional(&st.db)
        .await?;
    Ok(r.is_some())
}

/// GET /api/backup/check?name=IMG_0001&taken=2026-12-12T10:11:12+07:00 -> "baru" | "ada"
pub async fn check(State(st): State<St>, user: TokenUser, Query(q): Query<BackupQ>) -> AppResult<Response> {
    let taken = q.taken.as_deref().and_then(util::parse_datetime);
    let Some(key) = q.name.as_deref().and_then(|n| dedupe_key(n, taken, None)) else {
        return Ok(text(StatusCode::OK, "baru"));
    };
    Ok(text(StatusCode::OK, if seen(&st, user.id, &key).await? { "ada" } else { "baru" }))
}

/// POST /api/backup/upload?name=IMG_0001&taken=... (body = isi file mentah) -> "ok" | "ada"
pub async fn upload(
    State(st): State<St>,
    user: TokenUser,
    Query(q): Query<BackupQ>,
    headers: HeaderMap,
    body: Body,
) -> AppResult<Response> {
    let declared: Option<u64> = headers
        .get(header::CONTENT_LENGTH)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.parse().ok());
    if declared.is_some_and(|l| l > MAX_UPLOAD) {
        return Ok(text(StatusCode::PAYLOAD_TOO_LARGE, "terlalu besar (maks 100 MB)"));
    }
    let (used, quota) = auth::usage(&st, user.id).await?;
    if let (Some(q), Some(l)) = (quota, declared) {
        if used as u64 + l > q as u64 {
            return Ok(text(StatusCode::INSUFFICIENT_STORAGE, "kuota penuh"));
        }
    }

    // simpan body ke file sementara sambil menghitung ukuran
    let tmp = st.tmp_dir().join(format!("bk-{}", util::random_hex(12)));
    let written: Result<(u64, Vec<u8>), Response> = async {
        let mut f = tokio::fs::File::create(&tmp).await.map_err(|e| AppError::from(e).into_response())?;
        let mut total = 0u64;
        let mut head = Vec::with_capacity(64);
        let mut stream = body.into_data_stream();
        while let Some(chunk) = stream.next().await {
            let chunk = chunk.map_err(|_| text(StatusCode::BAD_REQUEST, "upload terputus"))?;
            total += chunk.len() as u64;
            if total > MAX_UPLOAD {
                return Err(text(StatusCode::PAYLOAD_TOO_LARGE, "terlalu besar (maks 100 MB)"));
            }
            if head.len() < 64 {
                head.extend_from_slice(&chunk[..chunk.len().min(64 - head.len())]);
            }
            f.write_all(&chunk).await.map_err(|e| AppError::from(e).into_response())?;
        }
        f.flush().await.map_err(|e| AppError::from(e).into_response())?;
        Ok((total, head))
    }
    .await;
    let (size, head) = match written {
        Ok(v) => v,
        Err(resp) => {
            let _ = tokio::fs::remove_file(&tmp).await;
            return Ok(resp);
        }
    };
    let cleanup = || async { let _ = tokio::fs::remove_file(&tmp).await; };
    if size == 0 {
        cleanup().await;
        return Ok(text(StatusCode::BAD_REQUEST, "file kosong"));
    }

    // nama & jenis file: percayai isi file, bukan nama (Pintasan bisa mengonversi HEIC -> JPEG)
    let sniffed = media::sniff(&head);
    let raw_name = q
        .name
        .as_deref()
        .map(|n| n.trim().replace('/', "_"))
        .filter(|n| !n.is_empty())
        .unwrap_or_else(|| format!("IMG_{}", util::now()));
    let (stem, ext) = util::split_ext(&raw_name);
    let name = match sniffed {
        Some((_, sext)) if !ext.eq_ignore_ascii_case(&format!(".{sext}"))
            && !(sext == "jpg" && ext.eq_ignore_ascii_case(".jpeg")) =>
        {
            format!("{stem}.{sext}")
        }
        _ if ext.is_empty() => format!("{stem}.bin"),
        _ => raw_name.clone(),
    };
    let name = match util::validate_name(&name) {
        Ok(n) => n,
        Err(e) => {
            cleanup().await;
            return Err(e);
        }
    };
    let mime = sniffed
        .map(|(m, _)| m.to_string())
        .unwrap_or_else(|| mime_guess::from_path(&name).first_or_octet_stream().to_string());

    // tanggal diambil: dari Pintasan, kalau tidak ada dari metadata file
    let mut taken = q.taken.as_deref().and_then(util::parse_datetime);
    let key_taken = taken;
    if taken.is_none() {
        if media::is_video(&mime) {
            taken = media::video_meta(&tmp).await.0;
        } else {
            let p = tmp.clone();
            taken = tokio::task::spawn_blocking(move || media::exif_taken(&p)).await.ok().flatten();
        }
    }

    let key = dedupe_key(&raw_name, key_taken, if key_taken.is_none() { Some(size) } else { None });
    if let Some(k) = &key {
        if seen(&st, user.id, k).await? {
            cleanup().await;
            return Ok(text(StatusCode::OK, "ada"));
        }
    }

    let folder = q
        .folder
        .as_deref()
        .map(str::trim)
        .filter(|f| !f.is_empty())
        .unwrap_or(DEFAULT_FOLDER)
        .to_string();
    let (y, m) = util::year_month(taken.unwrap_or_else(util::now), media::default_offset_min());
    let dirs = match (util::validate_name(&folder), util::validate_name(&format!("{y:04}-{m:02}"))) {
        (Ok(a), Ok(b)) => vec![a, b],
        _ => {
            cleanup().await;
            return Err(AppError::bad("Nama folder tidak valid"));
        }
    };

    let result: AppResult<String> = async {
        let parent = upload::ensure_dirs(&st, user.id, None, &dirs).await?;
        let node_id = util::new_id();
        let blob = st.blob_path(&node_id);
        tokio::fs::create_dir_all(blob.parent().unwrap()).await?;
        tokio::fs::rename(&tmp, &blob).await?;
        let final_name = files::unique_name(&st, user.id, &parent, &name, false, "").await?;
        let now = util::now();
        let ins = sqlx::query(
            "INSERT INTO nodes (id, owner_id, parent_id, name, is_dir, size, mime, taken_at, created_at, updated_at)
             VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?)",
        )
        .bind(&node_id)
        .bind(user.id)
        .bind(&parent)
        .bind(&final_name)
        .bind(size as i64)
        .bind(&mime)
        .bind(taken)
        .bind(now)
        .bind(now)
        .execute(&st.db)
        .await;
        if let Err(e) = ins {
            let _ = tokio::fs::remove_file(&blob).await;
            return Err(e.into());
        }
        if let Some(k) = &key {
            sqlx::query("INSERT OR IGNORE INTO backup_seen (user_id, key, node_id, created_at) VALUES (?, ?, ?, ?)")
                .bind(user.id)
                .bind(k)
                .bind(&node_id)
                .bind(now)
                .execute(&st.db)
                .await?;
        }
        Ok(node_id)
    }
    .await;

    match result {
        Ok(id) => {
            media::spawn_process(&st, id);
            Ok(text(StatusCode::OK, "ok"))
        }
        Err(e) => {
            cleanup().await;
            Err(e)
        }
    }
}
