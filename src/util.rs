use std::time::{SystemTime, UNIX_EPOCH};

use axum::http::{header, HeaderMap, HeaderValue};
use rand::RngCore;

use crate::error::{AppError, AppResult};

pub fn now() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

pub fn random_hex(bytes: usize) -> String {
    let mut buf = vec![0u8; bytes];
    rand::thread_rng().fill_bytes(&mut buf);
    buf.iter().map(|b| format!("{b:02x}")).collect()
}

pub fn new_id() -> String {
    random_hex(12)
}

pub fn sha256_hex(s: &str) -> String {
    use sha2::Digest;
    sha2::Sha256::digest(s.as_bytes())
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}

pub fn validate_name(name: &str) -> AppResult<String> {
    let n = name.trim();
    if n.is_empty() {
        return Err(AppError::bad("Nama tidak boleh kosong"));
    }
    if n.len() > 255 {
        return Err(AppError::bad("Nama terlalu panjang"));
    }
    if n == "." || n == ".." || n.contains('/') || n.contains('\0') {
        return Err(AppError::bad("Nama mengandung karakter tidak valid"));
    }
    Ok(n.to_string())
}

/// "root" / "" / None => folder utama.
pub fn parse_parent(p: Option<&str>) -> Option<String> {
    match p {
        None | Some("") | Some("root") => None,
        Some(s) => Some(s.to_string()),
    }
}

pub fn split_ext(name: &str) -> (&str, &str) {
    match name.rfind('.') {
        Some(i) if i > 0 && i < name.len() - 1 && name.len() - i <= 10 => (&name[..i], &name[i..]),
        _ => (name, ""),
    }
}

pub fn cookie(headers: &HeaderMap, name: &str) -> Option<String> {
    headers
        .get_all(header::COOKIE)
        .iter()
        .filter_map(|v| v.to_str().ok())
        .flat_map(|v| v.split(';'))
        .filter_map(|kv| kv.trim().split_once('='))
        .find(|(k, _)| *k == name)
        .map(|(_, v)| v.to_string())
}

pub fn is_https(headers: &HeaderMap) -> bool {
    headers
        .get("x-forwarded-proto")
        .and_then(|v| v.to_str().ok())
        .map(|v| v.eq_ignore_ascii_case("https"))
        .unwrap_or(false)
}

pub fn client_ip(headers: &HeaderMap, fallback: std::net::SocketAddr) -> String {
    for h in ["cf-connecting-ip", "x-real-ip"] {
        if let Some(v) = headers.get(h).and_then(|v| v.to_str().ok()) {
            return v.trim().to_string();
        }
    }
    if let Some(v) = headers.get("x-forwarded-for").and_then(|v| v.to_str().ok()) {
        if let Some(first) = v.split(',').next() {
            return first.trim().to_string();
        }
    }
    fallback.ip().to_string()
}

pub fn content_disposition(kind: &str, filename: &str) -> HeaderValue {
    use percent_encoding::{utf8_percent_encode, NON_ALPHANUMERIC};
    let ascii: String = filename
        .chars()
        .map(|c| if c.is_ascii_graphic() && c != '"' && c != '\\' || c == ' ' { c } else { '_' })
        .collect();
    let enc = utf8_percent_encode(filename, NON_ALPHANUMERIC);
    HeaderValue::from_str(&format!("{kind}; filename=\"{ascii}\"; filename*=UTF-8''{enc}"))
        .unwrap_or_else(|_| HeaderValue::from_static("attachment"))
}

/// Ruang disk (total, tersedia) dalam byte untuk path tertentu.
pub fn disk_space(path: &std::path::Path) -> (u64, u64) {
    use std::os::unix::ffi::OsStrExt;
    let Ok(c) = std::ffi::CString::new(path.as_os_str().as_bytes()) else {
        return (0, 0);
    };
    unsafe {
        let mut s: libc::statvfs = std::mem::zeroed();
        if libc::statvfs(c.as_ptr(), &mut s) != 0 {
            return (0, 0);
        }
        let f = s.f_frsize as u64;
        (s.f_blocks as u64 * f, s.f_bavail as u64 * f)
    }
}

// ---------- tanggal (tanpa crate tambahan) ----------

fn days_from_civil(y: i64, m: u32, d: u32) -> i64 {
    let y = if m <= 2 { y - 1 } else { y };
    let era = if y >= 0 { y } else { y - 399 } / 400;
    let yoe = y - era * 400;
    let mp = (m as i64 + 9) % 12;
    let doy = (153 * mp + 2) / 5 + d as i64 - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146097 + doe - 719468
}

