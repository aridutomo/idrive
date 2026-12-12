use std::io::{Seek, SeekFrom};

use axum::{
    body::Body,
    extract::{Path, Query, Request, State},
    http::{header, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use serde::{Deserialize, Serialize};
use serde_json::json;
use tower::ServiceExt;
use tower_http::services::ServeFile;

use crate::{
    auth::CurrentUser,
    error::{AppError, AppResult},
    media, util, St,
};

#[derive(sqlx::FromRow, Serialize, Clone, Debug)]
pub struct Node {
    pub id: String,
    pub parent_id: Option<String>,
    pub name: String,
    pub is_dir: bool,
    pub size: i64,
    pub mime: Option<String>,
    pub starred: bool,
    pub created_at: i64,
    pub updated_at: i64,
    pub trashed_at: Option<i64>,
    pub trashed: i64,
    pub share: Option<String>,
    pub taken_at: Option<i64>,
    pub duration: Option<f64>,
}

pub const SELECT_NODE: &str = "SELECT n.id, n.parent_id, n.name, n.is_dir, n.size, n.mime, n.starred,
    n.created_at, n.updated_at, n.trashed_at, n.trashed, s.token AS share, n.taken_at, n.duration
    FROM nodes n LEFT JOIN shares s ON s.node_id = n.id";

const ORDER: &str = "ORDER BY n.is_dir DESC, n.name COLLATE NOCASE";

pub async fn get_node(st: &St, id: &str) -> AppResult<Option<Node>> {
    Ok(sqlx::query_as::<_, Node>(&format!("{SELECT_NODE} WHERE n.id = ?"))
        .bind(id)
        .fetch_optional(&st.db)
        .await?)
}

/// Node milik user (aktif bila `alive`).
pub async fn get_owned(st: &St, user: &CurrentUser, id: &str, alive: bool) -> AppResult<Node> {
    let n = sqlx::query_as::<_, Node>(&format!("{SELECT_NODE} WHERE n.id = ? AND n.owner_id = ?"))
        .bind(id)
        .bind(user.id)
        .fetch_optional(&st.db)
        .await?
        .ok_or_else(|| AppError::not_found("File tidak ditemukan"))?;
    if alive && n.trashed != 0 {
        return Err(AppError::not_found("File ada di sampah"));
    }
    Ok(n)
}

/// Folder tujuan (None = root) harus milik user, aktif, dan berupa folder.
pub async fn check_parent(st: &St, user: &CurrentUser, parent: &Option<String>) -> AppResult<()> {
    if let Some(p) = parent {
        let n = get_owned(st, user, p, true).await?;
        if !n.is_dir {
            return Err(AppError::bad("Tujuan bukan folder"));
        }
    }
    Ok(())
}

#[derive(sqlx::FromRow, Serialize)]
pub struct Crumb {
    pub id: String,
    pub name: String,
}

/// Rantai folder dari paling atas sampai `id` (termasuk id).
pub async fn ancestors(st: &St, id: &str) -> AppResult<Vec<Crumb>> {
    Ok(sqlx::query_as::<_, Crumb>(
        "WITH RECURSIVE a(id, parent_id, name, depth) AS (
            SELECT id, parent_id, name, 0 FROM nodes WHERE id = ?
            UNION ALL
            SELECT n.id, n.parent_id, n.name, a.depth + 1 FROM nodes n JOIN a ON n.id = a.parent_id
         ) SELECT id, name FROM a ORDER BY depth DESC",
    )
    .bind(id)
    .fetch_all(&st.db)
    .await?)
}

pub async fn unique_name(
    st: &St,
    owner: i64,
    parent: &Option<String>,
    name: &str,
    is_dir: bool,
    exclude: &str,
) -> AppResult<String> {
    let (stem, ext) = if is_dir { (name, "") } else { util::split_ext(name) };
    for i in 0..10_000 {
        let cand = if i == 0 { name.to_string() } else { format!("{stem} ({i}){ext}") };
        let exists: Option<(i64,)> = sqlx::query_as(
            "SELECT 1 FROM nodes WHERE owner_id = ? AND COALESCE(parent_id, '') = ?
             AND name = ? COLLATE NOCASE AND trashed = 0 AND id != ?",
        )
        .bind(owner)
        .bind(parent.as_deref().unwrap_or(""))
        .bind(&cand)
        .bind(exclude)
        .fetch_optional(&st.db)
        .await?;
        if exists.is_none() {
            return Ok(cand);
        }
    }
    Err(AppError::conflict("Nama sudah dipakai"))
}

// ---------- daftar ----------

pub async fn list_folder(
    State(st): State<St>,
    user: CurrentUser,
    Path(id): Path<String>,
) -> AppResult<Json<serde_json::Value>> {
    let parent = util::parse_parent(Some(&id));
    let (folder, path) = match &parent {
        Some(p) => {
            let f = get_owned(&st, &user, p, true).await?;
            if !f.is_dir {
                return Err(AppError::bad("Bukan folder"));
            }
            (Some(f), ancestors(&st, p).await?)
        }
        None => (None, vec![]),
    };
    let items = sqlx::query_as::<_, Node>(&format!(
        "{SELECT_NODE} WHERE n.owner_id = ? AND COALESCE(n.parent_id, '') = ? AND n.trashed = 0 {ORDER}"
    ))
    .bind(user.id)
    .bind(parent.as_deref().unwrap_or(""))
    .fetch_all(&st.db)
    .await?;
    Ok(Json(json!({ "folder": folder, "path": path, "items": items })))
}

async fn simple_list(st: &St, user: &CurrentUser, filter: &str) -> AppResult<Json<serde_json::Value>> {
    let items = sqlx::query_as::<_, Node>(&format!("{SELECT_NODE} WHERE n.owner_id = ? AND {filter}"))
        .bind(user.id)
        .fetch_all(&st.db)
        .await?;
    Ok(Json(json!({ "items": items })))
}

pub async fn recent(State(st): State<St>, user: CurrentUser) -> AppResult<Json<serde_json::Value>> {
    simple_list(&st, &user, "n.trashed = 0 AND n.is_dir = 0 ORDER BY n.updated_at DESC LIMIT 100").await
}

pub async fn starred(State(st): State<St>, user: CurrentUser) -> AppResult<Json<serde_json::Value>> {
    simple_list(&st, &user, &format!("n.trashed = 0 AND n.starred = 1 {ORDER}")).await
}

pub async fn trash(State(st): State<St>, user: CurrentUser) -> AppResult<Json<serde_json::Value>> {
    simple_list(&st, &user, "n.trashed = 1 ORDER BY n.trashed_at DESC").await
}

#[derive(Deserialize)]
pub struct SearchQ {
    q: String,
}

pub async fn search(
    State(st): State<St>,
    user: CurrentUser,
    Query(q): Query<SearchQ>,
) -> AppResult<Json<serde_json::Value>> {
    let term = q.q.trim();
    if term.is_empty() {
        return Ok(Json(json!({ "items": [] })));
    }
    let like = format!(
        "%{}%",
        term.replace('\\', "\\\\").replace('%', "\\%").replace('_', "\\_")
    );
    let items = sqlx::query_as::<_, Node>(&format!(
        "{SELECT_NODE} WHERE n.owner_id = ? AND n.trashed = 0 AND n.name LIKE ? ESCAPE '\\'
         ORDER BY n.is_dir DESC, n.updated_at DESC LIMIT 200"
    ))
    .bind(user.id)
    .bind(like)
    .fetch_all(&st.db)
    .await?;
    Ok(Json(json!({ "items": items })))
}

// ---------- ubah ----------

#[derive(Deserialize)]
pub struct NewFolder {
    parent_id: Option<String>,
    name: String,
}

pub async fn create_folder(
    State(st): State<St>,
    user: CurrentUser,
    Json(req): Json<NewFolder>,
) -> AppResult<Json<Node>> {
    let name = util::validate_name(&req.name)?;
    let parent = util::parse_parent(req.parent_id.as_deref());
    check_parent(&st, &user, &parent).await?;
    let name = unique_name(&st, user.id, &parent, &name, true, "").await?;
    let id = insert_dir(&st, user.id, &parent, &name).await?;
    Ok(Json(get_node(&st, &id).await?.unwrap()))
}

pub async fn insert_dir(st: &St, owner: i64, parent: &Option<String>, name: &str) -> AppResult<String> {
    let id = util::new_id();
    let now = util::now();
    sqlx::query(
        "INSERT INTO nodes (id, owner_id, parent_id, name, is_dir, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, ?, ?)",
    )
    .bind(&id)
    .bind(owner)
    .bind(parent)
    .bind(name)
    .bind(now)
    .bind(now)
    .execute(&st.db)
    .await?;
    Ok(id)
}

#[derive(Deserialize)]
pub struct UpdateReq {
    name: Option<String>,
    /// Pindah ke folder: "root" atau id folder.
    parent_id: Option<String>,
    starred: Option<bool>,
}

pub async fn update_node(
    State(st): State<St>,
    user: CurrentUser,
    Path(id): Path<String>,
    Json(req): Json<UpdateReq>,
) -> AppResult<Json<Node>> {
    let node = get_owned(&st, &user, &id, true).await?;
    let now = util::now();

    if let Some(s) = req.starred {
        sqlx::query("UPDATE nodes SET starred = ? WHERE id = ?")
            .bind(s)
            .bind(&id)
            .execute(&st.db)
            .await?;
    }

    let mut parent = node.parent_id.clone();
    let mut name = node.name.clone();
    let mut changed = false;

    if let Some(p) = req.parent_id.as_deref() {
        let target = util::parse_parent(Some(p));
        if target != node.parent_id {
            check_parent(&st, &user, &target).await?;
            if let Some(t) = &target {
                if ancestors(&st, t).await?.iter().any(|c| c.id == id) {
                    return Err(AppError::bad("Tidak bisa memindahkan folder ke dalam dirinya sendiri"));
                }
            }
            parent = target;
            name = unique_name(&st, user.id, &parent, &name, node.is_dir, &id).await?;
            changed = true;
        }
    }
    if let Some(n) = req.name.as_deref() {
        let n = util::validate_name(n)?;
        if n != name {
            let u = unique_name(&st, user.id, &parent, &n, node.is_dir, &id).await?;
            if u.to_lowercase() != n.to_lowercase() {
                return Err(AppError::conflict("Nama sudah dipakai di folder ini"));
            }
            name = n;
            changed = true;
        }
    }
    if changed {
        sqlx::query("UPDATE nodes SET name = ?, parent_id = ?, updated_at = ? WHERE id = ?")
            .bind(&name)
            .bind(&parent)
            .bind(now)
            .bind(&id)
            .execute(&st.db)
            .await?;
    }
    Ok(Json(get_node(&st, &id).await?.unwrap()))
}

/// CTE: semua turunan `?` yang tidak dibuang langsung (trashed != 1).
const DESC_NOT_EXPLICIT: &str = "WITH RECURSIVE d(id) AS (
    SELECT id FROM nodes WHERE parent_id = ?1 AND trashed != 1
    UNION ALL SELECT n.id FROM nodes n JOIN d ON n.parent_id = d.id WHERE n.trashed != 1)";

