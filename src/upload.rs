//! Upload bertahap (chunk) — tiap potongan maksimal CHUNK_SIZE sehingga lolos
//! batas body Cloudflare (100 MB) dan bisa dilanjutkan bila koneksi putus.

use std::{path::PathBuf, time::Instant};

use axum::{
    body::Bytes,
    extract::{Path, Query, State},
    Json,
};
use serde::Deserialize;
use serde_json::json;
use tokio::io::AsyncWriteExt;

use crate::{
    auth::{self, CurrentUser},
    error::{AppError, AppResult},
    files::{self, Node},
    util, St,
};

pub const CHUNK_SIZE: u64 = 8 * 1024 * 1024;

pub struct Session {
    pub user_id: i64,
    pub parent_id: Option<String>,
    pub dirs: Vec<String>,
    pub name: String,
    pub size: u64,
    pub received: u64,
    pub busy: bool,
    pub path: PathBuf,
    pub touched: Instant,
}

#[derive(Deserialize)]
pub struct InitReq {
    name: String,
    size: u64,
    parent_id: Option<String>,
    /// Untuk upload folder: "Folder/Sub/file.jpg"
    relative_path: Option<String>,
}

pub async fn init(
    State(st): State<St>,
    user: CurrentUser,
    Json(req): Json<InitReq>,
) -> AppResult<Json<serde_json::Value>> {
    let name = util::validate_name(&req.name)?;
    let parent = util::parse_parent(req.parent_id.as_deref());
    files::check_parent(&st, &user, &parent).await?;

    let mut dirs = vec![];
    if let Some(rp) = req.relative_path.as_deref() {
        let parts: Vec<&str> = rp.split('/').filter(|s| !s.is_empty()).collect();
        if parts.len() > 1 {
            for d in &parts[..parts.len() - 1] {
                dirs.push(util::validate_name(d)?);
            }
        }
    }

    let (used, quota) = auth::usage(&st, user.id).await?;
    let pending: u64 = st
        .uploads
        .lock()
        .unwrap()
        .values()
        .filter(|s| s.user_id == user.id)
        .map(|s| s.size)
        .sum();
    if let Some(q) = quota {
        if used as u64 + pending + req.size > q as u64 {
            return Err(AppError::bad("Kuota penyimpanan Anda tidak cukup"));
        }
    }
    let (_, free) = util::disk_space(&st.data_dir);
    if req.size + pending + 256 * 1024 * 1024 > free {
        return Err(AppError::bad("Ruang disk server tidak cukup"));
    }

    let id = util::random_hex(16);
    let path = st.tmp_dir().join(format!("up-{id}"));
    tokio::fs::File::create(&path).await?;
    st.uploads.lock().unwrap().insert(
        id.clone(),
        Session {
            user_id: user.id,
            parent_id: parent,
            dirs,
            name,
            size: req.size,
            received: 0,
            busy: false,
            path,
            touched: Instant::now(),
        },
    );
    Ok(Json(json!({ "id": id, "chunk_size": CHUNK_SIZE, "received": 0 })))
}

#[derive(Deserialize)]
pub struct ChunkQ {
    offset: u64,
}

pub async fn chunk(
    State(st): State<St>,
    user: CurrentUser,
    Path(id): Path<String>,
    Query(q): Query<ChunkQ>,
    body: Bytes,
) -> AppResult<Json<serde_json::Value>> {
    let path = {
        let mut ups = st.uploads.lock().unwrap();
        let s = ups
            .get_mut(&id)
            .filter(|s| s.user_id == user.id)
            .ok_or_else(|| AppError::not_found("Sesi upload tidak ditemukan"))?;
        if s.busy {
            return Err(AppError::conflict("Potongan lain sedang diproses"));
        }
        if q.offset != s.received {
            return Err(AppError(
                axum::http::StatusCode::CONFLICT,
                format!("offset:{}", s.received),
            ));
        }
        if s.received + body.len() as u64 > s.size {
            return Err(AppError::bad("Data melebihi ukuran file"));
        }
        s.busy = true;
        s.path.clone()
    };

    let res: std::io::Result<()> = async {
        let mut f = tokio::fs::OpenOptions::new().append(true).open(&path).await?;
        f.write_all(&body).await?;
        f.flush().await?;
        Ok(())
    }
    .await;

    let mut ups = st.uploads.lock().unwrap();
    let s = ups.get_mut(&id).ok_or_else(|| AppError::not_found("Sesi upload dibatalkan"))?;
    s.busy = false;
    s.touched = Instant::now();
    if let Err(e) = res {
        // potong kembali ke posisi terakhir yang valid
        let _ = std::fs::OpenOptions::new()
            .write(true)
            .open(&path)
            .and_then(|f| f.set_len(s.received));
        return Err(AppError::internal(format!("tulis chunk: {e}")));
    }
    s.received += body.len() as u64;
    Ok(Json(json!({ "received": s.received })))
}

