//! Panel super admin: kelola grup (kode + level akses) dan akun pengguna.
//! Tidak ada pendaftaran mandiri — hanya super admin yang bisa membuat akun.

use axum::{
    extract::{Path, State},
    Json,
};
use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::{
    auth::{hash_password, Admin},
    error::{AppError, AppResult},
    files, util, St,
};

// ---------- grup ----------

#[derive(sqlx::FromRow, Serialize)]
pub struct GroupRow {
    id: i64,
    code: String,
    name: String,
    access: String,
    members: i64,
}

pub async fn list_groups(State(st): State<St>, _a: Admin) -> AppResult<Json<serde_json::Value>> {
    let groups = sqlx::query_as::<_, GroupRow>(
        "SELECT g.id, g.code, g.name, g.access,
            (SELECT COUNT(*) FROM users WHERE group_id = g.id) AS members
         FROM groups g ORDER BY g.access, g.code",
    )
    .fetch_all(&st.db)
    .await?;
    Ok(Json(json!({ "groups": groups })))
}

#[derive(Deserialize)]
pub struct GroupReq {
    code: Option<String>,
    name: Option<String>,
    access: Option<String>,
}

fn valid_code(c: &str) -> AppResult<String> {
    let c = c.trim().to_uppercase();
    if c.is_empty() || c.len() > 20 || !c.chars().all(|ch| ch.is_ascii_alphanumeric() || ch == '_' || ch == '-') {
        return Err(AppError::bad("Kode grup 1-20 karakter: huruf, angka, _ atau -"));
    }
    Ok(c)
}

fn valid_access(a: &str) -> AppResult<String> {
    match a {
        "super_admin" | "user" => Ok(a.to_string()),
        _ => Err(AppError::bad("Akses harus 'super_admin' atau 'user'")),
    }
}

fn unique_err(e: sqlx::Error, msg: &str) -> AppError {
    match e {
        sqlx::Error::Database(d) if d.is_unique_violation() => AppError::conflict(msg),
        e => e.into(),
    }
}

pub async fn create_group(
    State(st): State<St>,
    _a: Admin,
    Json(req): Json<GroupReq>,
) -> AppResult<Json<serde_json::Value>> {
    let code = valid_code(req.code.as_deref().unwrap_or(""))?;
    let name = req.name.as_deref().map(str::trim).filter(|n| !n.is_empty()).unwrap_or(&code).to_string();
    let access = valid_access(req.access.as_deref().unwrap_or("user"))?;
    sqlx::query("INSERT INTO groups (code, name, access, created_at) VALUES (?, ?, ?, ?)")
        .bind(&code)
        .bind(&name)
        .bind(&access)
        .bind(util::now())
        .execute(&st.db)
        .await
        .map_err(|e| unique_err(e, "Kode grup sudah dipakai"))?;
    Ok(Json(json!({ "ok": true })))
}

async fn super_admin_count(st: &St, excluding_group: Option<i64>, excluding_user: Option<i64>) -> AppResult<i64> {
    let (n,): (i64,) = sqlx::query_as(
        "SELECT COUNT(*) FROM users u JOIN groups g ON g.id = u.group_id
         WHERE g.access = 'super_admin' AND g.id != COALESCE(?, -1) AND u.id != COALESCE(?, -1)",
    )
    .bind(excluding_group)
    .bind(excluding_user)
    .fetch_one(&st.db)
    .await?;
    Ok(n)
}

