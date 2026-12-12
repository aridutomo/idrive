mod admin;
mod assets;
mod auth;
mod backup;
mod db;
mod error;
mod files;
mod media;
mod share;
mod upload;
mod util;

use std::{
    collections::HashMap,
    net::SocketAddr,
    path::PathBuf,
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};

use axum::{
    extract::DefaultBodyLimit,
    routing::{get, patch, post, put},
    Router,
};
use sqlx::SqlitePool;
use tracing_subscriber::EnvFilter;

pub struct AppState {
    pub db: SqlitePool,
    pub data_dir: PathBuf,
    pub uploads: Mutex<HashMap<String, upload::Session>>,
    pub login_fails: Mutex<HashMap<String, (u32, Instant)>>,
    /// Batasi proses berat (ffmpeg / decode HEIC) agar CPU tidak penuh.
    pub media_sem: tokio::sync::Semaphore,
}

pub type St = Arc<AppState>;

impl AppState {
    pub fn blob_path(&self, id: &str) -> PathBuf {
        self.data_dir.join("blobs").join(&id[..2]).join(id)
    }
    pub fn thumb_path(&self, id: &str) -> PathBuf {
        self.data_dir.join("thumbs").join(format!("{id}.jpg"))
    }
    pub fn preview_path(&self, id: &str) -> PathBuf {
        self.data_dir.join("thumbs").join(format!("{id}-p.jpg"))
    }
    pub fn tmp_dir(&self) -> PathBuf {
        self.data_dir.join("tmp")
    }
}

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info,sqlx=warn")),
        )
        .init();

    let data_dir = PathBuf::from(std::env::var("DATA_DIR").unwrap_or_else(|_| "./data".into()));
    let bind: SocketAddr = std::env::var("BIND")
        .unwrap_or_else(|_| "0.0.0.0:8080".into())
        .parse()
        .expect("BIND tidak valid");

    for sub in ["blobs", "thumbs", "tmp"] {
        std::fs::create_dir_all(data_dir.join(sub)).expect("gagal membuat folder data");
    }
    // Sisa upload yang tidak selesai sebelum restart.
    if let Ok(rd) = std::fs::read_dir(data_dir.join("tmp")) {
        for e in rd.flatten() {
            let _ = std::fs::remove_file(e.path());
        }
    }

    let pool = db::connect(&data_dir.join("drive.db")).await;
    db::ensure_admin(&pool).await;

    let state: St = Arc::new(AppState {
        db: pool,
        data_dir,
        uploads: Mutex::new(HashMap::new()),
        login_fails: Mutex::new(HashMap::new()),
        media_sem: tokio::sync::Semaphore::new(2),
    });

    tokio::spawn(maintenance(state.clone()));
    tokio::spawn(media::backfill(state.clone()));

    let api = Router::new()
        .route("/login", post(auth::login))
        .route("/logout", post(auth::logout))
        .route("/me", get(auth::me))
        .route("/me/password", put(auth::change_password))
        .route("/folders/{id}", get(files::list_folder))
        .route("/folders", post(files::create_folder))
        .route("/recent", get(files::recent))
        .route("/photos", get(files::photos))
        .route("/starred", get(files::starred))
        .route("/trash", get(files::trash))
        .route("/trash/empty", post(files::empty_trash))
        .route("/search", get(files::search))
        .route("/shared", get(share::list_shared))
        .route("/nodes/{id}", patch(files::update_node).delete(files::delete_node))
        .route("/nodes/{id}/trash", post(files::trash_node))
        .route("/nodes/{id}/restore", post(files::restore_node))
        .route("/nodes/{id}/content", get(files::content))
        .route("/nodes/{id}/thumb", get(files::thumb))
        .route("/nodes/{id}/preview", get(files::preview))
        .route("/nodes/{id}/zip", get(files::zip))
        .route("/nodes/{id}/share", post(share::create_share).delete(share::delete_share))
        .route("/uploads", post(upload::init))
        .route(
            "/uploads/{id}",
            put(upload::chunk)
                .delete(upload::cancel)
                .layer(DefaultBodyLimit::max(upload::CHUNK_SIZE as usize + 1024 * 1024)),
        )
        .route("/uploads/{id}/complete", post(upload::complete))
        .route("/public/{token}", get(share::public_info))
        .route("/public/{token}/file/{id}", get(share::public_file))
        .route("/public/{token}/thumb/{id}", get(share::public_thumb))
        .route("/public/{token}/preview/{id}", get(share::public_preview))
        .route("/public/{token}/zip/{id}", get(share::public_zip))
        .route("/tokens", get(backup::list_tokens).post(backup::create_token))
        .route("/tokens/{id}", axum::routing::delete(backup::delete_token))
        .route("/backup/status", get(backup::status))
        .route("/backup/ping", get(backup::ping))
        .route("/backup/check", get(backup::check))
        .route(
            "/backup/upload",
            post(backup::upload).layer(DefaultBodyLimit::max(backup::MAX_UPLOAD as usize + 1024 * 1024)),
        )
        .route("/admin/users", get(admin::list).post(admin::create))
        .route("/admin/users/{id}", patch(admin::update).delete(admin::remove))
        .route("/admin/groups", get(admin::list_groups).post(admin::create_group))
        .route("/admin/groups/{id}", patch(admin::update_group).delete(admin::delete_group))
        .fallback(|| async { error::AppError::not_found("Endpoint tidak ada") });

    let app = Router::new()
        .nest("/api", api)
        .route("/healthz", get(|| async { "ok" }))
        .fallback(assets::serve)
        .layer(DefaultBodyLimit::max(1024 * 1024))
        .with_state(state);

    tracing::info!("iDrive berjalan di http://{bind}");
    let listener = tokio::net::TcpListener::bind(bind).await.expect("gagal bind");
    axum::serve(listener, app.into_make_service_with_connect_info::<SocketAddr>())
        .with_graceful_shutdown(async {
            let _ = tokio::signal::ctrl_c().await;
        })
        .await
        .unwrap();
}

/// Tugas berkala: kosongkan sampah > 30 hari, hapus sesi & upload kedaluwarsa.
async fn maintenance(st: St) {
    loop {
        if let Err(e) = files::purge_old_trash(&st).await {
            tracing::warn!("purge trash: {}", e.1);
        }
        let _ = sqlx::query("DELETE FROM sessions WHERE expires_at < ?")
            .bind(util::now())
            .execute(&st.db)
            .await;
        let stale: Vec<_> = {
            let mut ups = st.uploads.lock().unwrap();
            let ids: Vec<String> = ups
                .iter()
                .filter(|(_, s)| s.touched.elapsed() > Duration::from_secs(24 * 3600))
                .map(|(k, _)| k.clone())
                .collect();
            ids.iter().filter_map(|k| ups.remove(k)).map(|s| s.path).collect()
        };
        for p in stale {
            let _ = tokio::fs::remove_file(p).await;
        }
        st.login_fails
            .lock()
            .unwrap()
            .retain(|_, (_, t)| t.elapsed() < Duration::from_secs(3600));
        tokio::time::sleep(Duration::from_secs(3600)).await;
    }
}