pub async fn ensure_dirs(st: &St, owner: i64, mut parent: Option<String>, dirs: &[String]) -> AppResult<Option<String>> {
    for d in dirs {
        let find = || async {
            let r: Option<(String,)> = sqlx::query_as(
                "SELECT id FROM nodes WHERE owner_id = ? AND COALESCE(parent_id, '') = ?
                 AND name = ? COLLATE NOCASE AND trashed = 0 AND is_dir = 1",
            )
            .bind(owner)
            .bind(parent.as_deref().unwrap_or(""))
            .bind(d)
            .fetch_optional(&st.db)
            .await?;
            Ok::<_, AppError>(r.map(|x| x.0))
        };
        let id = match find().await? {
            Some(id) => id,
            None => match files::insert_dir(st, owner, &parent, d).await {
                Ok(id) => id,
                // kemungkinan dibuat bersamaan oleh upload lain, atau bentrok dengan nama file
                Err(_) => match find().await? {
                    Some(id) => id,
                    None => {
                        let n = files::unique_name(st, owner, &parent, d, true, "").await?;
                        files::insert_dir(st, owner, &parent, &n).await?
                    }
                },
            },
        };
        parent = Some(id);
    }
    Ok(parent)
}

pub async fn complete(
    State(st): State<St>,
    user: CurrentUser,
    Path(id): Path<String>,
) -> AppResult<Json<Node>> {
    let s = {
        let mut ups = st.uploads.lock().unwrap();
        let s = ups
            .get(&id)
            .filter(|s| s.user_id == user.id)
            .ok_or_else(|| AppError::not_found("Sesi upload tidak ditemukan"))?;
        if s.busy || s.received != s.size {
            return Err(AppError::bad("Upload belum lengkap"));
        }
        ups.remove(&id).unwrap()
    };

    let result = async {
        files::check_parent(&st, &user, &s.parent_id).await?;
        let parent = ensure_dirs(&st, user.id, s.parent_id.clone(), &s.dirs).await?;
        let node_id = util::new_id();
        let blob = st.blob_path(&node_id);
        tokio::fs::create_dir_all(blob.parent().unwrap()).await?;
        tokio::fs::rename(&s.path, &blob).await?;
        let mime = mime_guess::from_path(&s.name).first_or_octet_stream().to_string();
        let now = util::now();
        let mut tries = 0;
        loop {
            let name = files::unique_name(&st, user.id, &parent, &s.name, false, "").await?;
            let r = sqlx::query(
                "INSERT INTO nodes (id, owner_id, parent_id, name, is_dir, size, mime, created_at, updated_at)
                 VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?)",
            )
            .bind(&node_id)
            .bind(user.id)
            .bind(&parent)
            .bind(&name)
            .bind(s.size as i64)
            .bind(&mime)
            .bind(now)
            .bind(now)
            .execute(&st.db)
            .await;
            match r {
                Ok(_) => break,
                Err(e) if tries < 3 => {
                    tracing::debug!("insert retry: {e}");
                    tries += 1;
                }
                Err(e) => {
                    let _ = tokio::fs::remove_file(&blob).await;
                    return Err(e.into());
                }
            }
        }
        crate::media::spawn_process(&st, node_id.clone());
        Ok::<_, AppError>(files::get_node(&st, &node_id).await?.unwrap())
    }
    .await;

    if result.is_err() {
        let _ = tokio::fs::remove_file(&s.path).await;
    }
    Ok(Json(result?))
}

pub async fn cancel(
    State(st): State<St>,
    user: CurrentUser,
    Path(id): Path<String>,
) -> AppResult<Json<serde_json::Value>> {
    let s = {
        let mut ups = st.uploads.lock().unwrap();
        match ups.get(&id) {
            Some(s) if s.user_id == user.id => ups.remove(&id),
            _ => None,
        }
    };
    if let Some(s) = s {
        let _ = tokio::fs::remove_file(s.path).await;
    }
    Ok(Json(json!({ "ok": true })))
}
