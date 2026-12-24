//! Backup copies of the database: automatic ones (every few days) and the ones
//! made before a big change, in a folder outside the program's own (Documents),
//! so that uninstalling with "delete the application data" does not take them
//! too; and restoring any copy.
//!
//! Never more than three in all (Whisper, 23-12-2026: 113 copies had taken
//! 91 GB): after each new one, once it is known to be good, the older ones go.

use crate::db;
use rusqlite::{Connection, OpenFlags};
use serde::Serialize;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

type Res<T> = Result<T, String>;

fn e(x: impl std::fmt::Display) -> String {
    x.to_string()
}

/// Names of the program's copies start like this: only these are ever deleted on their own.
const PREFIX: &str = "Gaudiya Vaisnavas DB ";
/// …and did so when the program was called Bio-Data (v0.3.0).
const OLD_PREFIX: &str = "Bio-Data ";
/// …and then this, in the automatic ones.
const AUTO: &str = "automática ";
/// Default: every 7 days.
const DEFAULT_DAYS: u32 = 7;
/// Copies in all, automatic or not: this many at most.
pub const MOST_COPIES: u32 = 3;
/// One of the copies kept is at least this much older than the newest, if there is one: three copies
/// of the same afternoon would leave nothing to go back to when a mistake is found days later.
const OLDER: Duration = Duration::from_secs(6 * 86400);

/// The copies folder is being tidied, or a copy of it is being restored.
static FOLDER: Mutex<()> = Mutex::new(());

/// Where the copies go, set once at start (Documents\Gaudiya Vaisnavas DB\Copias de seguridad).
static COPIES: std::sync::OnceLock<PathBuf> = std::sync::OnceLock::new();

pub fn set_copies_dir(dir: PathBuf) {
    let _ = COPIES.set(dir);
}

/// The folder of the copies; without one set, `copias` next to the database.
pub fn copies_dir(db_path: &Path) -> PathBuf {
    COPIES.get().cloned().unwrap_or_else(|| old_copies_dir(db_path))
}

/// Where v0.3.0 kept them (inside the program's data folder).
fn old_copies_dir(db_path: &Path) -> PathBuf {
    db_path.parent().unwrap_or(Path::new(".")).join("copias")
}

fn now_secs() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

/// "2026-10-26 1530" in local time (SQLite knows the time zone).
fn stamp(conn: &Connection, with_time: bool) -> String {
    let fmt = if with_time { "%Y-%m-%d %H%M" } else { "%Y-%m-%d" };
    conn.query_row("SELECT strftime(?1, 'now', 'localtime')", [fmt], |r| r.get(0)).unwrap_or_else(|_| now_secs().to_string())
}

#[derive(Serialize, Clone, Copy)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    /// 0 = never
    pub days: u32,
    /// copies in all
    pub keep: u32,
    /// seconds since 1970 of the last automatic copy (0 = none yet)
    pub last: u64,
}

pub fn settings(conn: &Connection) -> Settings {
    let num = |k: &str| db::get_meta(conn, k).ok().flatten().and_then(|v| v.parse::<u64>().ok());
    Settings {
        days: num("backup_days").map(|v| v as u32).unwrap_or(DEFAULT_DAYS),
        // («backup_keep», until v0.20.33, counted only the automatic ones)
        keep: num("backup_total").map(|v| v as u32).unwrap_or(MOST_COPIES).clamp(1, MOST_COPIES),
        last: num("backup_last").unwrap_or(0),
    }
}

pub fn set_settings(conn: &Connection, days: u32, keep: u32) -> Res<()> {
    db::set_meta(conn, "backup_days", &days.to_string()).map_err(e)?;
    db::set_meta(conn, "backup_total", &keep.clamp(1, MOST_COPIES).to_string()).map_err(e)
}