pub async fn update_group(
    State(st): State<St>,
    _a: Admin,
    Path(id): Path<i64>,
    Json(req): Json<GroupReq>,
) -> AppResult<Json<serde_json::Value>> {
    if let Some(c) = req.code.as_deref() {
        let c = valid_code(c)?;
        sqlx::query("UPDATE groups SET code = ? WHERE id = ?")
            .bind(c)
            .bind(id)
            .execute(&st.db)
            .await
            .map_err(|e| unique_err(e, "Kode grup sudah dipakai"))?;
    }
    if let Some(n) = req.name.as_deref().map(str::trim).filter(|n| !n.is_empty()) {
        sqlx::query("UPDATE groups SET name = ? WHERE id = ?").bind(n).bind(id).execute(&st.db).await?;
    }
    if let Some(a) = req.access.as_deref() {
        let a = valid_access(a)?;
        if a == "user" && super_admin_count(&st, Some(id), None).await? == 0 {
            return Err(AppError::bad("Harus tersisa minimal satu super admin"));
        }
        sqlx::query("UPDATE groups SET access = ? WHERE id = ?").bind(a).bind(id).execute(&st.db).await?;
    }
    Ok(Json(json!({ "ok": true })))
}

pub async fn delete_group(
    State(st): State<St>,
    _a: Admin,
    Path(id): Path<i64>,
) -> AppResult<Json<serde_json::Value>> {
    let (members,): (i64,) = sqlx::query_as("SELECT COUNT(*) FROM users WHERE group_id = ?")
        .bind(id)
        .fetch_one(&st.db)
        .await?;
    if members > 0 {
        return Err(AppError::bad("Grup masih memiliki anggota. Pindahkan anggotanya dulu."));
    }
    sqlx::query("DELETE FROM groups WHERE id = ?").bind(id).execute(&st.db).await?;
    Ok(Json(json!({ "ok": true })))
}

// ---------- user ----------

#[derive(sqlx::FromRow, Serialize)]
pub struct UserRow {
    id: i64,
    username: String,
    email: Option<String>,
    group_id: i64,
    group_code: String,
    group_name: String,
    access: String,
    quota_bytes: Option<i64>,
    created_at: i64,
    used: i64,
}

pub async fn list(State(st): State<St>, _a: Admin) -> AppResult<Json<serde_json::Value>> {
    let users = sqlx::query_as::<_, UserRow>(
        "SELECT u.id, u.username, u.email, u.group_id, g.code AS group_code, g.name AS group_name,
            g.access, u.quota_bytes, u.created_at,
            COALESCE((SELECT SUM(size) FROM nodes WHERE owner_id = u.id AND is_dir = 0), 0) AS used
         FROM users u JOIN groups g ON g.id = u.group_id ORDER BY u.username COLLATE NOCASE",
    )
    .fetch_all(&st.db)
    .await?;
    Ok(Json(json!({ "users": users })))
}

#[derive(Deserialize)]
pub struct CreateReq {
    username: String,
    email: Option<String>,
    password: String,
    group_id: i64,
    /// Kuota dalam GB; kosong/0 = tanpa batas.
    quota_gb: Option<f64>,
}

fn quota_bytes(gb: Option<f64>) -> Option<i64> {
    gb.filter(|g| *g > 0.0).map(|g| (g * 1024.0 * 1024.0 * 1024.0) as i64)
}

fn valid_email(e: Option<&str>) -> AppResult<Option<String>> {
    match e.map(str::trim).filter(|e| !e.is_empty()) {
        None => Ok(None),
        Some(e) => {
            let ok = e.len() <= 254
                && e.split_once('@').is_some_and(|(a, b)| !a.is_empty() && b.contains('.') && !b.starts_with('.'))
                && !e.contains(char::is_whitespace);
            if ok { Ok(Some(e.to_lowercase())) } else { Err(AppError::bad("Format email tidak valid")) }
        }
    }
}

async fn group_exists(st: &St, id: i64) -> AppResult<()> {
    let g: Option<(i64,)> = sqlx::query_as("SELECT id FROM groups WHERE id = ?").bind(id).fetch_optional(&st.db).await?;
    g.map(|_| ()).ok_or_else(|| AppError::bad("Grup tidak ditemukan"))
}