pub async fn trash_node(
    State(st): State<St>,
    user: CurrentUser,
    Path(id): Path<String>,
) -> AppResult<Json<serde_json::Value>> {
    get_owned(&st, &user, &id, true).await?;
    let mut tx = st.db.begin().await?;
    sqlx::query("UPDATE nodes SET trashed = 1, trashed_at = ? WHERE id = ?")
        .bind(util::now())
        .bind(&id)
        .execute(&mut *tx)
        .await?;
    sqlx::query(&format!("{DESC_NOT_EXPLICIT} UPDATE nodes SET trashed = 2 WHERE id IN (SELECT id FROM d)"))
        .bind(&id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(Json(json!({ "ok": true })))
}

pub async fn restore_node(
    State(st): State<St>,
    user: CurrentUser,
    Path(id): Path<String>,
) -> AppResult<Json<Node>> {
    let node = get_owned(&st, &user, &id, false).await?;
    if node.trashed != 1 {
        return Err(AppError::bad("Item tidak ada di sampah"));
    }
    // Bila folder induk sudah tidak aktif, pulihkan ke root.
    let mut parent = node.parent_id.clone();
    if let Some(p) = &parent {
        let alive = get_node(&st, p).await?.map(|n| n.trashed == 0).unwrap_or(false);
        if !alive {
            parent = None;
        }
    }
    let name = unique_name(&st, user.id, &parent, &node.name, node.is_dir, &id).await?;
    let mut tx = st.db.begin().await?;
    sqlx::query("UPDATE nodes SET trashed = 0, trashed_at = NULL, parent_id = ?, name = ? WHERE id = ?")
        .bind(&parent)
        .bind(&name)
        .bind(&id)
        .execute(&mut *tx)
        .await?;
    sqlx::query(&format!("{DESC_NOT_EXPLICIT} UPDATE nodes SET trashed = 0 WHERE id IN (SELECT id FROM d)"))
        .bind(&id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(Json(get_node(&st, &id).await?.unwrap()))
}

/// Hapus permanen node beserta semua turunannya, termasuk file fisiknya.
pub async fn purge_subtree(st: &St, id: &str) -> AppResult<()> {
    let files: Vec<(String,)> = sqlx::query_as(
        "WITH RECURSIVE d(id, is_dir) AS (
            SELECT id, is_dir FROM nodes WHERE id = ?
            UNION ALL SELECT n.id, n.is_dir FROM nodes n JOIN d ON n.parent_id = d.id)
         SELECT id FROM d WHERE is_dir = 0",
    )
    .bind(id)
    .fetch_all(&st.db)
    .await?;
    sqlx::query("DELETE FROM nodes WHERE id = ?").bind(id).execute(&st.db).await?;
    for (fid,) in files {
        let _ = tokio::fs::remove_file(st.blob_path(&fid)).await;
        let _ = tokio::fs::remove_file(st.thumb_path(&fid)).await;
        let _ = tokio::fs::remove_file(st.preview_path(&fid)).await;
    }
    Ok(())
}

pub async fn delete_node(
    State(st): State<St>,
    user: CurrentUser,
    Path(id): Path<String>,
) -> AppResult<Json<serde_json::Value>> {
    let node = get_owned(&st, &user, &id, false).await?;
    if node.trashed == 0 {
        return Err(AppError::bad("Pindahkan ke sampah terlebih dahulu"));
    }
    purge_subtree(&st, &id).await?;
    Ok(Json(json!({ "ok": true })))
}

pub async fn empty_trash(State(st): State<St>, user: CurrentUser) -> AppResult<Json<serde_json::Value>> {
    let ids: Vec<(String,)> = sqlx::query_as("SELECT id FROM nodes WHERE owner_id = ? AND trashed = 1")
        .bind(user.id)
        .fetch_all(&st.db)
        .await?;
    for (id,) in &ids {
        purge_subtree(&st, id).await?;
    }
    Ok(Json(json!({ "ok": true, "deleted": ids.len() })))
}

pub async fn purge_old_trash(st: &St) -> AppResult<()> {
    let ids: Vec<(String,)> = sqlx::query_as("SELECT id FROM nodes WHERE trashed = 1 AND trashed_at < ?")
        .bind(util::now() - 30 * 86400)
        .fetch_all(&st.db)
        .await?;
    for (id,) in ids {
        purge_subtree(st, &id).await?;
    }
    Ok(())
}

// ---------- konten ----------

#[derive(Deserialize)]
pub struct DlQuery {
    #[serde(default)]
    pub download: Option<String>,
}

fn inline_safe(mime: &str) -> bool {
    (mime.starts_with("image/") && mime != "image/svg+xml")
        || mime.starts_with("video/")
        || mime.starts_with("audio/")
        || mime == "application/pdf"
        || mime == "text/plain"
}

pub async fn serve_blob(st: &St, node: &Node, download: bool, req: Request) -> AppResult<Response> {
    if node.is_dir {
        return Err(AppError::bad("Folder tidak bisa diunduh langsung"));
    }
    let mime = node.mime.clone().unwrap_or_else(|| "application/octet-stream".into());
    let inline = !download && inline_safe(&mime);
    let res = ServeFile::new(st.blob_path(&node.id))
        .oneshot(req)
        .await
        .unwrap_or_else(|e| match e {});
    let mut res = res.map(Body::new);
    if res.status().is_success() || res.status() == StatusCode::PARTIAL_CONTENT {
        let h = res.headers_mut();
        let ct = if mime.starts_with("text/") { format!("{mime}; charset=utf-8") } else { mime.clone() };
        h.insert(header::CONTENT_TYPE, HeaderValue::from_str(&ct).unwrap_or(HeaderValue::from_static("application/octet-stream")));
        h.insert(
            header::CONTENT_DISPOSITION,
            util::content_disposition(if inline { "inline" } else { "attachment" }, &node.name),
        );
        h.insert(header::CACHE_CONTROL, HeaderValue::from_static("private, max-age=3600"));
        h.insert("x-content-type-options", HeaderValue::from_static("nosniff"));
        if mime != "application/pdf" {
            h.insert("content-security-policy", HeaderValue::from_static("sandbox; default-src 'none'"));
        }
    }
    Ok(res)
}

pub async fn content(
    State(st): State<St>,
    user: CurrentUser,
    Path(id): Path<String>,
    Query(q): Query<DlQuery>,
    req: Request,
) -> AppResult<Response> {
    let node = get_owned(&st, &user, &id, false).await?;
    serve_blob(&st, &node, q.download.is_some(), req).await
}

pub async fn serve_thumb(st: &St, node: &Node, req: Request) -> AppResult<Response> {
    let tp = media::ensure_thumb(st, node).await?;
    let res = ServeFile::new(tp).oneshot(req).await.unwrap_or_else(|e| match e {});
    let mut res = res.map(Body::new);
    let h = res.headers_mut();
    h.insert(header::CONTENT_TYPE, HeaderValue::from_static("image/jpeg"));
    h.insert(header::CACHE_CONTROL, HeaderValue::from_static("private, max-age=31536000, immutable"));
    Ok(res)
}

/// Gambar ukuran layar (HEIC dikonversi ke JPEG, foto besar diperkecil); lainnya file asli.
pub async fn serve_preview(st: &St, node: &Node, req: Request) -> AppResult<Response> {
    match media::ensure_preview(st, node).await? {
        Some(pv) => {
            let res = ServeFile::new(pv).oneshot(req).await.unwrap_or_else(|e| match e {});
            let mut res = res.map(Body::new);
            let h = res.headers_mut();
            h.insert(header::CONTENT_TYPE, HeaderValue::from_static("image/jpeg"));
            h.insert(header::CACHE_CONTROL, HeaderValue::from_static("private, max-age=31536000, immutable"));
            Ok(res)
        }
        None => serve_blob(st, node, false, req).await,
    }
}

pub async fn preview(
    State(st): State<St>,
    user: CurrentUser,
    Path(id): Path<String>,
    req: Request,
) -> AppResult<Response> {
    let node = get_owned(&st, &user, &id, false).await?;
    serve_preview(&st, &node, req).await
}

#[derive(Deserialize)]
pub struct PageQ {
    offset: Option<i64>,
    limit: Option<i64>,
}

/// Semua foto & video (galeri), terbaru dulu berdasarkan tanggal diambil.
pub async fn photos(
    State(st): State<St>,
    user: CurrentUser,
    Query(q): Query<PageQ>,
) -> AppResult<Json<serde_json::Value>> {
    let limit = q.limit.unwrap_or(300).clamp(1, 1000);
    let offset = q.offset.unwrap_or(0).max(0);
    let items = sqlx::query_as::<_, Node>(&format!(
        "{SELECT_NODE} WHERE n.owner_id = ? AND n.is_dir = 0 AND n.trashed = 0
           AND (n.mime LIKE 'image/%' OR n.mime LIKE 'video/%')
         ORDER BY COALESCE(n.taken_at, n.created_at) DESC, n.id DESC LIMIT ? OFFSET ?"
    ))
    .bind(user.id)
    .bind(limit)
    .bind(offset)
    .fetch_all(&st.db)
    .await?;
    let more = items.len() as i64 == limit;
    Ok(Json(json!({ "items": items, "more": more })))
}

pub async fn thumb(
    State(st): State<St>,
    user: CurrentUser,
    Path(id): Path<String>,
    req: Request,
) -> AppResult<Response> {
    let node = get_owned(&st, &user, &id, false).await?;
    serve_thumb(&st, &node, req).await
}

/// Buat ZIP (tanpa kompresi, cepat) dari sebuah folder lalu stream ke klien.
pub async fn build_zip(st: &St, node: &Node) -> AppResult<Response> {
    if !node.is_dir {
        return Err(AppError::bad("Bukan folder"));
    }
    let entries: Vec<(String, String, bool, i64)> = sqlx::query_as(
        "WITH RECURSIVE t(id, path, is_dir, size) AS (
            SELECT id, name, is_dir, size FROM nodes WHERE id = ?
            UNION ALL SELECT n.id, t.path || '/' || n.name, n.is_dir, n.size
              FROM nodes n JOIN t ON n.parent_id = t.id WHERE n.trashed = 0)
         SELECT id, path, is_dir, size FROM t",
    )
    .bind(&node.id)
    .fetch_all(&st.db)
    .await?;
    let total: i64 = entries.iter().map(|e| e.3).sum();
    let (_, free) = util::disk_space(&st.data_dir);
    if total as u64 + 64 * 1024 * 1024 > free {
        return Err(AppError::bad("Ruang disk tidak cukup untuk membuat ZIP"));
    }
    let tmp = st.tmp_dir().join(format!("zip-{}", util::random_hex(8)));
    let blobs: Vec<_> = entries
        .iter()
        .map(|(id, path, is_dir, size)| (st.blob_path(id), path.clone(), *is_dir, *size))
        .collect();
    let tmp2 = tmp.clone();
    let file = tokio::task::spawn_blocking(move || -> Result<std::fs::File, String> {
        use zip::write::SimpleFileOptions;
        let f = std::fs::OpenOptions::new()
            .read(true)
            .write(true)
            .create_new(true)
            .open(&tmp2)
            .map_err(|e| e.to_string())?;
        let mut zw = zip::ZipWriter::new(f);
        for (blob, path, is_dir, size) in blobs {
            let opts = SimpleFileOptions::default()
                .compression_method(zip::CompressionMethod::Stored)
                .large_file(size >= 0xFFFF_0000);
            if is_dir {
                zw.add_directory(path, opts).map_err(|e| e.to_string())?;
            } else {
                zw.start_file(path, opts).map_err(|e| e.to_string())?;
                let mut src = std::fs::File::open(&blob).map_err(|e| e.to_string())?;
                std::io::copy(&mut src, &mut zw).map_err(|e| e.to_string())?;
            }
        }
        let mut f = zw.finish().map_err(|e| e.to_string())?;
        f.seek(SeekFrom::Start(0)).map_err(|e| e.to_string())?;
        Ok(f)
    })
    .await?;
    // File sudah terbuka; path bisa langsung dihapus (Linux tetap menyimpan isinya sampai ditutup).
    let _ = std::fs::remove_file(&tmp);
    let file = file.map_err(AppError::internal)?;
    let len = file.metadata()?.len();
    let stream = tokio_util::io::ReaderStream::with_capacity(tokio::fs::File::from_std(file), 256 * 1024);
    Ok((
        [
            (header::CONTENT_TYPE, HeaderValue::from_static("application/zip")),
            (header::CONTENT_LENGTH, HeaderValue::from(len)),
            (header::CONTENT_DISPOSITION, util::content_disposition("attachment", &format!("{}.zip", node.name))),
        ],
        Body::from_stream(stream),
    )
        .into_response())
}

pub async fn zip(State(st): State<St>, user: CurrentUser, Path(id): Path<String>) -> AppResult<Response> {
    let node = get_owned(&st, &user, &id, true).await?;
    build_zip(&st, &node).await
}
