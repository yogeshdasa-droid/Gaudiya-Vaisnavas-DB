//! Connections only for reading (23-12-2026). The window asks for many things
//! at once (lists, pictures, a text) and everything went through one single
//! connection: a search of half a second held up all the rest. Now each
//! reading takes a connection of its own from this small group, and the one
//! that writes stays apart. In WAL mode readers and the writer do not wait
//! for each other.
//!
//! The readers see the file through the memory (`mmap_size`): the search
//! tables are too big for each connection's own cache, and Windows already
//! has them in memory. Windows cannot shrink nor replace a file seen that
//! way, so what does so (restoring a copy, giving space back) goes through
//! `alone`, which closes them first.

use rusqlite::{Connection, OpenFlags};
use std::path::{Path, PathBuf};
use std::sync::{Condvar, Mutex, MutexGuard};

type Res<T> = Result<T, String>;

/// How many can read at once; more than this wait for their turn.
const MOST: usize = 5;
/// SQLite lowers it to what it was built for (about 2 GB); the rest of a bigger file is read as always.
const MMAP: i64 = 4 << 30;

#[derive(Default)]
struct State {
    idle: Vec<Connection>,
    /// connections in use
    out: usize,
    /// somebody needs the file for himself
    closed: bool,
}

pub struct Readers {
    path: PathBuf,
    state: Mutex<State>,
    change: Condvar,
}

/// A connection in use: it goes back on its own, also if the reading fails half way.
struct Lease<'a> {
    of: &'a Readers,
    conn: Option<Connection>,
}

impl Drop for Lease<'_> {
    fn drop(&mut self) {
        let mut s = self.of.state();
        s.out -= 1;
        // after a panic the connection is not used again
        if let Some(c) = self.conn.take().filter(|_| !std::thread::panicking()) {
            s.idle.push(c);
        }
        drop(s);
        self.of.change.notify_all();
    }
}

impl Readers {
    pub fn new(path: &Path) -> Self {
        Readers { path: path.to_path_buf(), state: Mutex::default(), change: Condvar::new() }
    }

