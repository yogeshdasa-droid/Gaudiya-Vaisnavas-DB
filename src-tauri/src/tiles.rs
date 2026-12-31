//! The pictures of the map, kept on the disk once seen: in "biodata-mapa.db"
//! beside the database. Derived (it can be deleted at any time and fills again
//! while the map is used), not part of the backups. Only the pictures the map
//! shows are kept: nothing is downloaded ahead. The satellite (Esri World
//! Imagery) and the topographic map (OpenTopoMap).
//!
//! And the map that is on the PC whole (31-12-2026), "biodata-topo.db": the
//! shapes of OpenStreetMap, the shadows of the hills and their contour lines, for
//! the places of the lives. The app draws it (src/topo). It is made by
//! scripts/datos/mapa; without it, the topographic pictures come from the internet.

use rusqlite::{params, Connection, OpenFlags, OptionalExtension};
use std::io::Read;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};
use std::time::Duration;

const SATELLITE: &str = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile";
const TOPO: &str = "https://a.tile.opentopomap.org";

/// The two maps whose pictures come from the internet.
#[derive(Clone, Copy, PartialEq)]
pub enum Kind {
    Satellite,
    Topo,
}

impl Kind {
    fn table(self) -> &'static str {
        match self {
            Kind::Satellite => "tiles",
            Kind::Topo => "topo",
        }
    }
    fn closest(self) -> u32 {
        match self {
            Kind::Satellite => 20,
            Kind::Topo => 17,
        }
    }
    fn url(self, z: u32, x: u32, y: u32) -> String {
        match self {
            Kind::Satellite => format!("{SATELLITE}/{z}/{y}/{x}"),
            Kind::Topo => format!("{TOPO}/{z}/{x}/{y}.png"),
        }
    }
}

pub fn cache_path(db_path: &Path) -> PathBuf {
    let stem = db_path.file_stem().and_then(|s| s.to_str()).unwrap_or("biodata");
    db_path.with_file_name(format!("{stem}-mapa.db"))
}

/// One connection for all the requests (they come many at a time); held only
/// to read or write, never while downloading.
static CACHE: Mutex<Option<(PathBuf, Connection)>> = Mutex::new(None);

fn with_cache<T>(db_path: &Path, f: impl FnOnce(&Connection) -> rusqlite::Result<T>) -> Option<T> {
    let mut guard = CACHE.lock().ok()?;
    let path = cache_path(db_path);
    if guard.as_ref().is_none_or(|(p, _)| *p != path) {
        let conn = Connection::open(&path).ok()?;
        conn.pragma_update(None, "journal_mode", "WAL").ok()?;
        conn.pragma_update(None, "synchronous", "NORMAL").ok()?;
        conn.busy_timeout(Duration::from_secs(5)).ok()?;
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS tiles(
                 z INTEGER NOT NULL, x INTEGER NOT NULL, y INTEGER NOT NULL,
                 data BLOB NOT NULL,
                 PRIMARY KEY (z, x, y)
             ) WITHOUT ROWID;
             CREATE TABLE IF NOT EXISTS topo(
                 z INTEGER NOT NULL, x INTEGER NOT NULL, y INTEGER NOT NULL,
                 data BLOB NOT NULL,
                 PRIMARY KEY (z, x, y)
             ) WITHOUT ROWID;",
        )
        .ok()?;
        *guard = Some((path, conn));
    }
    f(&guard.as_ref()?.1).ok()
}

fn agent() -> &'static ureq::Agent {
    static AGENT: OnceLock<ureq::Agent> = OnceLock::new();
    AGENT.get_or_init(|| {
        ureq::AgentBuilder::new()
            .timeout_connect(Duration::from_secs(5))
            .timeout_read(Duration::from_secs(20))
            .user_agent("desktop-map-viewer/1.0")
            .build()
    })
}

/// The kind of picture, from its first bytes.
pub fn mime_of(data: &[u8]) -> &'static str {
    if data.starts_with(b"\x89PNG") {
        "image/png"
    } else {
        "image/jpeg"
    }
}