/// A complete copy of the database into `target` (replaced if it exists).
/// Written under a temporary name first, so a half-made copy never looks finished.
pub fn copy_to(conn: &Connection, target: &Path) -> Res<()> {
    if let Some(dir) = target.parent() {
        std::fs::create_dir_all(dir).map_err(e)?;
    }
    let part = target.with_extension("db.part");
    let _ = std::fs::remove_file(&part);
    let made = conn
        .execute("VACUUM INTO ?1", [part.to_string_lossy()])
        .map_err(|x| match x.sqlite_error_code() {
            Some(rusqlite::ErrorCode::DiskFull) => "No hay sitio en el disco para la copia".to_string(),
            _ => e(x),
        })
        .and_then(|_| check_copy(&part))
        // really on the disk (the older copies may go after this)
        .and_then(|_| std::fs::OpenOptions::new().write(true).open(&part).and_then(|f| f.sync_all()).map_err(e))
        .and_then(|_| std::fs::rename(&part, target).map_err(e));
    if made.is_err() {
        let _ = std::fs::remove_file(&part);
    }
    made
}

/// A copy into the copies folder: `what` says why («antes de unir textos»; empty: just a copy).
pub fn make(conn: &Connection, db_path: &Path, what: &str) -> Res<PathBuf> {
    let what = if what.is_empty() { String::new() } else { format!("{what} ") };
    let target = copies_dir(db_path).join(format!("{PREFIX}{what}{}.db", stamp(conn, true)));
    copy_to(conn, &target)?;
    Ok(target)
}

/// Makes the automatic copy if it is due. Returns the copy's path when made.
pub fn auto_backup(db_path: &Path) -> Res<Option<PathBuf>> {
    let conn = db::open(db_path).map_err(e)?;
    let s = settings(&conn);
    if s.days == 0 {
        return Ok(None);
    }
    let empty: bool = conn.query_row("SELECT NOT EXISTS(SELECT 1 FROM docs)", [], |r| r.get(0)).map_err(e)?;
    // an hour of slack: a copy made at 10:05 is due again a week later at 9:30
    if empty || now_secs() + 3600 < s.last + s.days as u64 * 86400 {
        return Ok(None);
    }
    let target = copies_dir(db_path).join(format!("{PREFIX}{AUTO}{}.db", stamp(&conn, false)));
    copy_to(&conn, &target)?;
    db::set_meta(&conn, "backup_last", &now_secs().to_string()).map_err(e)?;
    Ok(Some(target))
}

/// A copy in the folder: where, when it was made, its size.
type Found = (PathBuf, SystemTime, u64);

/// The program's own copies in the folder (nothing else that may be there, nor its sub-folders).
fn own_copies(dir: &Path) -> Vec<Found> {
    let Ok(rd) = std::fs::read_dir(dir) else { return vec![] };
    rd.flatten()
        .filter(|d| {
            let name = d.file_name();
            let name = name.to_string_lossy();
            name.ends_with(".db") && (name.starts_with(PREFIX) || name.starts_with(OLD_PREFIX))
        })
        .filter_map(|d| {
            let md = d.metadata().ok().filter(|m| m.is_file())?;
            Some((d.path(), md.modified().ok()?, md.len()))
        })
        .collect()
}

/// Which copies are too many to keep `keep` of them: the newest stay, and an older one (see `OLDER`).
/// If the newest is less than half of what a copy was before, something was lost: that other one stays.
/// `also` (the copy just gone back to) stays too.
fn too_many(mut copies: Vec<Found>, keep: usize, also: Option<&Path>) -> Vec<PathBuf> {
    copies.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| b.0.cmp(&a.0)));
    if copies.len() <= keep.max(1) {
        return vec![];
    }
    let (_, newest, size) = copies.remove(0);
    let mut left = keep.max(1) - 1;
    let mut stays = |copies: &mut Vec<Found>, i: Option<usize>| {
        if left > 0 && i.is_some_and(|i| i < copies.len()) {
            copies.remove(i.unwrap());
            left -= 1;
        }
        left
    };
    let i = copies.iter().position(|c| Some(c.0.as_path()) == also);
    stays(&mut copies, i);
    let old = copies
        .iter()
        .position(|c| c.2 / 2 > size)
        .or_else(|| copies.iter().position(|c| newest.duration_since(c.1).is_ok_and(|d| d >= OLDER)))
        .unwrap_or(copies.len().saturating_sub(1));
    let mut n = stays(&mut copies, Some(old));
    while n > 0 && !copies.is_empty() {
        n = stays(&mut copies, Some(0));
    }
    copies.into_iter().map(|c| c.0).collect()
}