    fn state(&self) -> MutexGuard<'_, State> {
        self.state.lock().unwrap_or_else(|p| p.into_inner())
    }

    fn open(&self) -> rusqlite::Result<Connection> {
        let conn = Connection::open_with_flags(&self.path, OpenFlags::SQLITE_OPEN_READ_WRITE | OpenFlags::SQLITE_OPEN_NO_MUTEX)?;
        conn.busy_timeout(std::time::Duration::from_secs(30))?;
        conn.pragma_update(None, "temp_store", "MEMORY")?;
        // (once it only reads, not even this list of words can be asked for)
        conn.execute_batch(crate::search::WORDS)?;
        conn.pragma_update(None, "query_only", true)?;
        conn.pragma_update(None, "cache_size", -16000)?;
        // answers with the size it takes
        conn.query_row(&format!("PRAGMA mmap_size = {MMAP}"), [], |_| Ok(()))?;
        Ok(conn)
    }

    /// Reads with a connection of its own. Not to be called from inside another reading.
    pub fn with<T>(&self, f: impl FnOnce(&Connection) -> Res<T>) -> Res<T> {
        let mut s = self.state();
        while s.closed || s.out >= MOST {
            s = self.change.wait(s).unwrap_or_else(|p| p.into_inner());
        }
        s.out += 1;
        let mut lease = Lease { of: self, conn: s.idle.pop() };
        drop(s);
        if lease.conn.is_none() {
            lease.conn = Some(self.open().map_err(|e| e.to_string())?);
        }
        f(lease.conn.as_ref().unwrap())
    }

    /// Does `f` with no reader open: those reading finish, the rest wait.
    pub fn alone<T>(&self, f: impl FnOnce() -> T) -> T {
        struct Reopen<'a>(&'a Readers);
        impl Drop for Reopen<'_> {
            fn drop(&mut self) {
                self.0.state().closed = false;
                self.0.change.notify_all();
            }
        }
        let mut s = self.state();
        while s.closed {
            s = self.change.wait(s).unwrap_or_else(|p| p.into_inner());
        }
        s.closed = true;
        let _reopen = Reopen(self);
        while s.out > 0 {
            s = self.change.wait(s).unwrap_or_else(|p| p.into_inner());
        }
        s.idle.clear();
        drop(s);
        f()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::time::Duration;

    fn place(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("bio-readers-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn count(c: &Connection) -> Res<i64> {
        c.query_row("SELECT COUNT(*) FROM persons", [], |r| r.get(0)).map_err(|e| e.to_string())
    }

    #[test]
    fn read_at_once_and_never_write() {
        let dir = place("once");
        let path = dir.join("biodata.db");
        let w = crate::db::open(&path).unwrap();
        crate::db::init(&w).unwrap();
        w.execute("INSERT INTO persons(name, key) VALUES('Rupa', 'rup')", []).unwrap();
        let readers = Readers::new(&path);
        // what has just been written is seen
        assert_eq!(readers.with(count).unwrap(), 1);
        w.execute("INSERT INTO persons(name, key) VALUES('Jiva', 'jiv')", []).unwrap();
        assert_eq!(readers.with(count).unwrap(), 2);
        assert!(readers.with(|c| c.execute("DELETE FROM persons", []).map_err(|e| e.to_string())).is_err());

        // several at the same time, never more than MOST
        let (now, most) = (AtomicUsize::new(0), AtomicUsize::new(0));
        std::thread::scope(|s| {
            for _ in 0..20 {
                s.spawn(|| {
                    readers
                        .with(|c| {
                            most.fetch_max(now.fetch_add(1, Ordering::SeqCst) + 1, Ordering::SeqCst);
                            std::thread::sleep(Duration::from_millis(20));
                            let n = count(c);
                            now.fetch_sub(1, Ordering::SeqCst);
                            n
                        })
                        .unwrap();
                });
            }
        });
        assert_eq!(most.load(Ordering::SeqCst), MOST);

        // one that fails half way leaves the others working
        let broken = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| readers.with(|_| -> Res<()> { panic!("a test") })));
        assert!(broken.is_err());
        assert_eq!(readers.state().out, 0);
        assert_eq!(readers.with(count).unwrap(), 2);
        drop(readers);
        drop(w);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn alone_the_file_can_be_shrunk_and_replaced() {
        let dir = place("alone");
        let path = dir.join("biodata.db");
        let w = crate::db::open(&path).unwrap();
        crate::db::init(&w).unwrap();
        w.execute("INSERT INTO persons(name, key) VALUES('Rupa', 'rup')", []).unwrap();
        w.execute("INSERT INTO person_photos(person_id, mime, data) VALUES(1, 'image/png', zeroblob(3000000))", []).unwrap();
        // (and enough that stays: from a thousand pages on SQLite tries to cut the file on its own before, and cannot)
        w.execute("INSERT INTO place_photos(place_id, mime, data) VALUES(1, 'image/png', zeroblob(6000000))", []).unwrap();
        w.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);").unwrap();
        let readers = Readers::new(&path);
        let photo = |c: &Connection| c.query_row("SELECT length(data) FROM person_photos", [], |r| r.get::<_, i64>(0)).map_err(|e| e.to_string());
        assert_eq!(readers.with(photo).unwrap(), 3_000_000);

        // the space comes back although a reader had the file in its memory
        let before = std::fs::metadata(&path).unwrap().len();
        w.execute("DELETE FROM person_photos", []).unwrap();
        crate::store::shrink(&w, |last| readers.alone(last)).unwrap();
        assert!(std::fs::metadata(&path).unwrap().len() < before - 2_900_000, "the file is smaller");
        assert_eq!(readers.with(count).unwrap(), 1);

        // and the file can be taken away and another one put there
        let other = dir.join("other.db");
        let o = crate::db::open(&other).unwrap();
        crate::db::init(&o).unwrap();
        o.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);").unwrap();
        drop(o);
        readers.alone(|| {
            drop(w);
            std::fs::remove_file(&path).unwrap();
            std::fs::rename(&other, &path).unwrap();
        });
        assert_eq!(readers.with(count).unwrap(), 0);
        drop(readers);
        let _ = std::fs::remove_dir_all(&dir);
    }

    /// Giving space back with a copy of the real library, which loses its earlier versions
    /// (cargo test shrink_real -- --ignored --nocapture, BIO_DB=<copy>)
    #[test]
    #[ignore]
    fn shrink_real() {
        let path = PathBuf::from(std::env::var("BIO_DB").unwrap());
        let size = || std::fs::metadata(&path).unwrap().len() / 1048576;
        let readers = Readers::new(&path);
        readers.with(count).unwrap();
        let c = crate::db::open(&path).unwrap();
        let (before, gone) = (size(), crate::store::clear_versions(&c).unwrap());
        crate::store::shrink(&c, |last| readers.alone(last)).unwrap();
        println!("{gone} versions: {before} MB → {} MB", size());
        let needs: u64 = c.query_row("SELECT page_count * page_size FROM pragma_page_count, pragma_page_size", [], |r| r.get(0)).unwrap();
        assert_eq!(size(), needs / 1048576);
    }
}
