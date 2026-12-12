use axum::{
    extract::{Path, Query, Request, State},
    response::Response,
    Json,
};
use serde::Deserialize;
use serde_json::json;

use crate::{
    auth::CurrentUser,
    error::{AppError, AppResult},
    files::{self, Node, SELECT_NODE},
    util, St,
};

pub async fn create_share(
    State(st): State<St>,
    user: CurrentUser,
    Path(id): Path<String>,
) -> AppResult<Json<serde_json::Value>> {
    let node = files::get_owned(&st, &user, &id, true).await?;
    if let Some(t) = node.share {
        return Ok(Json(json!({ "token": t })));
    }
    let token = util::random_hex(16);
    sqlx::query("INSERT INTO shares (token, node_id, owner_id, created_at) VALUES (?, ?, ?, ?)")
        .bind(&token)
        .bind(&id)
        .bind(user.id)
        .bind(util::now())
        .execute(&st.db)
        .await?;
    Ok(Json(json!({ "token": token })))
}

pub async fn delete_share(
    State(st): State<St>,
    user: CurrentUser,
    Path(id): Path<String>,
) -> AppResult<Json<serde_json::Value>> {
    sqlx::query("DELETE FROM shares WHERE node_id = ? AND owner_id = ?")
        .bind(&id)
        .bind(user.id)
        .execute(&st.db)
        .await?;
    Ok(Json(json!({ "ok": true })))
}

pub async fn list_shared(State(st): State<St>, user: CurrentUser) -> AppResult<Json<serde_json::Value>> {
    let items = sqlx::query_as::<_, Node>(&format!(
        "{SELECT_NODE} WHERE n.owner_id = ? AND s.token IS NOT NULL AND n.trashed = 0 ORDER BY s.created_at DESC"
    ))
    .bind(user.id)
    .fetch_all(&st.db)
    .await?;
    Ok(Json(json!({ "items": items })))
}

// ---------- akses publik (tanpa login) ----------

fn public(mut n: Node) -> Node {
    n.share = None;
    n.starred = false;
    n
}

async fn share_root(st: &St, token: &str) -> AppResult<Node> {
    let n = sqlx::query_as::<_, Node>(&format!("{SELECT_NODE} WHERE s.token = ? AND n.trashed = 0"))
        .bind(token)
        .fetch_optional(&st.db)
        .await?
        .ok_or_else(|| AppError::not_found("Link tidak valid atau sudah dihapus"))?;
    Ok(n)
}

/// Node `id` harus berada di dalam (atau sama dengan) node yang dibagikan.
async fn node_in_share(st: &St, token: &str, id: &str) -> AppResult<(Node, Node)> {
    let root = share_root(st, token).await?;
    if id == root.id {
        return Ok((root.clone(), root));
    }
    let node = files::get_node(st, id)
        .await?
        .filter(|n| n.trashed == 0)
        .ok_or_else(|| AppError::not_found("File tidak ditemukan"))?;
    let chain = files::ancestors(st, id).await?;
    if !chain.iter().any(|c| c.id == root.id) {
        return Err(AppError::not_found("File tidak ditemukan"));
    }
    Ok((root, node))
}

#[derive(Deserialize)]
pub struct PubQ {
    folder: Option<String>,
}

pub async fn public_info(
    State(st): State<St>,
    Path(token): Path<String>,
    Query(q): Query<PubQ>,
) -> AppResult<Json<serde_json::Value>> {
    let (root, current) = match q.folder.as_deref() {
        Some(f) if !f.is_empty() => node_in_share(&st, &token, f).await?,
        _ => {
            let r = share_root(&st, &token).await?;
            (r.clone(), r)
        }
    };
    let mut items = vec![];
    let mut path = vec![];
    if current.is_dir {
        items = sqlx::query_as::<_, Node>(&format!(
            "{SELECT_NODE} WHERE n.parent_id = ? AND n.trashed = 0 ORDER BY n.is_dir DESC, n.name COLLATE NOCASE"
        ))
        .bind(&current.id)
        .fetch_all(&st.db)
        .await?
        .into_iter()
        .map(public)
        .collect();
        let chain = files::ancestors(&st, &current.id).await?;
        let start = chain.iter().position(|c| c.id == root.id).unwrap_or(0);
        path = chain.into_iter().skip(start).collect();
    }
    Ok(Json(json!({
        "root": public(root),
        "current": public(current),
        "path": path,
        "items": items,
    })))
}

pub async fn public_file(
    State(st): State<St>,
    Path((token, id)): Path<(String, String)>,
    Query(q): Query<files::DlQuery>,
    req: Request,
) -> AppResult<Response> {
    let (_, node) = node_in_share(&st, &token, &id).await?;
    files::serve_blob(&st, &node, q.download.is_some(), req).await
}

pub async fn public_thumb(
    State(st): State<St>,
    Path((token, id)): Path<(String, String)>,
    req: Request,
) -> AppResult<Response> {
    let (_, node) = node_in_share(&st, &token, &id).await?;
    files::serve_thumb(&st, &node, req).await
}

pub async fn public_preview(
    State(st): State<St>,
    Path((token, id)): Path<(String, String)>,
    req: Request,
) -> AppResult<Response> {
    let (_, node) = node_in_share(&st, &token, &id).await?;
    files::serve_preview(&st, &node, req).await
}

pub async fn public_zip(
    State(st): State<St>,
    Path((token, id)): Path<(String, String)>,
) -> AppResult<Response> {
    let (_, node) = node_in_share(&st, &token, &id).await?;
    files::build_zip(&st, &node).await
}