pub async fn create(
    State(st): State<St>,
    _a: Admin,
    Json(req): Json<CreateReq>,
) -> AppResult<Json<serde_json::Value>> {
    let username = req.username.trim();
    if username.len() < 3
        || username.len() > 32
        || !username.chars().all(|c| c.is_ascii_alphanumeric() || "._-".contains(c))
    {
        return Err(AppError::bad("Username 3-32 karakter: huruf, angka, titik, _ atau -"));
    }
    if req.password.len() < 6 {
        return Err(AppError::bad("Password minimal 6 karakter"));
    }
    let email = valid_email(req.email.as_deref())?;
    group_exists(&st, req.group_id).await?;
    sqlx::query(
        "INSERT INTO users (username, email, password_hash, group_id, quota_bytes, created_at)
         VALUES (?, ?, ?, ?, ?, ?)",
    )
    .bind(username)
    .bind(email)
    .bind(hash_password(&req.password))
    .bind(req.group_id)
    .bind(quota_bytes(req.quota_gb))
    .bind(util::now())
    .execute(&st.db)
    .await
    .map_err(|e| unique_err(e, "Username atau email sudah dipakai"))?;
    Ok(Json(json!({ "ok": true })))
}

#[derive(Deserialize)]
pub struct UpdateReq {
    email: Option<String>,
    password: Option<String>,
    group_id: Option<i64>,
    /// Kirim 0 untuk tanpa batas.
    quota_gb: Option<f64>,
}

pub async fn update(
    State(st): State<St>,
    Admin(me): Admin,
    Path(id): Path<i64>,
    Json(req): Json<UpdateReq>,
) -> AppResult<Json<serde_json::Value>> {
    if let Some(g) = req.group_id {
        group_exists(&st, g).await?;
        let (access,): (String,) = sqlx::query_as("SELECT access FROM groups WHERE id = ?").bind(g).fetch_one(&st.db).await?;
        if access != "super_admin" {
            if id == me.id {
                return Err(AppError::bad("Tidak bisa menurunkan akses diri sendiri"));
            }
            if super_admin_count(&st, None, Some(id)).await? == 0 {
                return Err(AppError::bad("Harus tersisa minimal satu super admin"));
            }
        }
        sqlx::query("UPDATE users SET group_id = ? WHERE id = ?").bind(g).bind(id).execute(&st.db).await?;
    }
    if let Some(e) = req.email.as_deref() {
        sqlx::query("UPDATE users SET email = ? WHERE id = ?")
            .bind(valid_email(Some(e))?)
            .bind(id)
            .execute(&st.db)
            .await
            .map_err(|e| unique_err(e, "Email sudah dipakai"))?;
    }
    if let Some(p) = req.password.as_deref().filter(|p| !p.is_empty()) {
        if p.len() < 6 {
            return Err(AppError::bad("Password minimal 6 karakter"));
        }
        sqlx::query("UPDATE users SET password_hash = ? WHERE id = ?")
            .bind(hash_password(p))
            .bind(id)
            .execute(&st.db)
            .await?;
        if id != me.id {
            sqlx::query("DELETE FROM sessions WHERE user_id = ?").bind(id).execute(&st.db).await?;
        }
    }
    if let Some(q) = req.quota_gb {
        sqlx::query("UPDATE users SET quota_bytes = ? WHERE id = ?")
            .bind(quota_bytes(Some(q)))
            .bind(id)
            .execute(&st.db)
            .await?;
    }
    Ok(Json(json!({ "ok": true })))
}

pub async fn remove(
    State(st): State<St>,
    Admin(me): Admin,
    Path(id): Path<i64>,
) -> AppResult<Json<serde_json::Value>> {
    if id == me.id {
        return Err(AppError::bad("Tidak bisa menghapus akun sendiri"));
    }
    let roots: Vec<(String,)> = sqlx::query_as("SELECT id FROM nodes WHERE owner_id = ? AND parent_id IS NULL")
        .bind(id)
        .fetch_all(&st.db)
        .await?;
    for (nid,) in roots {
        files::purge_subtree(&st, &nid).await?;
    }
    sqlx::query("DELETE FROM users WHERE id = ?").bind(id).execute(&st.db).await?;
    Ok(Json(json!({ "ok": true })))
}
