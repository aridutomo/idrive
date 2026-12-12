use std::{path::Path, str::FromStr, time::Duration};

use sqlx::{
    sqlite::{SqliteConnectOptions, SqliteJournalMode, SqlitePoolOptions, SqliteSynchronous},
    SqlitePool,
};

const SCHEMA: &str = r#"
-- access: 'super_admin' (akses penuh, kelola user & grup) | 'user' (pengguna biasa)
CREATE TABLE IF NOT EXISTS groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    access TEXT NOT NULL CHECK (access IN ('super_admin', 'user')),
    created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    email TEXT UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    group_id INTEGER NOT NULL REFERENCES groups(id),
    quota_bytes INTEGER,
    created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
);
-- trashed: 0 = aktif, 1 = dibuang langsung (muncul di Sampah), 2 = ikut terbuang karena folder induknya
CREATE TABLE IF NOT EXISTS nodes (
    id TEXT PRIMARY KEY,
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    parent_id TEXT REFERENCES nodes(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    is_dir INTEGER NOT NULL,
    size INTEGER NOT NULL DEFAULT 0,
    mime TEXT,
    starred INTEGER NOT NULL DEFAULT 0,
    trashed INTEGER NOT NULL DEFAULT 0,
    trashed_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS nodes_parent ON nodes(owner_id, parent_id);
CREATE INDEX IF NOT EXISTS nodes_parent_only ON nodes(parent_id);
CREATE INDEX IF NOT EXISTS nodes_updated ON nodes(owner_id, updated_at);
CREATE UNIQUE INDEX IF NOT EXISTS nodes_unique_name
    ON nodes(owner_id, COALESCE(parent_id, ''), name COLLATE NOCASE) WHERE trashed = 0;
CREATE TABLE IF NOT EXISTS api_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    created_at INTEGER NOT NULL,
    last_used_at INTEGER
);
-- penanda foto/video iPhone yang sudah di-backup (cegah duplikat)
CREATE TABLE IF NOT EXISTS backup_seen (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    key TEXT NOT NULL,
    node_id TEXT,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, key)
);
CREATE TABLE IF NOT EXISTS shares (
    token TEXT PRIMARY KEY,
    node_id TEXT NOT NULL UNIQUE REFERENCES nodes(id) ON DELETE CASCADE,
    owner_id INTEGER NOT NULL,
    created_at INTEGER NOT NULL
);
"#;

pub async fn connect(path: &Path) -> SqlitePool {
    let opts = SqliteConnectOptions::from_str(&format!("sqlite://{}", path.display()))
        .expect("path db")
        .create_if_missing(true)
        .journal_mode(SqliteJournalMode::Wal)
        .synchronous(SqliteSynchronous::Normal)
        .foreign_keys(true)
        .busy_timeout(Duration::from_secs(10));
    let pool = SqlitePoolOptions::new()
        .max_connections(8)
        .connect_with(opts)
        .await
        .expect("gagal membuka database");
    sqlx::raw_sql(SCHEMA).execute(&pool).await.expect("gagal membuat skema");
    migrate(&pool).await;
    pool
}

/// Tambah kolom baru pada database lama.
async fn migrate(pool: &SqlitePool) {
    let cols: Vec<(String,)> = sqlx::query_as("SELECT name FROM pragma_table_info('nodes')")
        .fetch_all(pool)
        .await
        .unwrap();
    let has = |c: &str| cols.iter().any(|(n,)| n == c);
    for (col, decl) in [
        ("taken_at", "INTEGER"),
        ("duration", "REAL"),
        ("media_done", "INTEGER NOT NULL DEFAULT 0"),
    ] {
        if !has(col) {
            sqlx::query(&format!("ALTER TABLE nodes ADD COLUMN {col} {decl}"))
                .execute(pool)
                .await
                .expect("migrasi kolom");
        }
    }
    sqlx::raw_sql(
        "CREATE INDEX IF NOT EXISTS nodes_media ON nodes(owner_id, COALESCE(taken_at, created_at))
         WHERE is_dir = 0 AND trashed = 0;",
    )
    .execute(pool)
    .await
    .expect("index media");
}

/// Grup bawaan + akun super admin pertama (dari ADMIN_USER / ADMIN_EMAIL / ADMIN_PASSWORD)
/// bila belum ada user sama sekali.
pub async fn ensure_admin(pool: &SqlitePool) {
    let now = crate::util::now();
    for (code, name, access) in [("SA", "Super Admin", "super_admin"), ("USR", "User", "user")] {
        sqlx::query("INSERT OR IGNORE INTO groups (code, name, access, created_at) VALUES (?, ?, ?, ?)")
            .bind(code)
            .bind(name)
            .bind(access)
            .bind(now)
            .execute(pool)
            .await
            .unwrap();
    }
    let (count,): (i64,) = sqlx::query_as("SELECT COUNT(*) FROM users")
        .fetch_one(pool)
        .await
        .unwrap();
    if count > 0 {
        return;
    }
    let user = std::env::var("ADMIN_USER").unwrap_or_else(|_| "admin".into());
    let email = std::env::var("ADMIN_EMAIL").ok().filter(|e| !e.trim().is_empty());
    let pass = match std::env::var("ADMIN_PASSWORD") {
        Ok(p) if p.len() >= 6 => p,
        _ => {
            let p = crate::util::random_hex(6);
            tracing::warn!("ADMIN_PASSWORD tidak di-set. Password sementara: {p}");
            p
        }
    };
    let hash = crate::auth::hash_password(&pass);
    sqlx::query(
        "INSERT INTO users (username, email, password_hash, group_id, created_at)
         VALUES (?, ?, ?, (SELECT id FROM groups WHERE code = 'SA'), ?)",
    )
    .bind(&user)
    .bind(email)
    .bind(hash)
    .bind(now)
    .execute(pool)
    .await
    .unwrap();
    tracing::info!("Akun super admin '{user}' dibuat");
}