/// Whether a copy can be read from end to end (up to a minute: 2 GB).
fn sound(path: &Path) -> Res<()> {
    let conn = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX).map_err(e)?;
    let mut st = conn.prepare("PRAGMA quick_check(3)").map_err(e)?;
    let said: Vec<String> = st.query_map([], |r| r.get(0)).map_err(e)?.collect::<Result<_, _>>().map_err(e)?;
    // the search tables are made again from the texts: they do not count
    match said.into_iter().find(|x| x != "ok" && !x.contains("FTS5")) {
        Some(x) => Err(x),
        None => Ok(()),
    }
}

/// Leaves only the copies to be kept, after checking that the newest is good; if it is not, none is deleted.
/// Returns how many went. Takes a while: for a thread of its own.
pub fn tidy(db_path: &Path, also: Option<&Path>) -> Res<usize> {
    let dir = copies_dir(db_path);
    let keep = {
        // (not while a copy is being put in the database's place)
        let _one = FOLDER.lock().unwrap_or_else(|p| p.into_inner());
        settings(&db::open(db_path).map_err(e)?).keep as usize
    };
    if too_many(own_copies(&dir), keep, also).is_empty() {
        return Ok(0);
    }
    let newest = own_copies(&dir).into_iter().max_by_key(|c| c.1).map(|c| c.0).ok_or("Sin copias")?;
    sound(&newest).map_err(|x| format!("La copia nueva no se lee bien, así que no se ha borrado ninguna anterior: {x}"))?;
    let _one = FOLDER.lock().unwrap_or_else(|p| p.into_inner());
    let mut gone = 0;
    for p in too_many(own_copies(&dir), keep, also) {
        // (never the one just checked, whatever has come to the folder meanwhile)
        if p != newest && std::fs::remove_file(&p).is_ok() {
            gone += 1;
        }
    }
    // what a copy cut short (the PC turned off) left behind
    for d in std::fs::read_dir(&dir).map_err(e)?.flatten() {
        let old = d.metadata().and_then(|m| m.modified()).is_ok_and(|t| t.elapsed().is_ok_and(|x| x > Duration::from_secs(6 * 3600)));
        if old && d.file_name().to_string_lossy().starts_with(PREFIX) && d.file_name().to_string_lossy().ends_with(".db.part") {
            let _ = std::fs::remove_file(d.path());
        }
    }
    Ok(gone)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Copy {
    pub path: String,
    pub name: String,
    pub size: u64,
    /// seconds since 1970
    pub modified: u64,
    pub auto: bool,
}

/// Copies in the copies folder, in the old `copias` folder, and the ones made
/// before a big change next to the database. Newest first.
pub fn list_copies(db_path: &Path) -> Vec<Copy> {
    let mut out = Vec::new();
    let main = db_path.file_name().map(|n| n.to_os_string());
    // the program's other files next to the database («biodata-significado.db», «-mapa», «-biblioteca»…) are not copies
    let side = format!("{}-", db_path.file_stem().and_then(|n| n.to_str()).unwrap_or(""));
    let beside = db_path.parent().map(Path::to_path_buf);
    let mut dirs = vec![copies_dir(db_path), old_copies_dir(db_path), db_path.parent().unwrap_or(Path::new(".")).to_path_buf()];
    dirs.dedup();
    for dir in dirs {
        let Ok(rd) = std::fs::read_dir(&dir) else { continue };
        for entry in rd.flatten() {
            let p = entry.path();
            let name = p.file_stem().and_then(|n| n.to_str()).unwrap_or("").to_string();
            let is_side = beside.as_deref() == Some(dir.as_path()) && name.starts_with(&side);
            if p.extension().and_then(|x| x.to_str()) != Some("db") || p.file_name().map(|n| n.to_os_string()) == main || is_side {
                continue;
            }
            let Ok(md) = entry.metadata() else { continue };
            out.push(Copy {
                path: p.to_string_lossy().to_string(),
                auto: [PREFIX, OLD_PREFIX].iter().any(|p| name.strip_prefix(p).is_some_and(|r| r.starts_with(AUTO.trim_end()))),
                name,
                size: md.len(),
                modified: md.modified().ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map(|d| d.as_secs()).unwrap_or(0),
            });
        }
    }
    out.sort_by_key(|c| std::cmp::Reverse(c.modified));
    out
}

/// Only files listed by `list_copies` may be deleted from the program.
pub fn delete_copy(db_path: &Path, path: &str) -> Res<()> {
    if !list_copies(db_path).iter().any(|c| c.path == path) {
        return Err("Solo se pueden borrar las copias de la lista".into());
    }
    std::fs::remove_file(path).map_err(e)
}

/// Checks that `path` is a database of this program that it can open.
pub fn check_copy(path: &Path) -> Res<()> {
    let conn = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX)
        .map_err(|_| "No se puede abrir el archivo".to_string())?;
    let version: Option<u32> = db::get_meta(&conn, "data").ok().flatten().and_then(|v| v.parse().ok());
    let Some(v) = version else {
        return Err("Este archivo no es una base de datos de Gaudiya Vaisnavas DB".into());
    };
    if v > db::DATA_VERSION {
        return Err(format!("La copia es de una versión más nueva de Gaudiya Vaisnavas DB (formato {v}); actualiza el programa primero."));
    }
    conn.query_row("SELECT COUNT(*) FROM persons", [], |r| r.get::<_, i64>(0))
        .and_then(|_| conn.query_row("SELECT COUNT(*) FROM docs", [], |r| r.get::<_, i64>(0)))
        .map_err(|_| "La copia está incompleta o dañada".to_string())?;
    Ok(())
}