/// Waktu lokal (tanpa zona) -> detik unix seolah-olah UTC.
pub fn civil_to_unix(y: i64, mo: u32, d: u32, h: u32, mi: u32, s: u32) -> i64 {
    days_from_civil(y, mo, d) * 86400 + h as i64 * 3600 + mi as i64 * 60 + s as i64
}

/// Detik unix -> (tahun, bulan) di zona dengan offset `off_min`.
pub fn year_month(ts: i64, off_min: i32) -> (i64, u32) {
    let z = (ts + off_min as i64 * 60).div_euclid(86400) + 719468;
    let era = z.div_euclid(146097);
    let doe = z - era * 146097;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let m = if mp < 10 { mp + 3 } else { mp - 9 } as u32;
    let y = yoe + era * 400 + if m <= 2 { 1 } else { 0 };
    (y, m)
}

/// "+07:00", "+0700", "-05", "Z" -> menit.
pub fn parse_offset(s: &str) -> Option<i32> {
    let s = s.trim();
    if s.eq_ignore_ascii_case("z") {
        return Some(0);
    }
    let (sign, rest) = match s.as_bytes().first()? {
        b'+' | b' ' => (1, &s[1..]),
        b'-' => (-1, &s[1..]),
        _ => return None,
    };
    let digits: String = rest.chars().filter(|c| c.is_ascii_digit()).collect();
    let (h, m) = match digits.len() {
        2 => (digits.parse::<i32>().ok()?, 0),
        4 => (digits[..2].parse::<i32>().ok()?, digits[2..].parse::<i32>().ok()?),
        _ => return None,
    };
    Some(sign * (h * 60 + m))
}

/// ISO 8601 longgar ("2026-12-12T10:11:12+07:00", "2026-12-12 10:11", "2026-12-12T03:11:12.000000Z")
/// atau angka detik unix. Tanpa zona waktu -> pakai offset default (WIB).
pub fn parse_datetime(s: &str) -> Option<i64> {
    let s = s.trim();
    if !s.is_empty() && s.chars().all(|c| c.is_ascii_digit()) {
        let n: i64 = s.parse().ok()?;
        return Some(if n > 100_000_000_000 { n / 1000 } else { n });
    }
    let b = s.as_bytes();
    if b.len() < 16 {
        return None;
    }
    let num = |a: usize, l: usize| -> Option<u32> { s.get(a..a + l)?.parse().ok() };
    let (y, mo, d) = (num(0, 4)? as i64, num(5, 2)?, num(8, 2)?);
    let (h, mi) = (num(11, 2)?, num(14, 2)?);
    let mut i = 16;
    let mut sec = 0;
    if b.get(i) == Some(&b':') {
        sec = num(17, 2)?;
        i = 19;
        if b.get(i) == Some(&b'.') || b.get(i) == Some(&b',') {
            i += 1;
            while b.get(i).is_some_and(|c| c.is_ascii_digit()) {
                i += 1;
            }
        }
    }
    if !(1..=12).contains(&mo) || !(1..=31).contains(&d) || h > 23 || mi > 59 || sec > 60 {
        return None;
    }
    let off = match s.get(i..) {
        Some(rest) if !rest.trim().is_empty() => {
            let r = rest.trim();
            // '+' di query string terbaca sebagai spasi: " 07:00" berarti "+07:00"
            if rest.starts_with(' ') && r.starts_with(|c: char| c.is_ascii_digit()) {
                parse_offset(&format!("+{r}"))?
            } else {
                parse_offset(r)?
            }
        }
        _ => crate::media::default_offset_min(),
    };
    Some(civil_to_unix(y, mo, d, h, mi, sec) - off as i64 * 60)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn dates() {
        assert_eq!(parse_datetime("2026-12-12T10:00:00+07:00"), Some(1_797_044_400));
        assert_eq!(parse_datetime("2026-12-12T03:00:00.000000Z"), Some(1_797_044_400));
        assert_eq!(parse_datetime("2026-12-12T10:00:00 07:00"), Some(1_797_044_400)); // '+' jadi spasi di query
        assert_eq!(parse_datetime("2026-12-12T10:00:00+0700"), Some(1_797_044_400));
        assert_eq!(parse_datetime("1797044400"), Some(1_797_044_400));
        assert_eq!(year_month(1_797_044_400, 420), (2026, 12));
        assert_eq!(year_month(civil_to_unix(2026, 1, 1, 0, 30, 0) - 420 * 60, 420), (2026, 1));
    }
}
