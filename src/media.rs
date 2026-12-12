//! Media: tanggal pengambilan (EXIF / metadata video), thumbnail (JPEG/PNG/WebP, HEIC iPhone,
//! video) dan pratinjau ukuran sedang untuk tampilan galeri.

use std::{path::Path, process::Stdio, time::Duration};

use tokio::process::Command;

use crate::{
    error::{AppError, AppResult},
    files::{self, Node},
    util, St,
};

pub const THUMB_PX: u32 = 480;
pub const PREVIEW_PX: u32 = 2048;
/// Foto raster di bawah ukuran ini dikirim apa adanya sebagai pratinjau.
const PREVIEW_ORIGINAL_MAX: i64 = 2_500_000;

pub fn is_raster(m: &str) -> bool {
    matches!(m, "image/jpeg" | "image/png" | "image/webp" | "image/gif" | "image/bmp")
}
pub fn is_heif(m: &str) -> bool {
    matches!(m, "image/heic" | "image/heif" | "image/heic-sequence" | "image/heif-sequence")
}
pub fn is_video(m: &str) -> bool {
    m.starts_with("video/")
}

/// Offset zona waktu default (menit) untuk foto tanpa info zona waktu. Default WIB (+07:00).
pub fn default_offset_min() -> i32 {
    std::env::var("TZ_OFFSET_MINUTES").ok().and_then(|v| v.parse().ok()).unwrap_or(420)
}

async fn run(cmd: &mut Command, secs: u64) -> Result<std::process::Output, String> {
    cmd.stdin(Stdio::null()).kill_on_drop(true);
    match tokio::time::timeout(Duration::from_secs(secs), cmd.output()).await {
        Ok(Ok(o)) if o.status.success() => Ok(o),
        Ok(Ok(o)) => Err(String::from_utf8_lossy(&o.stderr).trim().to_string()),
        Ok(Err(e)) => Err(e.to_string()),
        Err(_) => Err("timeout".into()),
    }
}

// ---------- tanggal ----------

/// Tanggal foto diambil dari EXIF (JPEG, HEIC, PNG, WebP, TIFF).
pub fn exif_taken(path: &Path) -> Option<i64> {
    let f = std::fs::File::open(path).ok()?;
    let mut r = std::io::BufReader::new(f);
    let ex = exif::Reader::new().read_from_container(&mut r).ok()?;
    let field = ex
        .get_field(exif::Tag::DateTimeOriginal, exif::In::PRIMARY)
        .or_else(|| ex.get_field(exif::Tag::DateTimeDigitized, exif::In::PRIMARY))
        .or_else(|| ex.get_field(exif::Tag::DateTime, exif::In::PRIMARY))?;
    let exif::Value::Ascii(ref v) = field.value else { return None };
    let dt = exif::DateTime::from_ascii(v.first()?).ok()?;
    let mut off = default_offset_min();
    if let Some(of) = ex.get_field(exif::Tag::OffsetTimeOriginal, exif::In::PRIMARY) {
        if let exif::Value::Ascii(ref v) = of.value {
            if let Some(m) = v.first().and_then(|s| std::str::from_utf8(s).ok()).and_then(util::parse_offset) {
                off = m;
            }
        }
    }
    if dt.year < 1971 {
        return None;
    }
    Some(
        util::civil_to_unix(dt.year as i64, dt.month as u32, dt.day as u32, dt.hour as u32, dt.minute as u32, dt.second as u32)
            - off as i64 * 60,
    )
}

/// (tanggal rekam, durasi detik) dari metadata video lewat ffprobe.
pub async fn video_meta(path: &Path) -> (Option<i64>, Option<f64>) {
    let out = run(
        Command::new("ffprobe")
            .args(["-v", "quiet", "-print_format", "json", "-show_entries"])
            .arg("format=duration:format_tags=creation_time,com.apple.quicktime.creationdate")
            .arg(path),
        30,
    )
    .await;
    let Ok(out) = out else { return (None, None) };
    let Ok(v) = serde_json::from_slice::<serde_json::Value>(&out.stdout) else { return (None, None) };
    let fmt = &v["format"];
    let duration = fmt["duration"].as_str().and_then(|d| d.parse::<f64>().ok());
    let tags = &fmt["tags"];
    let taken = tags["com.apple.quicktime.creationdate"]
        .as_str()
        .or_else(|| tags["creation_time"].as_str())
        .and_then(util::parse_datetime)
        .filter(|t| *t > 86400 * 365);
    (taken, duration)
}

// ---------- thumbnail & pratinjau ----------