/// The picture of tile x, y at zoom z: from the disk, or downloaded and kept.
/// None without internet (and not seen before) or for a tile that does not exist.
pub fn tile(db_path: &Path, kind: Kind, z: u32, x: u32, y: u32) -> Option<Vec<u8>> {
    if z > kind.closest() || x >= 1 << z || y >= 1 << z {
        return None;
    }
    let kept = with_cache(db_path, |c| {
        c.query_row(&format!("SELECT data FROM {} WHERE z = ?1 AND x = ?2 AND y = ?3", kind.table()), params![z, x, y], |r| r.get::<_, Vec<u8>>(0))
            .optional()
    })
    .flatten();
    if kept.is_some() {
        return kept;
    }
    let resp = agent().get(&kind.url(z, x, y)).call().ok()?;
    if !resp.content_type().starts_with("image/") {
        return None;
    }
    let mut data = Vec::new();
    resp.into_reader().take(8 << 20).read_to_end(&mut data).ok()?;
    if data.is_empty() {
        return None;
    }
    with_cache(db_path, |c| c.execute(&format!("INSERT OR REPLACE INTO {}(z, x, y, data) VALUES (?1, ?2, ?3, ?4)", kind.table()), params![z, x, y, &data]));
    Some(data)
}

/// Where the map that is on the PC whole is.
pub fn whole_path(db_path: &Path) -> PathBuf {
    let stem = db_path.file_stem().and_then(|s| s.to_str()).unwrap_or("biodata");
    db_path.with_file_name(format!("{stem}-topo.db"))
}

/// A piece of the map that is on the PC: its shapes ("v"), the shadows of its
/// hills ("h") or its contour lines ("c"). None where it does not reach, or
/// where the map is not on this PC.
pub fn piece(db_path: &Path, layer: &str, z: u32, x: u32, y: u32) -> Option<Vec<u8>> {
    static WHOLE: Mutex<Option<(PathBuf, Connection)>> = Mutex::new(None);
    let table = match layer {
        "v" => "vector",
        "h" => "shade",
        "c" => "contour",
        _ => return None,
    };
    let mut guard = WHOLE.lock().ok()?;
    let path = whole_path(db_path);
    if guard.as_ref().is_none_or(|(p, _)| *p != path) {
        // (never made here: an empty one would say that there is a map)
        let conn = Connection::open_with_flags(&path, OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX).ok()?;
        *guard = Some((path, conn));
    }
    let sql = format!("SELECT data FROM {table} WHERE z = ?1 AND x = ?2 AND y = ?3");
    let conn = &guard.as_ref()?.1;
    conn.query_row(&sql, params![z, x, y], |r| r.get(0)).optional().ok()?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn kept_tiles_come_from_the_disk() {
        let dir = std::env::temp_dir().join(format!("bio-tiles-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let db = dir.join("biodata.db");
        assert_eq!(cache_path(&db), dir.join("biodata-mapa.db"));
        let png = b"\x89PNG fake".to_vec();
        with_cache(&db, |c| c.execute("INSERT INTO tiles(z, x, y, data) VALUES (3, 5, 2, ?1)", [&png])).unwrap();
        // no download: it is already there
        assert_eq!(tile(&db, Kind::Satellite, 3, 5, 2), Some(png.clone()));
        assert_eq!(mime_of(&png), "image/png");
        // outside the world: nothing, and no download tried
        assert_eq!(tile(&db, Kind::Satellite, 3, 8, 0), None);
        assert_eq!(tile(&db, Kind::Topo, 18, 5, 2), None); // (that map goes no closer)
        // each map has its own pictures
        with_cache(&db, |c| c.execute("INSERT INTO topo(z, x, y, data) VALUES (3, 5, 2, x'01')", [])).unwrap();
        assert_eq!(tile(&db, Kind::Topo, 3, 5, 2), Some(vec![1]));
        *CACHE.lock().unwrap() = None;
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn the_map_on_the_pc_is_only_read() {
        let dir = std::env::temp_dir().join(format!("bio-topo-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let db = dir.join("biodata.db");
        // no map on this PC: nothing, and none is made
        assert_eq!(piece(&db, "v", 15, 1, 2), None);
        assert!(!whole_path(&db).exists());
        let c = Connection::open(whole_path(&db)).unwrap();
        c.execute_batch("CREATE TABLE vector(z, x, y, data, PRIMARY KEY (z, x, y)); INSERT INTO vector VALUES (15, 1, 2, x'0102');").unwrap();
        assert_eq!(piece(&db, "v", 15, 1, 2), Some(vec![1, 2]));
        assert_eq!(piece(&db, "v", 15, 1, 3), None);
        assert_eq!(piece(&db, "h", 12, 1, 2), None); // (a map without shadows)
        assert_eq!(piece(&db, "x", 15, 1, 2), None);
    }
}
