use std::{net::SocketAddr, time::Instant};

use argon2::{
    password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Argon2,
};
use axum::{
    extract::{ConnectInfo, FromRequestParts, State},
    http::{header, request::Parts, HeaderMap, Method, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use serde::Deserialize;
use serde_json::json;

use crate::{
    error::{AppError, AppResult},
    util, St,
};

const SESSION_DAYS: i64 = 30;
const MAX_FAILS: u32 = 10;

#[derive(Clone, Debug)]
pub struct CurrentUser {
    pub id: i64,
    pub username: String,
    pub is_admin: bool,
}

const USER_SELECT: &str = "SELECT u.id, u.username, g.access = 'super_admin' AS is_admin
    FROM sessions s JOIN users u ON u.id = s.user_id JOIN groups g ON g.id = u.group_id";

impl FromRequestParts<St> for CurrentUser {
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, st: &St) -> Result<Self, Self::Rejection> {
        // Proteksi CSRF: request yang mengubah data wajib membawa header kustom
        // (browser tidak bisa mengirimnya lintas situs tanpa izin CORS).
        if !matches!(parts.method, Method::GET | Method::HEAD)
            && parts.headers.get("x-drive").is_none()
        {
            return Err(AppError::forbidden("Header x-drive wajib ada"));
        }
        let token = util::cookie(&parts.headers, "sid").ok_or_else(AppError::unauthorized)?;
        let row: Option<(i64, String, bool)> = sqlx::query_as(&format!("{USER_SELECT} WHERE s.token_hash = ? AND s.expires_at > ?"))
        .bind(util::sha256_hex(&token))
        .bind(util::now())
        .fetch_optional(&st.db)
        .await?;
        let (id, username, is_admin) = row.ok_or_else(AppError::unauthorized)?;
        Ok(CurrentUser { id, username, is_admin })
    }
}

pub struct Admin(pub CurrentUser);

impl FromRequestParts<St> for Admin {
    type Rejection = AppError;
    async fn from_request_parts(parts: &mut Parts, st: &St) -> Result<Self, Self::Rejection> {
        let u = CurrentUser::from_request_parts(parts, st).await?;
        if !u.is_admin {
            return Err(AppError::forbidden("Khusus admin"));
        }
        Ok(Admin(u))
    }
}

pub fn hash_password(p: &str) -> String {
    let salt = SaltString::generate(&mut rand::rngs::OsRng);
    Argon2::default()
        .hash_password(p.as_bytes(), &salt)
        .expect("hash")
        .to_string()
}

pub async fn verify_password(p: String, hash: String) -> bool {
    tokio::task::spawn_blocking(move || {
        PasswordHash::new(&hash)
            .map(|h| Argon2::default().verify_password(p.as_bytes(), &h).is_ok())
            .unwrap_or(false)
    })
    .await
    .unwrap_or(false)
}

#[derive(Deserialize)]
pub struct LoginReq {
    username: String,
    password: String,
}

pub async fn login(
    State(st): State<St>,
    ConnectInfo(addr): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    Json(req): Json<LoginReq>,
) -> AppResult<Response> {
    if headers.get("x-drive").is_none() {
        return Err(AppError::forbidden("Header x-drive wajib ada"));
    }
    let ip = util::client_ip(&headers, addr);
    {
        let fails = st.login_fails.lock().unwrap();
        if let Some((n, t)) = fails.get(&ip) {
            if *n >= MAX_FAILS && t.elapsed().as_secs() < 15 * 60 {
                return Err(AppError(
                    StatusCode::TOO_MANY_REQUESTS,
                    "Terlalu banyak percobaan. Coba lagi 15 menit lagi.".into(),
                ));
            }
        }
    }

    let row: Option<(i64, String)> =
        sqlx::query_as("SELECT id, password_hash FROM users WHERE username = ?1 OR email = ?1")
            .bind(req.username.trim())
            .fetch_optional(&st.db)
            .await?;
    let ok = match row {
        Some((id, hash)) => verify_password(req.password, hash).await.then_some(id),
        None => {
            // samakan waktu respons agar username tidak bisa ditebak
            static DUMMY: std::sync::OnceLock<String> = std::sync::OnceLock::new();
            let dummy = DUMMY.get_or_init(|| hash_password("dummy-password")).clone();
            let _ = verify_password(req.password, dummy).await;
            None
        }
    };
    let Some(user_id) = ok else {
        let mut fails = st.login_fails.lock().unwrap();
        let e = fails.entry(ip).or_insert((0, Instant::now()));
        if e.1.elapsed().as_secs() > 15 * 60 {
            *e = (0, Instant::now());
        }
        e.0 += 1;
        e.1 = Instant::now();
        return Err(AppError(StatusCode::UNAUTHORIZED, "Username atau password salah".into()));
    };
    st.login_fails.lock().unwrap().remove(&ip);

    let token = util::random_hex(32);
    sqlx::query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
        .bind(util::sha256_hex(&token))
        .bind(user_id)
        .bind(util::now() + SESSION_DAYS * 86400)
        .execute(&st.db)
        .await?;

    let secure = if util::is_https(&headers) { "; Secure" } else { "" };
    let cookie = format!(
        "sid={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age={}{secure}",
        SESSION_DAYS * 86400
    );
    Ok(([(header::SET_COOKIE, cookie)], Json(json!({ "ok": true }))).into_response())
}

pub async fn logout(State(st): State<St>, headers: HeaderMap) -> AppResult<Response> {
    if let Some(t) = util::cookie(&headers, "sid") {
        sqlx::query("DELETE FROM sessions WHERE token_hash = ?")
            .bind(util::sha256_hex(&t))
            .execute(&st.db)
            .await?;
    }
    Ok((
        [(header::SET_COOKIE, "sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0")],
        Json(json!({ "ok": true })),
    )
        .into_response())
}

pub async fn usage(st: &St, user_id: i64) -> AppResult<(i64, Option<i64>)> {
    let row: (i64, Option<i64>) = sqlx::query_as(
        "SELECT COALESCE((SELECT SUM(size) FROM nodes WHERE owner_id = ?1 AND is_dir = 0), 0),
                (SELECT quota_bytes FROM users WHERE id = ?1)",
    )
    .bind(user_id)
    .fetch_one(&st.db)
    .await?;
    Ok(row)
}

pub async fn me(State(st): State<St>, user: CurrentUser) -> AppResult<Json<serde_json::Value>> {
    let (used, quota) = usage(&st, user.id).await?;
    let (disk_total, disk_free) = util::disk_space(&st.data_dir);
    let (email, group_code, group_name, access): (Option<String>, String, String, String) = sqlx::query_as(
        "SELECT u.email, g.code, g.name, g.access FROM users u JOIN groups g ON g.id = u.group_id WHERE u.id = ?",
    )
    .bind(user.id)
    .fetch_one(&st.db)
    .await?;
    Ok(Json(json!({
        "id": user.id,
        "username": user.username,
        "email": email,
        "group_code": group_code,
        "group_name": group_name,
        "access": access,
        "is_admin": user.is_admin,
        "used": used,
        "quota": quota,
        "disk_total": disk_total,
        "disk_free": disk_free,
    })))
}

#[derive(Deserialize)]
pub struct ChangePw {
    old_password: String,
    new_password: String,
}

pub async fn change_password(
    State(st): State<St>,
    user: CurrentUser,
    Json(req): Json<ChangePw>,
) -> AppResult<Json<serde_json::Value>> {
    if req.new_password.len() < 6 {
        return Err(AppError::bad("Password minimal 6 karakter"));
    }
    let (hash,): (String,) = sqlx::query_as("SELECT password_hash FROM users WHERE id = ?")
        .bind(user.id)
        .fetch_one(&st.db)
        .await?;
    if !verify_password(req.old_password, hash).await {
        return Err(AppError::bad("Password lama salah"));
    }
    sqlx::query("UPDATE users SET password_hash = ? WHERE id = ?")
        .bind(hash_password(&req.new_password))
        .bind(user.id)
        .execute(&st.db)
        .await?;
    Ok(Json(json!({ "ok": true })))
}