/// Ubah gambar raster jadi JPEG berukuran maksimal `max` px.
fn resize_jpeg(src: &Path, dst: &Path, max: u32, apply_exif: bool) -> Result<(), String> {
    use image::{ImageDecoder, ImageReader};
    let mut dec = ImageReader::open(src)
        .map_err(|e| e.to_string())?
        .with_guessed_format()
        .map_err(|e| e.to_string())?
        .into_decoder()
        .map_err(|e| e.to_string())?;
    let orientation = dec.orientation().map_err(|e| e.to_string())?;
    let mut img = image::DynamicImage::from_decoder(dec).map_err(|e| e.to_string())?;
    if apply_exif {
        img.apply_orientation(orientation);
    }
    let out = if img.width() > max || img.height() > max { img.thumbnail(max, max) } else { img };
    let rgb = out.to_rgb8();
    let tmp = dst.with_extension(format!("{}.tmp", util::random_hex(4)));
    let f = std::fs::File::create(&tmp).map_err(|e| e.to_string())?;
    let mut w = std::io::BufWriter::new(f);
    image::codecs::jpeg::JpegEncoder::new_with_quality(&mut w, if max > 1000 { 85 } else { 78 })
        .encode_image(&rgb)
        .map_err(|e| e.to_string())?;
    drop(w);
    std::fs::rename(&tmp, dst).map_err(|e| e.to_string())
}

/// Decode HEIC (foto iPhone) ke JPEG ukuran penuh. Rotasi sudah diterapkan libheif.
async fn heif_to_jpeg(st: &St, src: &Path) -> Result<std::path::PathBuf, String> {
    let out = st.tmp_dir().join(format!("heif-{}.jpg", util::random_hex(8)));
    let r = run(Command::new("heif-convert").args(["-q", "92"]).arg(src).arg(&out), 120).await;
    if let Err(e) = r {
        let _ = tokio::fs::remove_file(&out).await;
        return Err(format!("heif-convert: {e}"));
    }
    if tokio::fs::try_exists(&out).await.unwrap_or(false) {
        return Ok(out);
    }
    // beberapa versi menulis "<nama>-1.jpg" untuk file berisi banyak gambar
    let alt = st.tmp_dir().join(format!(
        "{}-1.jpg",
        out.file_stem().unwrap().to_string_lossy()
    ));
    if tokio::fs::try_exists(&alt).await.unwrap_or(false) {
        return Ok(alt);
    }
    Err("heif-convert tidak menghasilkan file".into())
}

async fn video_frame(src: &Path, dst: &Path) -> Result<(), String> {
    let tmp = dst.with_extension(format!("{}.tmp.jpg", util::random_hex(4)));
    let scale = format!("scale=w={THUMB_PX}:h={THUMB_PX}:force_original_aspect_ratio=decrease");
    for seek in ["1", "0"] {
        let r = run(
            Command::new("ffmpeg")
                .args(["-nostdin", "-v", "error", "-ss", seek, "-i"])
                .arg(src)
                .args(["-frames:v", "1", "-vf", &scale, "-q:v", "5", "-y"])
                .arg(&tmp),
            60,
        )
        .await;
        let ok = tokio::fs::metadata(&tmp).await.map(|m| m.len() > 0).unwrap_or(false);
        if r.is_ok() && ok {
            return tokio::fs::rename(&tmp, dst).await.map_err(|e| e.to_string());
        }
    }
    let _ = tokio::fs::remove_file(&tmp).await;
    Err("ffmpeg gagal mengambil frame".into())
}

pub fn can_thumb(node: &Node) -> bool {
    let m = node.mime.as_deref().unwrap_or("");
    !node.is_dir && ((is_raster(m) && node.size < 80 * 1024 * 1024) || is_heif(m) || is_video(m))
}

/// Pastikan thumbnail ada; kembalikan path-nya.
pub async fn ensure_thumb(st: &St, node: &Node) -> AppResult<std::path::PathBuf> {
    if !can_thumb(node) {
        return Err(AppError::not_found("Tidak ada thumbnail"));
    }
    let tp = st.thumb_path(&node.id);
    if tokio::fs::try_exists(&tp).await.unwrap_or(false) {
        return Ok(tp);
    }
    let _permit = st.media_sem.acquire().await.map_err(AppError::internal)?;
    if tokio::fs::try_exists(&tp).await.unwrap_or(false) {
        return Ok(tp);
    }
    let src = st.blob_path(&node.id);
    let m = node.mime.clone().unwrap_or_default();
    let res: Result<(), String> = if is_video(&m) {
        video_frame(&src, &tp).await
    } else if is_heif(&m) {
        match heif_to_jpeg(st, &src).await {
            Ok(full) => {
                let (f2, dst) = (full.clone(), tp.clone());
                let r = tokio::task::spawn_blocking(move || resize_jpeg(&f2, &dst, THUMB_PX, false))
                    .await
                    .unwrap_or_else(|e| Err(e.to_string()));
                // simpan juga sebagai pratinjau agar tidak decode HEIC dua kali
                let pv = st.preview_path(&node.id);
                let (f3, pv2) = (full.clone(), pv.clone());
                let _ = tokio::task::spawn_blocking(move || resize_jpeg(&f3, &pv2, PREVIEW_PX, false)).await;
                let _ = tokio::fs::remove_file(&full).await;
                r
            }
            Err(e) => Err(e),
        }
    } else {
        let dst = tp.clone();
        tokio::task::spawn_blocking(move || resize_jpeg(&src, &dst, THUMB_PX, true))
            .await
            .unwrap_or_else(|e| Err(e.to_string()))
    };
    res.map_err(|e| {
        tracing::warn!("thumbnail {} ({m}): {e}", node.id);
        AppError::not_found("Thumbnail gagal dibuat")
    })?;
    Ok(tp)
}