/// Before opening the database: if the PC went off just while a copy was taking its place (see `restore`), the one
/// there was is still put aside. It goes back, or the program would start with an empty one.
pub fn mend(db_path: &Path) {
    let aside = db_path.with_extension("db.old");
    if !db_path.exists() && aside.is_file() {
        let _ = std::fs::rename(&aside, db_path);
    }
}

/// Replaces the database with the copy at `src`. `conn` is the open
/// connection to `db_path` (nobody else may have it open: see Readers::alone);
/// it is closed, the files are swapped, and the new connection is returned.
/// What there was before is kept as a copy first.
pub fn restore(conn: Connection, db_path: &Path, src: &Path) -> (Connection, Res<PathBuf>) {
    // the copy asked for is not to be tidied away meanwhile
    let _one = FOLDER.lock().unwrap_or_else(|p| p.into_inner());
    let safety = match make(&conn, db_path, "antes de restaurar") {
        Ok(p) => p,
        // damaged (that is why no copy can be made of it): it is put aside as it is
        Err(x) if x.contains("malformed") || x.contains("not a database") => {
            drop(conn);
            let done = swap_damaged(db_path, src);
            return match db::open(db_path) {
                Ok(c) => (c, done),
                Err(y) => (Connection::open_in_memory().expect("memory database"), Err(done.err().unwrap_or_else(|| e(y)))),
            };
        }
        Err(x) => return (conn, Err(format!("No se pudo guardar lo actual antes de restaurar: {x}"))),
    };
    // the copy goes next to the database first: if this fails nothing changed
    let incoming = db_path.with_extension("db.restore");
    if let Err(x) = std::fs::copy(src, &incoming) {
        let _ = std::fs::remove_file(&incoming);
        return (conn, Err(e(x)));
    }
    let _ = conn.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);");
    drop(conn);
    for ext in ["db-wal", "db-shm"] {
        let _ = std::fs::remove_file(db_path.with_extension(ext));
    }
    // the one there was is only put aside until the other is in its place
    let aside = db_path.with_extension("db.old");
    let _ = std::fs::remove_file(&aside);
    let swapped = std::fs::rename(db_path, &aside).and_then(|_| {
        std::fs::rename(&incoming, db_path).inspect_err(|_| {
            let _ = std::fs::rename(&aside, db_path);
        })
    });
    let _ = std::fs::remove_file(&incoming);
    if swapped.is_ok() {
        let _ = std::fs::remove_file(&aside);
    }
    match (db::open(db_path), swapped) {
        (Ok(c), Ok(())) => (c, Ok(safety)),
        (Ok(c), Err(x)) => (c, Err(format!("No se pudo cambiar la base de datos; sigue la que había: {x}"))),
        (Err(x), _) => (Connection::open_in_memory().expect("memory database"), Err(e(x))),
    }
}

/// The same when the database cannot be opened: there is nothing to make a copy from, so the file itself is put aside
/// («biodata-dañada <date>.db», never deleted by the program) and the copy takes its place. The program has to start
/// again afterwards. Returns where the damaged one is.
pub fn rescue(db_path: &Path, src: &Path) -> Res<PathBuf> {
    let _one = FOLDER.lock().unwrap_or_else(|p| p.into_inner());
    swap_damaged(db_path, src)
}

fn swap_damaged(db_path: &Path, src: &Path) -> Res<PathBuf> {
    // (read from end to end: this is the moment to be sure)
    sound(src).map_err(|x| format!("Esa copia tampoco se lee bien; prueba con otra: {x}"))?;
    let incoming = db_path.with_extension("db.restore");
    if let Err(x) = std::fs::copy(src, &incoming) {
        let _ = std::fs::remove_file(&incoming);
        return Err(format!("No se pudo traer la copia; no se ha cambiado nada: {x}"));
    }
    let when = stamp(&Connection::open_in_memory().map_err(e)?, true);
    let stem = db_path.file_stem().and_then(|n| n.to_str()).unwrap_or("biodata").to_string();
    let aside = (1..)
        .map(|n| db_path.with_file_name(if n == 1 { format!("{stem}-dañada {when}.db") } else { format!("{stem}-dañada {when} ({n}).db") }))
        .find(|p| !p.exists())
        .unwrap();
    // with what was still to be put in it, which goes with that file and no other
    let (wal, wal_aside) = (db_path.with_extension("db-wal"), aside.with_extension("db-wal"));
    let swapped = (|| {
        if db_path.exists() {
            std::fs::rename(db_path, &aside)?;
        }
        if wal.exists() {
            std::fs::rename(&wal, &wal_aside)?;
        }
        std::fs::rename(&incoming, db_path)
    })();
    if let Err(x) = swapped {
        // as it was
        if aside.exists() && !db_path.exists() {
            let _ = std::fs::rename(&aside, db_path);
        }
        if wal_aside.exists() && !wal.exists() {
            let _ = std::fs::rename(&wal_aside, &wal);
        }
        let _ = std::fs::remove_file(&incoming);
        return Err(format!("No se pudo cambiar la base de datos; no se ha cambiado nada: {x}"));
    }
    let _ = std::fs::remove_file(db_path.with_extension("db-shm"));
    Ok(aside)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_damaged_database_is_put_aside_and_a_copy_takes_its_place() {
        let dir = std::env::temp_dir().join(format!("bio-backup-rescue-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let db_path = dir.join("biodata.db");
        let conn = db::open(&db_path).unwrap();
        db::init(&conn).unwrap();
        conn.execute("INSERT INTO persons(name, key) VALUES('Rupa Gosvami', 'rup gosvami')", []).unwrap();
        let copy = make(&conn, &db_path, "de prueba").unwrap();
        drop(conn);
        for ext in ["db-wal", "db-shm"] {
            let _ = std::fs::remove_file(db_path.with_extension(ext));
        }
        std::fs::write(&db_path, b"this is not a database at all, only some words").unwrap();
        std::fs::write(db_path.with_extension("db-wal"), b"wal").unwrap();
        // a copy that is no good changes nothing
        let bad = dir.join("mala.db");
        std::fs::write(&bad, b"neither is this one a database, not at all").unwrap();
        assert!(rescue(&db_path, &bad).is_err());
        assert!(std::fs::read(&db_path).unwrap().starts_with(b"this is not"));

        let aside = rescue(&db_path, &copy).unwrap();
        assert!(std::fs::read(&aside).unwrap().starts_with(b"this is not"), "the damaged one is still there");
        assert_eq!(std::fs::read(aside.with_extension("db-wal")).unwrap(), b"wal");
        assert!(!db_path.with_extension("db-wal").exists(), "its log does not touch the copy");
        let conn = db::open(&db_path).unwrap();
        assert!(!db::init(&conn).unwrap());
        assert_eq!(conn.query_row("SELECT name FROM persons", [], |r| r.get::<_, String>(0)).unwrap(), "Rupa Gosvami");
        assert!(copy.exists(), "the copy stays");
        // and it is not taken for a backup copy
        assert!(!list_copies(&db_path).iter().any(|c| c.name.contains("dañada")));
        drop(conn);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn copies_and_restore() {
        let dir = std::env::temp_dir().join(format!("bio-backup-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let db_path = dir.join("biodata.db");
        let conn = db::open(&db_path).unwrap();
        db::init(&conn).unwrap();
        conn.execute("INSERT INTO persons(name, key) VALUES('Rupa Gosvami', 'rup gosvami')", []).unwrap();
        conn.execute("INSERT INTO docs(collection, dir, title, stem, kind) VALUES('c', 'c', 'Rupa', 'rupa', 'md')", []).unwrap();

        // due the first time, not again right away
        assert!(auto_backup(&db_path).unwrap().is_some());
        assert!(auto_backup(&db_path).unwrap().is_none());
        // three in all, whatever they are called; other files and folders are left alone
        let old = |name: &str, days: u64| {
            let p = copies_dir(&db_path).join(name);
            std::fs::write(&p, b"x").unwrap();
            std::fs::File::options().write(true).open(&p).unwrap().set_modified(SystemTime::now() - Duration::from_secs(days * 86400)).unwrap();
            p
        };
        let gone = [
            old("Gaudiya Vaisnavas DB antes de unir textos 2020-01-02 1000.db", 2),
            old("Gaudiya Vaisnavas DB automática 2020-01-03.db", 20),
            old("Bio-Data automática 2020-01-01.db", 40),
        ];
        let stay = [old("Gaudiya Vaisnavas DB 2020-01-04 1000.db", 1), old("Gaudiya Vaisnavas DB automática 2020-01-02.db", 7), old("mi copia.db", 90)];
        std::fs::create_dir(copies_dir(&db_path).join("Gaudiya Vaisnavas DB carpeta.db")).unwrap();
        assert_eq!(tidy(&db_path, None).unwrap(), 3);
        assert!(gone.iter().all(|p| !p.exists()) && stay.iter().all(|p| p.exists()));
        assert!(copies_dir(&db_path).join("Gaudiya Vaisnavas DB carpeta.db").is_dir());
        assert_eq!(tidy(&db_path, None).unwrap(), 0);

        let good = list_copies(&db_path).into_iter().find(|c| c.auto && c.size > 1).unwrap();
        assert!(check_copy(Path::new(&good.path)).is_ok());
        assert!(check_copy(&stay[0]).is_err(), "not a database");

        // the program's other files next to the database are not copies
        std::fs::write(dir.join("biodata-mapa.db"), b"x").unwrap();
        std::fs::write(dir.join("biodata antes de limpiar notas.db"), b"x").unwrap();
        let names: Vec<String> = list_copies(&db_path).into_iter().map(|c| c.name).collect();
        assert!(!names.iter().any(|n| n == "biodata-mapa" || n == "biodata") && names.iter().any(|n| n == "biodata antes de limpiar notas"));

        // a change after the copy disappears when the copy is restored
        conn.execute("INSERT INTO persons(name, key) VALUES('Jiva', 'jiv')", []).unwrap();
        let (conn, r) = restore(conn, &db_path, Path::new(&good.path));
        let safety = r.unwrap();
        assert!(safety.exists());
        let n: i64 = conn.query_row("SELECT COUNT(*) FROM persons", [], |r| r.get(0)).unwrap();
        assert_eq!(n, 1);
        // the copy made before restoring still has the change
        let old = Connection::open(&safety).unwrap();
        let n: i64 = old.query_row("SELECT COUNT(*) FROM persons", [], |r| r.get(0)).unwrap();
        assert_eq!(n, 2);
        drop(old);
        drop(conn);
        assert!(delete_copy(&db_path, &dir.join("otro.db").to_string_lossy()).is_err(), "not in the list");
        delete_copy(&db_path, &safety.to_string_lossy()).unwrap();
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_restore_cut_short_loses_nothing() {
        let dir = std::env::temp_dir().join(format!("bio-backup-mend-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let db_path = dir.join("biodata.db");
        std::fs::write(dir.join("biodata.db.old"), b"what there was").unwrap();
        mend(&db_path);
        assert_eq!(std::fs::read(&db_path).unwrap(), b"what there was");
        // with the database in its place nothing is touched
        std::fs::write(dir.join("biodata.db.old"), b"older").unwrap();
        mend(&db_path);
        assert_eq!(std::fs::read(&db_path).unwrap(), b"what there was");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_new_copy_that_cannot_be_read_deletes_nothing() {
        let dir = std::env::temp_dir().join(format!("bio-backup-bad-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(dir.join("copias")).unwrap();
        let db_path = dir.join("biodata.db");
        db::init(&db::open(&db_path).unwrap()).unwrap();
        for (i, d) in ["01", "02", "03", "04", "05"].iter().enumerate() {
            let p = dir.join("copias").join(format!("{PREFIX}2020-01-{d}.db"));
            std::fs::write(&p, b"not a database").unwrap();
            std::fs::File::options().write(true).open(&p).unwrap().set_modified(SystemTime::now() - Duration::from_secs(86400 * (9 - i as u64))).unwrap();
        }
        assert!(tidy(&db_path, None).is_err());
        assert_eq!(own_copies(&dir.join("copias")).len(), 5);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn which_copies_stay() {
        // (days ago, size) → what stays of them
        let left = |list: &[(u64, u64)], keep: usize, also: Option<&str>| -> Vec<u64> {
            let now = SystemTime::now();
            let all: Vec<Found> = list.iter().map(|&(d, size)| (PathBuf::from(d.to_string()), now - Duration::from_secs(d * 86400), size)).collect();
            let gone = too_many(all.clone(), keep, also.map(Path::new));
            all.iter().filter(|c| !gone.contains(&c.0)).map(|c| c.0.to_str().unwrap().parse().unwrap()).collect()
        };
        assert_eq!(left(&[(0, 100), (1, 100), (2, 100)], 3, None), [0, 1, 2]);
        // the two newest and the newest of a week before
        assert_eq!(left(&[(0, 100), (1, 100), (2, 100), (3, 100), (8, 100), (15, 100)], 3, None), [0, 1, 8]);
        assert_eq!(left(&[(0, 100), (7, 100), (14, 100), (21, 100)], 3, None), [0, 7, 14]);
        // all of the same days: the oldest of them
        assert_eq!(left(&[(0, 100), (1, 100), (2, 100), (3, 100)], 3, None), [0, 1, 3]);
        assert_eq!(left(&[(0, 100), (1, 100), (9, 100), (20, 100)], 2, None), [0, 9]);
        assert_eq!(left(&[(0, 100), (1, 100), (9, 100)], 1, None), [0]);
        // a database that is suddenly tiny (26-10-2026) does not push out the good copy
        assert_eq!(left(&[(0, 5), (7, 5), (14, 5), (21, 100), (28, 100)], 3, None), [0, 7, 21]);
        // the copy just gone back to stays
        assert_eq!(left(&[(0, 100), (1, 100), (2, 100), (3, 100), (30, 100)], 3, Some("3")), [0, 3, 30]);
    }
}