/// Pratinjau untuk tampilan layar penuh. `None` = kirim file asli.
pub async fn ensure_preview(st: &St, node: &Node) -> AppResult<Option<std::path::PathBuf>> {
    let m = node.mime.clone().unwrap_or_default();
    let raster_big = is_raster(&m) && m != "image/gif" && (node.size > PREVIEW_ORIGINAL_MAX || m == "image/bmp");
    if !(is_heif(&m) || raster_big) {
        return Ok(None);
    }
    let pv = st.preview_path(&node.id);
    if tokio::fs::try_exists(&pv).await.unwrap_or(false) {
        return Ok(Some(pv));
    }
    if is_heif(&m) {
        ensure_thumb(st, node).await?; // menghasilkan pratinjau sekaligus
        return Ok(tokio::fs::try_exists(&pv).await.unwrap_or(false).then_some(pv));
    }
    let _permit = st.media_sem.acquire().await.map_err(AppError::internal)?;
    let (src, dst) = (st.blob_path(&node.id), pv.clone());
    match tokio::task::spawn_blocking(move || resize_jpeg(&src, &dst, PREVIEW_PX, true)).await? {
        Ok(()) => Ok(Some(pv)),
        Err(e) => {
            tracing::warn!("pratinjau {}: {e}", node.id);
            Ok(None)
        }
    }
}

// ---------- pemrosesan latar belakang ----------

/// Baca metadata + buat thumbnail untuk file baru (dipanggil setelah upload).
pub async fn process(st: St, id: String) {
    let Ok(Some(node)) = files::get_node(&st, &id).await else { return };
    let m = node.mime.clone().unwrap_or_default();
    let src = st.blob_path(&id);
    let (mut taken, mut duration) = (None, None);
    if is_raster(&m) || is_heif(&m) {
        let s = src.clone();
        taken = tokio::task::spawn_blocking(move || exif_taken(&s)).await.ok().flatten();
    } else if is_video(&m) {
        (taken, duration) = video_meta(&src).await;
    }
    let _ = sqlx::query(
        "UPDATE nodes SET taken_at = COALESCE(?, taken_at), duration = COALESCE(?, duration), media_done = 1 WHERE id = ?",
    )
    .bind(taken)
    .bind(duration)
    .bind(&id)
    .execute(&st.db)
    .await;
    if can_thumb(&node) {
        let _ = ensure_thumb(&st, &node).await;
    }
}

pub fn spawn_process(st: &St, id: String) {
    let st = st.clone();
    tokio::spawn(async move { process(st, id).await });
}

/// Proses file media lama yang belum punya metadata (sekali saat start).
pub async fn backfill(st: St) {
    let ids: Vec<(String,)> = match sqlx::query_as(
        "SELECT id FROM nodes WHERE is_dir = 0 AND media_done = 0
         AND (mime LIKE 'image/%' OR mime LIKE 'video/%') ORDER BY created_at DESC",
    )
    .fetch_all(&st.db)
    .await
    {
        Ok(v) => v,
        Err(e) => return tracing::warn!("backfill media: {e}"),
    };
    if !ids.is_empty() {
        tracing::info!("memproses metadata {} file media lama", ids.len());
    }
    for (id,) in ids {
        process(st.clone(), id).await;
    }
}

/// Deteksi jenis file dari byte awal (untuk upload dari Pintasan iPhone).
pub fn sniff(head: &[u8]) -> Option<(&'static str, &'static str)> {
    if head.starts_with(&[0xFF, 0xD8, 0xFF]) {
        return Some(("image/jpeg", "jpg"));
    }
    if head.starts_with(&[0x89, b'P', b'N', b'G']) {
        return Some(("image/png", "png"));
    }
    if head.starts_with(b"GIF8") {
        return Some(("image/gif", "gif"));
    }
    if head.len() >= 12 && &head[0..4] == b"RIFF" && &head[8..12] == b"WEBP" {
        return Some(("image/webp", "webp"));
    }
    if head.len() >= 12 && &head[4..8] == b"ftyp" {
        return match &head[8..12] {
            b"heic" | b"heix" | b"hevc" | b"heim" | b"heis" | b"hevm" | b"hevs" => Some(("image/heic", "heic")),
            b"mif1" | b"msf1" | b"avif" => Some(("image/heif", "heif")),
            b"qt  " => Some(("video/quicktime", "mov")),
            b"isom" | b"iso2" | b"iso4" | b"iso5" | b"mp41" | b"mp42" | b"avc1" | b"M4V " | b"dash" => {
                Some(("video/mp4", "mp4"))
            }
            b if b.starts_with(b"3gp") => Some(("video/3gpp", "3gp")),
            _ => None,
        };
    }
    None
}
