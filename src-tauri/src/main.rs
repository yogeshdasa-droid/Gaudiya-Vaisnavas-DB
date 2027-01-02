#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod ai;
mod backup;
mod web;
mod calendar;
mod check;
mod chronicle;
mod convert;
mod db;
mod dictionary;
mod duration;
mod export;
mod extract;
mod fill;
mod fold;
mod import;
mod library;
mod overview;
mod pictures;
mod places;
mod readers;
mod replace;
mod sanskrit;
mod search;
mod semantic;
mod store;
mod text;
mod tiles;
mod verse_books;
mod verse_brs;
mod verse_cites;
mod verse_index;
mod verse_read;
mod verse_sets;
mod verse_tidy;
mod verse_told;
mod verse_own;
mod verse_works;

use rusqlite::Connection;
use serde::Serialize;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, MutexGuard};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_opener::OpenerExt;

/// Imported automatically the first time the program starts (if they exist).
const DEFAULT_SOURCES: &[(&str, &str)] = &[
    (r"G:\Whispers\Data Bases\Obsidian\Biografias", "Obsidian Biografías"),
    (r"G:\Whispers\Data Bases\Vaisnava's Biographies", "Calibre"),
    (r"G:\Whispers\Data Bases\Calibre\Yogi Library\Vaisnava's Biographies", "Calibre"),
    (r"G:\Whispers\Data Bases\Obsidian\Goswami Grantha\BIOGRAPH", "Goswami Grantha"),
];

struct AppState {
    db_path: PathBuf,
    /// the connection that writes (use `db()`)
    conn: Mutex<Connection>,
    /// the ones that only read, several at once (use `read()`)
    readers: readers::Readers,
    /// an import or a search-table rebuild is running
    busy: Arc<AtomicBool>,
    /// an automatic backup copy is being made
    backing_up: Arc<AtomicBool>,
    /// the database could not be opened (damaged, of a newer version…): the window shows how to go on
    startup_error: Option<StartupProblem>,
    /// the search by meaning (its own file and thread)
    semantic: Arc<semantic::Shared>,
    /// filling in records with the local AI (its own thread)
    ai: Arc<ai::Shared>,
}

type CmdResult<T> = Result<T, String>;

/// Why the library could not be opened.
#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
struct StartupProblem {
    /// newer: written by a newer version of the program · damaged: the file cannot be read ·
    /// copy: no copy could be made before changing its format (nothing has been changed) · other
    kind: &'static str,
    message: String,
}

impl StartupProblem {
    fn new(kind: &'static str, message: impl std::fmt::Display) -> Self {
        StartupProblem { kind, message: message.to_string() }
    }
}

impl From<rusqlite::Error> for StartupProblem {
    fn from(x: rusqlite::Error) -> Self {
        use rusqlite::ErrorCode::{DatabaseCorrupt, NotADatabase};
        let damaged = matches!(x.sqlite_error_code(), Some(DatabaseCorrupt | NotADatabase));
        StartupProblem::new(if damaged { "damaged" } else { "other" }, x)
    }
}

impl AppState {
    /// The connection that writes. (If something failed while it was in use, what it had half done was undone: it goes on.)
    fn db(&self) -> MutexGuard<'_, Connection> {
        self.conn.lock().unwrap_or_else(|p| p.into_inner())
    }

    /// Reads without waiting for anybody else (nor holding anybody up).
    fn read<T>(&self, f: impl FnOnce(&Connection) -> CmdResult<T>) -> CmdResult<T> {
        self.readers.with(f)
    }
}

fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Status {
    docs: i64,
    sections: i64,
    persons: i64,
    trash: i64,
    files_mb: f64,
    busy: bool,
    db_path: String,
    db_size: u64,
}

#[tauri::command]
async fn get_status(state: State<'_, AppState>) -> CmdResult<Status> {
    if let Some(e) = &state.startup_error {
        return Err(e.message.clone());
    }
    state.read(|conn| {
        let count = |sql: &str| conn.query_row(sql, [], |r| r.get::<_, i64>(0)).unwrap_or(0);
        Ok(Status {
            docs: count("SELECT COUNT(*) FROM docs WHERE deleted IS NULL"),
            sections: count("SELECT COUNT(*) FROM sections"),
            persons: count("SELECT COUNT(*) FROM persons"),
            trash: count("SELECT (SELECT COUNT(*) FROM docs WHERE deleted IS NOT NULL) + (SELECT COUNT(*) FROM history WHERE kind = 'gone')"),
            files_mb: count("SELECT COALESCE(SUM(length(data)), 0) FROM files") as f64 / 1048576.0,
            busy: state.busy.load(Ordering::SeqCst),
            db_path: state.db_path.to_string_lossy().to_string(),
            db_size: db_size(&state.db_path),
        })
    })
}

/// Why the library could not be opened (null: it is open).
#[tauri::command]
async fn startup_problem(state: State<'_, AppState>) -> CmdResult<Option<StartupProblem>> {
    Ok(state.startup_error.clone())
}

/// Opens the library and leaves it ready to use. Returns whether its search tables have to be made again and whether
/// this is the first time the program starts.
fn open_library(db_path: &Path) -> Result<(Connection, bool, bool), StartupProblem> {
    let mut conn = db::open(db_path)?;
    match db::format_of(&conn)? {
        // the message says what to do (see db::init)
        Some(f) if f > db::DATA_VERSION => return Err(StartupProblem::new("newer", db::init(&conn).err().unwrap_or_default())),
        // the format is about to change: a copy first, or nothing is touched
        Some(f) if f < db::DATA_VERSION => {
            backup::make(&conn, db_path, "antes de actualizar").map_err(|x| StartupProblem::new("copy", x))?;
        }
        _ => {}
    }
    let stale = db::init(&conn).map_err(|x| StartupProblem::new(if x.contains("malformed") { "damaged" } else { "other" }, x))?;
    let first_run = db::get_meta(&conn, "initial_import")?.is_none();
    if first_run {
        db::set_meta(&conn, "initial_import", "1")?;
        db::set_meta(&conn, "callouts_cleaned", "1")?; // the import cleans them
        db::set_meta(&conn, "titles_tidied", "1")?; // and tidies the titles
        db::set_meta(&conn, "keys_v2", "1")?;
    }
    let other = |x: String| StartupProblem::new("other", x);
    if db::get_meta(&conn, "callouts_cleaned")?.is_none() {
        // One-time cleanup of the notes imported before; a copy of the database is kept next to it first.
        let copy = db_path.with_file_name("biodata antes de limpiar notas.db");
        if !copy.exists() {
            conn.execute("VACUUM INTO ?1", [copy.to_string_lossy()])?;
        }
        store::clean_callouts(&mut conn).map_err(other)?;
        db::set_meta(&conn, "callouts_cleaned", "1")?;
    }
    if db::get_meta(&conn, "titles_tidied")?.is_none() {
        // one-time: titles of old Word files imported before (a few rows)
        store::tidy_doc_titles(&mut conn).map_err(other)?;
        db::set_meta(&conn, "titles_tidied", "1")?;
    }
    if db::get_meta(&conn, "keys_v2")?.is_none() {
        // "Srimad …" names: their keys now leave the honorific out
        store::refresh_person_keys(&mut conn).map_err(other)?;
        db::set_meta(&conn, "keys_v2", "1")?;
    }
    if db::get_meta(&conn, "pages_to_gallery")?.is_none() {
        // one-time: scanned pages of text that stood as the portrait of a record go to its pictures
        store::pages_to_gallery(&mut conn).map_err(other)?;
        db::set_meta(&conn, "pages_to_gallery", "1")?;
    }
    let _ = seed_parampara_once(&mut conn);
    Ok((conn, stale, first_run))
}

/// What the database takes on the disk, with what is still to be put in it.
fn db_size(path: &Path) -> u64 {
    [path.to_path_buf(), path.with_extension("db-wal")].iter().filter_map(|p| std::fs::metadata(p).ok()).map(|m| m.len()).sum()
}

// ---------------------------------------------------------------- background work

/// Runs `job` on its own connection in a background thread; the UI keeps working.
fn background(app: &AppHandle, job: impl FnOnce(&mut Connection, &AppHandle) -> Result<(), String> + Send + 'static) -> CmdResult<()> {
    let state = app.state::<AppState>();
    if state.startup_error.is_some() {
        return Err("La base de datos no está disponible".into());
    }
    if state.busy.swap(true, Ordering::SeqCst) {
        return Err("Ya hay una importación en marcha; espera a que termine.".into());
    }
    let flag = state.busy.clone();
    let db_path = state.db_path.clone();
    let app = app.clone();
    std::thread::spawn(move || {
        // (a failure of the program half way does not leave it «busy» for ever)
        let result = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| db::open(&db_path).map_err(err).and_then(|mut conn| job(&mut conn, &app))))
            .unwrap_or_else(|_| Err("Algo ha fallado a mitad del trabajo; lo que estaba a medias no se ha guardado.".into()));
        if let Err(e) = result {
            let _ = app.emit("import-error", e);
        }
        flag.store(false, Ordering::SeqCst);
        let _ = app.emit("busy-end", ());
    });
    Ok(())
}

fn start_import(app: &AppHandle, opts: import::Options) -> CmdResult<()> {
    background(app, move |conn, app| {
        let summary = import::run(conn, &opts, |p| {
            let _ = app.emit("import-progress", p);
        })?;
        // after the first import the records exist: the Guru Paramparā can start
        let _ = seed_parampara_once(conn);
        let _ = app.emit("import-done", summary);
        Ok(())
    })
}

/// Fills the Guru Paramparā with the usual line the first time there are
/// records (never again: the user may have emptied it on purpose).
fn seed_parampara_once(conn: &mut Connection) -> CmdResult<()> {
    if db::get_meta(conn, "parampara_seeded").map_err(err)?.is_some() {
        return Ok(());
    }
    let persons: i64 = conn.query_row("SELECT COUNT(*) FROM persons", [], |r| r.get(0)).map_err(err)?;
    if persons > 0 {
        store::seed_parampara(conn)?;
        db::set_meta(conn, "parampara_seeded", "1").map_err(err)?;
    }
    Ok(())
}

fn start_rebuild(app: &AppHandle) -> CmdResult<()> {
    background(app, |conn, app| {
        store::rebuild_fts(conn, |done, total| {
            let _ = app.emit("import-progress", import::Progress { phase: "fts", done, total });
        })?;
        let _ = app.emit("import-done", import::Summary::default());
        Ok(())
    })
}

/// Never more than three copies (see backup.rs): once the new one is seen to be good the older ones go, in a thread of its own.
fn tidy_copies(app: &AppHandle, also: Option<PathBuf>) {
    let app = app.clone();
    std::thread::spawn(move || match backup::tidy(&app.state::<AppState>().db_path, also.as_deref()) {
        Ok(0) => {}
        Ok(n) => {
            let _ = app.emit("copies-tidied", n);
        }
        Err(e) => {
            let _ = app.emit("import-error", format!("Copias de seguridad: {e}"));
        }
    });
}

// ---------------------------------------------------------------- find and replace

#[tauri::command]
async fn replace_preview(state: State<'_, AppState>, spec: replace::Spec) -> CmdResult<replace::Preview> {
    let r = replace::Replacer::new(&spec)?;
    state.read(|c| replace::preview(c, &r, spec.scope))
}

/// Makes the replacement in the background, after a copy of the database.
#[tauri::command]
async fn replace_apply(app: AppHandle, spec: replace::Spec) -> CmdResult<()> {
    let r = replace::Replacer::new(&spec)?;
    let db_path = app.state::<AppState>().db_path.clone();
    background(&app, move |conn, app| {
        let _ = app.emit("import-progress", import::Progress { phase: "backup", done: 0, total: 1 });
        let target = backup::make(conn, &db_path, "antes de reemplazar")?;
        let mut done = store::replace_all(conn, &r, spec.scope, |done, total| {
            let _ = app.emit("import-progress", import::Progress { phase: "replace", done, total });
        })?;
        done.backup = target.to_string_lossy().to_string();
        let _ = app.emit("replace-done", done);
        tidy_copies(app, None);
        // the search by meaning follows the new text
        let state = app.state::<AppState>();
        if semantic::status(&state.db_path, &state.semantic).pieces > 0 {
            let _ = start_semantic(app);
        }
        Ok(())
    })
}

/// Makes the library take less space (covers, PDF texts, original PDFs), in
/// the background and after a copy of the database.
#[tauri::command]
async fn slim_library(app: AppHandle, what: store::Slim) -> CmdResult<()> {
    let db_path = app.state::<AppState>().db_path.clone();
    background(&app, move |conn, app| {
        let before = db_size(&db_path);
        let _ = app.emit("import-progress", import::Progress { phase: "backup", done: 0, total: 1 });
        let target = backup::make(conn, &db_path, "antes de ocupar menos")?;
        let mut done = store::slim_library(conn, what, |done, total| {
            let _ = app.emit("import-progress", import::Progress { phase: "slim", done, total });
        })?;
        store::shrink(conn, |last| app.state::<AppState>().readers.alone(last))?;
        done.before = before;
        done.after = db_size(&db_path);
        done.backup = target.to_string_lossy().to_string();
        let _ = app.emit("slim-done", done);
        tidy_copies(app, None);
        // the search by meaning follows the new text
        let state = app.state::<AppState>();
        if what.pdf_text && semantic::status(&state.db_path, &state.semantic).pieces > 0 {
            let _ = start_semantic(app);
        }
        Ok(())
    })
}

/// One text per record (all records, or only `person_id`), in the
/// background; for all of them a copy of the database is made first.
#[tauri::command]
async fn join_texts(app: AppHandle, person_id: Option<i64>, order: Option<Vec<i64>>) -> CmdResult<()> {
    let db_path = app.state::<AppState>().db_path.clone();
    background(&app, move |conn, app| {
        let mut backup_path = String::new();
        if person_id.is_none() {
            let _ = app.emit("import-progress", import::Progress { phase: "backup", done: 0, total: 1 });
            backup_path = backup::make(conn, &db_path, "antes de unir textos")?.to_string_lossy().to_string();
        }
        let mut done = store::join_person_texts(conn, person_id, order.as_deref().unwrap_or(&[]), |done, total| {
            let _ = app.emit("import-progress", import::Progress { phase: "join", done, total });
        })?;
        let copied = !backup_path.is_empty();
        done.backup = backup_path;
        let _ = app.emit("join-done", done);
        if copied {
            tidy_copies(app, None);
        }
        let state = app.state::<AppState>();
        if semantic::status(&state.db_path, &state.semantic).pieces > 0 {
            let _ = start_semantic(app);
        }
        Ok(())
    })
}

/// How many earlier versions there are, and their size in bytes.
#[tauri::command]
async fn versions_size(state: State<'_, AppState>) -> CmdResult<(i64, i64)> {
    state.read(store::versions_size)
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct VersionsCleared {
    count: usize,
    before: u64,
    after: u64,
    backup: String,
}

/// Empties the earlier versions, in the background and after a copy of the database.
#[tauri::command]
async fn clear_versions(app: AppHandle) -> CmdResult<()> {
    let db_path = app.state::<AppState>().db_path.clone();
    background(&app, move |conn, app| {
        let before = db_size(&db_path);
        let _ = app.emit("import-progress", import::Progress { phase: "backup", done: 0, total: 1 });
        let target = backup::make(conn, &db_path, "antes de vaciar versiones")?;
        let count = store::clear_versions(conn)?;
        store::shrink(conn, |last| app.state::<AppState>().readers.alone(last))?;
        let _ = app.emit(
            "versions-cleared",
            VersionsCleared { count, before, after: db_size(&db_path), backup: target.to_string_lossy().to_string() },
        );
        tidy_copies(app, None);
        Ok(())
    })
}

// ---------------------------------------------------------------- rellenar fichas

/// Looks for new proposals (calendar, disciples) and returns how many.
#[tauri::command]
async fn fill_gather(state: State<'_, AppState>) -> CmdResult<usize> {
    let side = fill::open(&state.db_path)?;
    fill::gather(&state.db(), &side)
}

#[tauri::command]
async fn fill_list(state: State<'_, AppState>) -> CmdResult<Vec<fill::Proposal>> {
    let side = fill::open(&state.db_path)?;
    state.read(|c| fill::list(c, &side))
}

#[tauri::command]
async fn fill_accept(state: State<'_, AppState>, ids: Vec<i64>) -> CmdResult<usize> {
    let side = fill::open(&state.db_path)?;
    fill::accept(&mut state.db(), &side, &ids)
}

#[tauri::command]
async fn fill_reject(state: State<'_, AppState>, ids: Vec<i64>) -> CmdResult<()> {
    fill::reject(&fill::open(&state.db_path)?, &ids)
}

#[tauri::command]
async fn ai_status(state: State<'_, AppState>) -> CmdResult<ai::Status> {
    Ok(ai::status(&state.db_path, &state.ai))
}

/// The local AI reads the records (all, or the first `limit` still to
/// read) in a thread of its own; progress in "ai-progress" events.
#[tauri::command]
async fn ai_start(app: AppHandle, limit: Option<usize>) -> CmdResult<()> {
    let state = app.state::<AppState>();
    if state.startup_error.is_some() {
        return Err("La base de datos no está disponible".into());
    }
    let shared = state.ai.clone();
    if shared.busy.swap(true, Ordering::SeqCst) {
        return Ok(());
    }
    shared.stop.store(false, Ordering::SeqCst);
    let (db_path, app) = (state.db_path.clone(), app.clone());
    std::thread::spawn(move || {
        let r = ai::run(&db_path, &shared, limit, |done, total, name| {
            *shared.progress.lock().unwrap() = (done, total, name.to_string());
            let _ = app.emit("ai-progress", (done, total, name));
        });
        *shared.progress.lock().unwrap() = (0, 0, String::new());
        shared.busy.store(false, Ordering::SeqCst);
        match r {
            Ok(done) => {
                let _ = app.emit("ai-done", done);
            }
            Err(e) => {
                let _ = app.emit("ai-error", e);
            }
        }
    });
    Ok(())
}

#[tauri::command]
async fn ai_stop(state: State<'_, AppState>) -> CmdResult<()> {
    state.ai.stop.store(true, Ordering::SeqCst);
    Ok(())
}

/// The model the AI reads with (chosen in Ajustes › Rellenar fichas).
#[tauri::command]
async fn ai_set_model(state: State<'_, AppState>, name: String) -> CmdResult<()> {
    ai::set_model(&db::open(&state.db_path).map_err(err)?, &name)
}

/// Downloads the model of the AI through Ollama; progress in "ai-pull" events.
#[tauri::command]
async fn ai_pull(app: AppHandle) -> CmdResult<()> {
    let name = ai::model(&db::open(&app.state::<AppState>().db_path).map_err(err)?);
    std::thread::spawn(move || {
        let r = semantic::pull_model(&name, |p| {
            let _ = app.emit("ai-pull", p);
        });
        let _ = app.emit("ai-pull-done", r.err());
    });
    Ok(())
}

/// Plain words of the library with a known spelling with diacritics.
#[tauri::command]
async fn diacritic_suggestions(state: State<'_, AppState>) -> CmdResult<Vec<replace::Suggestion>> {
    state.read(replace::suggestions)
}

// ---------------------------------------------------------------- search by meaning

/// Brings the vectors up to date in a thread of their own (nothing if it is
/// already running).
fn start_semantic(app: &AppHandle) -> CmdResult<()> {
    let state = app.state::<AppState>();
    if state.startup_error.is_some() {
        return Err("La base de datos no está disponible".into());
    }
    let shared = state.semantic.clone();
    if shared.busy.swap(true, Ordering::SeqCst) {
        return Ok(());
    }
    shared.stop.store(false, Ordering::SeqCst);
    let (db_path, app) = (state.db_path.clone(), app.clone());
    std::thread::spawn(move || {
        let r = semantic::update_index(&db_path, &shared, |done, total| {
            *shared.progress.lock().unwrap() = (done, total);
            let _ = app.emit("semantic-progress", (done, total));
        });
        *shared.progress.lock().unwrap() = (0, 0);
        shared.busy.store(false, Ordering::SeqCst);
        match r {
            Ok(done) => {
                let _ = app.emit("semantic-done", done);
            }
            Err(e) => {
                let _ = app.emit("semantic-error", e);
            }
        }
    });
    Ok(())
}

#[tauri::command]
async fn semantic_status(state: State<'_, AppState>) -> CmdResult<semantic::Status> {
    Ok(semantic::status(&state.db_path, &state.semantic))
}

#[tauri::command]
async fn semantic_index(app: AppHandle) -> CmdResult<()> {
    start_semantic(&app)
}

#[tauri::command]
async fn semantic_stop(state: State<'_, AppState>) -> CmdResult<()> {
    state.semantic.stop.store(true, Ordering::SeqCst);
    Ok(())
}

/// Downloads the model through Ollama; progress in "semantic-pull" events.
#[tauri::command]
async fn semantic_pull(app: AppHandle) -> CmdResult<()> {
    std::thread::spawn(move || {
        let r = semantic::pull(|p| {
            let _ = app.emit("semantic-pull", p);
        });
        let _ = app.emit("semantic-pull-done", r.err());
    });
    Ok(())
}

#[tauri::command]
async fn semantic_search(state: State<'_, AppState>, params: search::SearchParams) -> CmdResult<search::SearchResult> {
    // its own connection: asking the model must not hold up the rest
    let conn = db::open(&state.db_path).map_err(err)?;
    semantic::search(&conn, &state.db_path, &state.semantic, &params)
}

#[tauri::command]
async fn import_sources(app: AppHandle, options: import::Options) -> CmdResult<()> {
    start_import(&app, options)
}

#[tauri::command]
async fn rebuild_search(app: AppHandle) -> CmdResult<()> {
    start_rebuild(&app)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct DefaultSource {
    path: String,
    collection: String,
    exists: bool,
}

#[tauri::command]
async fn default_sources() -> CmdResult<Vec<DefaultSource>> {
    Ok(DEFAULT_SOURCES
        .iter()
        .map(|(p, c)| DefaultSource { path: p.to_string(), collection: c.to_string(), exists: Path::new(p).is_dir() })
        .collect())
}

// ---------------------------------------------------------------- reading

#[tauri::command]
async fn search(state: State<'_, AppState>, params: search::SearchParams) -> CmdResult<search::SearchResult> {
    state.read(|c| search::search(c, &params).map_err(err))
}

/// Verse index (derived): build it again from the whole library (a few seconds).
#[tauri::command]
async fn build_verse_index(state: State<'_, AppState>) -> CmdResult<verse_index::BuildInfo> {
    // (read apart: what is saved in the meantime does not wait)
    let found = state.read(|c| verse_index::gather(c).map_err(err))?;
    verse_index::write(&mut state.db(), found).map_err(err)
}

/// «Diccionario»: what the verses and the glossaries say of a word.
#[tauri::command]
async fn look_up_word(state: State<'_, AppState>, word: String) -> CmdResult<dictionary::Answer> {
    state.read(|c| dictionary::look_up(c, &word).map_err(err))
}

/// how many verses the index has (0 = not built yet)
#[tauri::command]
async fn verse_index_status(state: State<'_, AppState>) -> CmdResult<verse_index::Status> {
    state.read(|c| Ok(verse_index::status(c)))
}

#[tauri::command]
async fn search_verse_index(state: State<'_, AppState>, query: String, limit: Option<usize>) -> CmdResult<Vec<verse_index::VerseHit>> {
    state.read(|c| verse_index::search(c, &query, limit.unwrap_or(40).clamp(1, 200)).map_err(err))
}

/// a reference to a work that is not whole in the books of verses («cb madhya 28.200»)
#[tauri::command]
async fn verses_typed(state: State<'_, AppState>, query: String) -> CmdResult<Option<verse_index::Typed>> {
    state.read(|c| verse_index::typed(c, &query).map_err(err))
}

/// the verses at these places of the books of verses: [text, part] of each
#[tauri::command]
async fn verse_cards(state: State<'_, AppState>, places: Vec<(i64, i64)>) -> CmdResult<Vec<verse_index::VerseHit>> {
    state.read(|c| verse_index::at(c, &places).map_err(err))
}

/// A verse by its number in the index (its own page); `work`: read as one of that work.
#[tauri::command]
async fn verse_one(state: State<'_, AppState>, id: i64, work: Option<String>) -> CmdResult<Option<verse_index::VerseHit>> {
    state.read(|c| verse_index::one_in(c, id, work.as_deref()).map_err(err))
}

/// The translation that the user writes for a verse (its lines and its reference, as they are shown); empty: it is taken away.
#[tauri::command]
async fn verse_own_set(state: State<'_, AppState>, id: Option<i64>, verse: String, reference: Option<String>, text: String, source: String) -> CmdResult<()> {
    verse_own::set(&state.db(), id, &verse, reference.as_deref(), &text, &source).map_err(err)
}

/// What a book says about a verse: from a place of the text to another ([part, letter]).
#[tauri::command]
async fn verse_comment(state: State<'_, AppState>, doc: i64, from: (i64, i64), to: (i64, i64)) -> CmdResult<String> {
    state.read(|c| verse_index::comment(c, doc, from, to).map_err(err))
}

/// The verses before and after one of the index, in its work.
#[tauri::command]
async fn verse_steps(state: State<'_, AppState>, id: i64, work: Option<String>) -> CmdResult<(Option<verse_index::VerseStep>, Option<verse_index::VerseStep>)> {
    state.read(|c| verse_index::steps_in(c, id, work.as_deref()).map_err(err))
}

/// The works whose verses are known from the texts that quote them, or from the book itself (the Caitanya-bhāgavata…).
#[tauri::command]
async fn verse_works(state: State<'_, AppState>) -> CmdResult<Vec<verse_index::VerseWork>> {
    state.read(|c| verse_index::works(c).map_err(err))
}

/// The books made of verses (the Ślokāmṛtam, the Gauḍīya-gīti-guccha), with their chapters or their songs.
#[tauri::command]
async fn verse_sets(state: State<'_, AppState>) -> CmdResult<Vec<verse_sets::VerseSet>> {
    state.read(|c| verse_sets::all(c).map_err(err))
}

/// One of their sections, with what the book says beside each verse.
#[tauri::command]
async fn verse_set_section(state: State<'_, AppState>, doc: i64, ordinal: i64) -> CmdResult<Vec<verse_sets::SetItem>> {
    state.read(|c| verse_sets::section(c, doc, ordinal).map_err(err))
}

/// «Temas»: what the sections of the books of verses that go by topics speak of.
#[tauri::command]
async fn verse_topics(state: State<'_, AppState>) -> CmdResult<Vec<verse_sets::Topics>> {
    state.read(|c| verse_sets::topics(c).map_err(err))
}

/// The texts of the library that quote the verses of some of those sections (book, section).
#[tauri::command]
async fn verses_quoted_in(state: State<'_, AppState>, sections: Vec<(i64, i64)>) -> CmdResult<Vec<verse_sets::Quoting>> {
    state.read(|c| verse_sets::quoting(c, &sections).map_err(err))
}

/// The verses of one of those works, or of a chapter of it, in order.
#[tauri::command]
async fn work_verses(state: State<'_, AppState>, work: String, chapter: Option<String>) -> CmdResult<Vec<verse_index::VerseHit>> {
    state.read(|c| verse_index::of_work(c, &work, chapter.as_deref()).map_err(err))
}

/// the verse of the day on Home (`person`: whose day it is)
#[tauri::command]
async fn verse_of_day(state: State<'_, AppState>, person: Option<i64>, day: i64) -> CmdResult<Option<verse_index::VerseOfDay>> {
    state.read(|c| verse_index::of_day(c, person, day).map_err(err))
}

#[tauri::command]
async fn list_docs(state: State<'_, AppState>) -> CmdResult<Vec<search::DocListItem>> {
    state.read(|c| search::list_docs(c).map_err(err))
}

#[derive(Serialize)]
struct DocWithToc {
    doc: search::DocInfo,
    toc: Vec<search::TocEntry>,
}

#[tauri::command]
async fn get_doc(state: State<'_, AppState>, id: i64) -> CmdResult<DocWithToc> {
    state.read(|c| Ok(DocWithToc { doc: search::get_doc(c, id).map_err(err)?, toc: search::get_toc(c, id).map_err(err)? }))
}

/// The headings of several texts: [text, part, heading].
#[tauri::command]
async fn get_headings(state: State<'_, AppState>, ids: Vec<i64>) -> CmdResult<Vec<(i64, i64, String)>> {
    state.read(|c| search::get_headings(c, &ids).map_err(err))
}

/// The chapters found for a book kept by pages (JSON; None: not looked for yet, or the text has changed since).
#[tauri::command]
async fn get_chapters(state: State<'_, AppState>, id: i64) -> CmdResult<Option<String>> {
    state.read(|c| search::get_chapters(c, id).map_err(err))
}

#[tauri::command]
async fn set_chapters(state: State<'_, AppState>, id: i64, list: String) -> CmdResult<()> {
    search::set_chapters(&state.db(), id, &list).map_err(err)
}

/// The PDF on the PC a text came from (its Calibre book, or the PDF its source names), if it is there.
#[tauri::command]
async fn doc_source_pdf(state: State<'_, AppState>, id: i64) -> CmdResult<Option<String>> {
    let (source, calibre) = state.read(|c| Ok((search::get_doc(c, id).map_err(err)?.source, library::calibre_library(c))))?;
    Ok(library::source_pdf(&calibre, &source).map(|p| p.to_string_lossy().into_owned()))
}

/// A folder of Documents\Gaudiya Vaisnavas DB, next to the copies.
fn our_folder(app: &AppHandle, name: &str) -> CmdResult<PathBuf> {
    Ok(app.path().document_dir().map_err(err)?.join("Gaudiya Vaisnavas DB").join(name))
}

/// Where the EPUBs made of the books are (in the test app, `BIO_EPUB` says another folder).
fn epubs_dir(app: &AppHandle) -> CmdResult<PathBuf> {
    match std::env::var_os("BIO_EPUB").filter(|_| test_library().is_some()) {
        Some(dir) => Ok(dir.into()),
        None => our_folder(app, "EPUB"),
    }
}

fn epub_of(app: &AppHandle, state: &AppState, id: i64) -> CmdResult<Option<library::Epub>> {
    let source = state.read(|c| Ok(search::get_doc(c, id).map_err(err)?.source))?;
    Ok(library::epub_of(&epubs_dir(app)?, &source))
}

/// The EPUB of a book, if it has one.
#[tauri::command]
async fn doc_epub(app: AppHandle, state: State<'_, AppState>, id: i64) -> CmdResult<Option<library::Epub>> {
    epub_of(&app, &state, id)
}

/// The chapters its EPUB has, for a book that is kept by pages (none if that EPUB is not the text of the app).
#[tauri::command]
async fn epub_chapters(app: AppHandle, state: State<'_, AppState>, id: i64) -> CmdResult<Vec<library::EpubChapter>> {
    let book = epub_of(&app, &state, id)?.filter(|e| e.same);
    Ok(book.map(|e| library::epub_chapters(std::path::Path::new(&e.path))).unwrap_or_default())
}

#[derive(Serialize)]
struct HasEpub {
    id: i64,
    /// (library::Epub)
    same: bool,
}

/// The texts that have an EPUB, to open it from a list.
#[tauri::command]
async fn list_epubs(app: AppHandle, state: State<'_, AppState>) -> CmdResult<Vec<HasEpub>> {
    let all = library::all_epubs(&epubs_dir(&app)?);
    let docs = state.read(|c| {
        let mut q = c.prepare("SELECT id, source FROM docs WHERE deleted IS NULL AND source <> ''").map_err(err)?;
        let rows = q.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?))).map_err(err)?;
        rows.collect::<Result<Vec<_>, _>>().map_err(err)
    })?;
    Ok(docs.into_iter().filter_map(|(id, source)| Some(HasEpub { id, same: all.get(&source)?.same })).collect())
}

/// Opens the EPUB of a book with its program.
#[tauri::command]
async fn open_epub(app: AppHandle, state: State<'_, AppState>, id: i64) -> CmdResult<()> {
    let path = epub_of(&app, &state, id)?.ok_or("Este libro no tiene EPUB")?.path;
    open_file(&app, &path)
}

/// Opens a file with its program (an EPUB, with the reader of Calibre: library::ebook_reader).
fn open_file(app: &AppHandle, path: &str) -> CmdResult<()> {
    #[cfg(windows)]
    if let Some(reader) = library::ebook_reader(Path::new(path)) {
        return std::process::Command::new(reader).arg(path.strip_prefix(r"\\?\").unwrap_or(path)).spawn().map(|_| ()).map_err(err);
    }
    app.opener().open_path(path, None::<&str>).map_err(err)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct CalibreLibrary {
    path: String,
    /// the folder is there and has Calibre's catalogue (metadata.db)
    ok: bool,
    is_default: bool,
}

/// Where the Whisper Library of Calibre is (the PDFs of the books loaded from it).
#[tauri::command]
async fn get_calibre_library(state: State<'_, AppState>) -> CmdResult<CalibreLibrary> {
    let path = state.read(|c| Ok(library::calibre_library(c)))?;
    Ok(CalibreLibrary { ok: Path::new(&path).join("metadata.db").is_file(), is_default: path == library::CALIBRE_DEFAULT, path })
}

/// Change where the Whisper Library of Calibre is (None: back to the usual place). Only a folder with Calibre's metadata.db.
#[tauri::command]
async fn set_calibre_library(state: State<'_, AppState>, path: Option<String>) -> CmdResult<()> {
    let value = match path {
        Some(p) => {
            if !Path::new(&p).join("metadata.db").is_file() {
                return Err(format!("«{p}» no es una biblioteca de Calibre (no tiene metadata.db)"));
            }
            p
        }
        None => String::new(),
    };
    db::set_meta(&state.db(), "calibre_library", &value).map_err(err)
}

/// Show a file selected in the Windows Explorer (its folder opened).
#[tauri::command]
async fn reveal_file(path: String) -> CmdResult<()> {
    if !Path::new(&path).exists() {
        return Err(format!("No existe: {path}"));
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        std::process::Command::new("explorer").raw_arg(format!("/select,\"{path}\"")).spawn().map_err(err)?;
    }
    Ok(())
}

#[tauri::command]
async fn get_sections(state: State<'_, AppState>, doc_id: i64, from: i64, to: i64) -> CmdResult<Vec<search::SectionText>> {
    state.read(|c| search::get_sections(c, doc_id, from, to).map_err(err))
}

#[tauri::command]
async fn resolve_link(state: State<'_, AppState>, target: String) -> CmdResult<search::LinkTarget> {
    state.read(|c| search::resolve_link(c, &target).map_err(err))
}

// ---------------------------------------------------------------- persons

#[tauri::command]
async fn list_persons(state: State<'_, AppState>) -> CmdResult<Vec<search::PersonListItem>> {
    state.read(|c| search::list_persons(c).map_err(err))
}

#[tauri::command]
async fn get_person(state: State<'_, AppState>, id: i64) -> CmdResult<search::Person> {
    state.read(|c| search::get_person(c, id).map_err(err))
}

#[tauri::command]
async fn search_persons(state: State<'_, AppState>, query: String) -> CmdResult<Vec<i64>> {
    state.read(|c| search::search_persons(c, &query).map_err(err))
}

#[tauri::command]
async fn new_person(state: State<'_, AppState>, fields: store::PersonFields) -> CmdResult<i64> {
    store::new_person(&mut state.db(), &fields)
}

#[tauri::command]
async fn update_person(
    state: State<'_, AppState>,
    id: i64,
    fields: store::PersonFields,
    base: Option<store::PersonFields>,
    over: Option<bool>,
) -> CmdResult<()> {
    store::edit_person(&mut state.db(), id, &fields, &store::Base::of(base, over))
}

#[tauri::command]
async fn delete_person(state: State<'_, AppState>, id: i64) -> CmdResult<()> {
    store::delete_person(&mut state.db(), id)
}

/// The records in the bin.
#[tauri::command]
async fn list_gone(state: State<'_, AppState>) -> CmdResult<Vec<store::GonePerson>> {
    state.read(store::list_gone)
}

#[tauri::command]
async fn restore_person(state: State<'_, AppState>, id: i64) -> CmdResult<()> {
    store::restore_person(&mut state.db(), id)
}

#[tauri::command]
async fn purge_persons(state: State<'_, AppState>, ids: Vec<i64>) -> CmdResult<()> {
    store::purge_persons(&mut state.db(), &ids)
}

#[tauri::command]
async fn merge_persons(state: State<'_, AppState>, into: i64, from: Vec<i64>) -> CmdResult<()> {
    store::merge_persons(&mut state.db(), into, &from)
}

#[tauri::command]
async fn list_merges(state: State<'_, AppState>, person: i64) -> CmdResult<Vec<store::MergeInfo>> {
    state.read(|c| store::list_merges(c, person))
}

#[tauri::command]
async fn undo_merge(state: State<'_, AppState>, id: i64) -> CmdResult<()> {
    store::undo_merge(&mut state.db(), id)
}

#[tauri::command]
async fn move_person(state: State<'_, AppState>, id: i64, place: Option<store::TreePlace>) -> CmdResult<()> {
    store::move_person(&mut state.db(), id, place)
}

#[tauri::command]
async fn set_person_photo(state: State<'_, AppState>, id: i64, path: String) -> CmdResult<()> {
    let photo = store::read_photo(Path::new(&path))?;
    store::set_person_photo(&state.db(), id, photo)
}

/// The cover of a text (book): a picture of the PC, for the books that show a generic one.
#[tauri::command]
async fn set_doc_cover(state: State<'_, AppState>, doc_id: i64, path: String) -> CmdResult<()> {
    store::set_doc_cover(&mut state.db(), doc_id, std::path::Path::new(&path))
}

/// A picture pasted with Ctrl+V (copied in a browser) as the record's photo (15-11-2026): the bytes go
/// through a file in the temporary folder, so that it is read like any chosen picture.
#[tauri::command]
async fn set_person_photo_bytes(state: State<'_, AppState>, id: i64, data: Vec<u8>, ext: String) -> CmdResult<()> {
    let ext: String = ext.chars().filter(|c| c.is_ascii_alphanumeric()).take(5).collect();
    let path = std::env::temp_dir().join(format!("vaisnava-kosa-pasted-{id}.{}", if ext.is_empty() { "png" } else { &ext }));
    std::fs::write(&path, &data).map_err(err)?;
    let photo = store::read_photo(&path);
    let _ = std::fs::remove_file(&path);
    store::set_person_photo(&state.db(), id, photo?)
}

/// dīkṣā / śikṣā disciple or associate of the guru above in the tree.
#[tauri::command]
async fn set_tree_kind(state: State<'_, AppState>, id: i64, kind: String) -> CmdResult<()> {
    store::set_tree_kind(&state.db(), id, &kind)
}

/// The colours given to records with a double click in the tree (JSON
/// {id: colour}, in meta: no table of its own, so the format stays).
#[tauri::command]
async fn tree_marks(state: State<'_, AppState>) -> CmdResult<String> {
    state.read(|c| Ok(db::get_meta(c, "tree_marks").map_err(err)?.unwrap_or_else(|| "{}".into())))
}

#[tauri::command]
async fn set_tree_marks(state: State<'_, AppState>, marks: String) -> CmdResult<()> {
    serde_json::from_str::<std::collections::HashMap<String, String>>(&marks).map_err(err)?;
    db::set_meta(&state.db(), "tree_marks", &marks).map_err(err)
}

/// The written lecture linked to each recording of the Audios section (Whisper, 18-11-2026): JSON
/// {file name in lower case: {doc, ord}}, in meta (no table of its own: the format stays). The section's
/// folder is the library «folder:0» (the same commands and `lib/0/…` addresses as a record's library).
#[tauri::command]
async fn audio_texts(state: State<'_, AppState>) -> CmdResult<String> {
    state.read(|c| Ok(db::get_meta(c, "audio_texts").map_err(err)?.unwrap_or_else(|| "{}".into())))
}

#[tauri::command]
async fn set_audio_texts(state: State<'_, AppState>, links: String) -> CmdResult<()> {
    serde_json::from_str::<serde_json::Value>(&links).map_err(err)?;
    db::set_meta(&state.db(), "audio_texts", &links).map_err(err)
}

/// Whisper's own lists of recordings («Kārtika», «for the car»…; 18-11-2026): JSON [{id, name, items: [file name in
/// lower case]}], in meta like `audio_texts` (the format stays).
#[tauri::command]
async fn audio_lists(state: State<'_, AppState>) -> CmdResult<String> {
    state.read(|c| Ok(db::get_meta(c, "audio_lists").map_err(err)?.unwrap_or_else(|| "[]".into())))
}

#[tauri::command]
async fn set_audio_lists(state: State<'_, AppState>, lists: String) -> CmdResult<()> {
    serde_json::from_str::<serde_json::Value>(&lists).map_err(err)?;
    db::set_meta(&state.db(), "audio_lists", &lists).map_err(err)
}

/// The drawn Paramparā Tree saved as a picture (SVG) where the user chose.
#[tauri::command]
async fn save_tree_svg(path: String, svg: String) -> CmdResult<()> {
    if !path.to_lowercase().ends_with(".svg") {
        return Err("El dibujo se guarda como .svg".into());
    }
    std::fs::write(&path, svg).map_err(err)
}

/// The group records are drawn in, in the tree (format 9).
#[tauri::command]
async fn set_tree_group(state: State<'_, AppState>, ids: Vec<i64>, group: String) -> CmdResult<usize> {
    store::set_tree_group(&state.db(), &ids, &group)
}

/// A word on a line of the tree and whether it is disputed (format 9).
#[tauri::command]
async fn set_line_info(state: State<'_, AppState>, id: i64, guru: Option<i64>, note: String, disputed: bool) -> CmdResult<usize> {
    store::set_line_info(&state.db(), id, guru, &note, disputed)
}

/// The relatives of a record drawn in the tree: (relative, «son»…) (format 9).
#[tauri::command]
async fn set_family(state: State<'_, AppState>, id: i64, relatives: Vec<(i64, String)>) -> CmdResult<()> {
    store::set_family(&mut state.db(), id, &relatives)
}

/// The other gurus of a record besides its place in the tree (its śikṣā gurus).
#[tauri::command]
async fn set_links(state: State<'_, AppState>, id: i64, links: Vec<(i64, String)>) -> CmdResult<()> {
    store::set_links(&mut state.db(), id, &links)
}

/// Writes guru and disciple in both records (see store::relate).
#[tauri::command]
async fn relate(state: State<'_, AppState>, disciple: i64, guru: i64, kind: String, old_guru: Option<i64>) -> CmdResult<usize> {
    store::relate(&mut state.db(), disciple, guru, &kind, old_guru)
}

/// Takes guru and disciple out of both records (see store::unrelate).
#[tauri::command]
async fn unrelate(state: State<'_, AppState>, disciple: i64, guru: i64) -> CmdResult<usize> {
    store::unrelate(&mut state.db(), disciple, guru)
}

/// A piece of a text made a text of another record (see store::move_text).
#[tauri::command]
async fn move_text(state: State<'_, AppState>, doc_id: i64, fragment: String, to_person: i64, title: String) -> CmdResult<i64> {
    store::move_text(&mut state.db(), doc_id, &fragment, to_person, &title)
}

/// «Crear ficha con este texto»: the piece leaves its text (which keeps its earlier version).
#[tauri::command]
async fn cut_text(state: State<'_, AppState>, doc_id: i64, fragment: String) -> CmdResult<String> {
    store::cut_text(&mut state.db(), doc_id, &fragment)
}

/// What does not fit in the records: gurus, disciples, dates (see check::check).
#[tauri::command]
async fn check_data(state: State<'_, AppState>) -> CmdResult<Vec<check::Issue>> {
    state.read(|c| check::check(c).map_err(err))
}

/// Writes the Guru Paramparā in the records (see store::sync_tree).
#[tauri::command]
async fn sync_tree(state: State<'_, AppState>, write: bool) -> CmdResult<Vec<store::SyncChange>> {
    store::sync_tree(&mut state.db(), write)
}

#[tauri::command]
async fn complete_back(state: State<'_, AppState>, id: i64, other: i64) -> CmdResult<Vec<store::SyncChange>> {
    store::complete_back(&mut state.db(), id, other)
}

#[tauri::command]
async fn remove_person_photo(state: State<'_, AppState>, id: i64) -> CmdResult<()> {
    store::remove_person_photo(&state.db(), id)
}

// ---------------------------------------------------------------- editing

#[tauri::command]
async fn create_doc(state: State<'_, AppState>, person_id: Option<i64>, title: String, collection: String) -> CmdResult<i64> {
    store::create_doc(&mut state.db(), person_id, &title, &collection)
}

/// One chapter of a book written with `put_book`.
#[derive(serde::Deserialize)]
struct BookSection {
    heading: Option<String>,
    text: String,
}

/// A whole book at once, one section per chapter, with its cover (Whisper, 17-11-2026: the Anthology).
#[tauri::command]
#[allow(clippy::too_many_arguments)]
async fn put_book(
    state: State<'_, AppState>,
    collection: String,
    dir: String,
    title: String,
    date: Option<String>,
    source: String,
    sections: Vec<BookSection>,
    cover: Option<String>,
) -> CmdResult<i64> {
    let sections = sections.into_iter().map(|s| text::Section { heading: s.heading, text: s.text }).collect();
    store::put_book(&mut state.db(), &collection, &dir, &title, date.as_deref(), &source, sections, cover.as_deref())
}

#[tauri::command]
async fn save_section(state: State<'_, AppState>, doc_id: i64, ordinal: i64, text: String) -> CmdResult<()> {
    store::save_section(&mut state.db(), doc_id, ordinal, &text)
}

/// A text as edited in the window: a part of it and its title, date… together, if it is still as it was.
#[tauri::command]
#[allow(clippy::too_many_arguments)]
async fn save_text(
    state: State<'_, AppState>,
    doc_id: i64,
    ordinal: Option<i64>,
    text: Option<String>,
    base: Option<String>,
    over: Option<bool>,
    meta: Option<store::DocMeta>,
) -> CmdResult<()> {
    let section = ordinal.zip(text.as_deref());
    store::save_text(&mut state.db(), doc_id, section, &store::Base::of(base, over), meta.as_ref())
}

/// One section's text exactly as given, without cutting it again at its headings (used by the verse scripts).
#[tauri::command]
async fn set_section_text(state: State<'_, AppState>, doc_id: i64, ordinal: i64, text: String) -> CmdResult<()> {
    store::set_section_text(&mut state.db(), doc_id, ordinal, &text)
}

#[tauri::command]
async fn update_doc(state: State<'_, AppState>, doc_id: i64, meta: store::DocMeta) -> CmdResult<()> {
    store::update_doc(&mut state.db(), doc_id, &meta)
}

#[tauri::command]
async fn set_doc_tag(state: State<'_, AppState>, doc_id: i64, tag: String, on: bool) -> CmdResult<()> {
    store::set_doc_tag(&state.db(), doc_id, &tag, on)
}

#[tauri::command]
async fn place_book(state: State<'_, AppState>, doc_id: i64, dir: String, songs: Option<bool>) -> CmdResult<()> {
    store::place_book(&mut state.db(), doc_id, &dir, songs)
}

#[tauri::command]
async fn rename_folder(state: State<'_, AppState>, dir: String, name: String) -> CmdResult<()> {
    store::rename_folder(&mut state.db(), &dir, &name)
}

#[tauri::command]
async fn trash_folder(state: State<'_, AppState>, dir: String) -> CmdResult<usize> {
    store::trash_folder(&mut state.db(), &dir)
}

#[tauri::command]
async fn trash_doc(state: State<'_, AppState>, doc_id: i64) -> CmdResult<()> {
    store::trash_doc(&mut state.db(), doc_id)
}

#[tauri::command]
async fn restore_doc(state: State<'_, AppState>, doc_id: i64) -> CmdResult<()> {
    store::restore_doc(&mut state.db(), doc_id)
}

#[tauri::command]
async fn list_trash(state: State<'_, AppState>) -> CmdResult<Vec<store::Trashed>> {
    state.read(store::list_trash)
}

#[tauri::command]
async fn purge_docs(state: State<'_, AppState>, ids: Vec<i64>) -> CmdResult<()> {
    store::purge_docs(&mut state.db(), &ids)
}

// ---------------------------------------------------------------- what the user arranges by hand

#[tauri::command]
async fn get_prefs(state: State<'_, AppState>) -> CmdResult<std::collections::HashMap<String, String>> {
    state.read(|c| db::prefs(c).map_err(err))
}

#[tauri::command]
async fn set_pref(state: State<'_, AppState>, name: String, value: Option<String>) -> CmdResult<()> {
    if state.startup_error.is_some() {
        return Err("La base de datos no está disponible".into());
    }
    db::set_pref(&state.db(), &name, value.as_deref()).map_err(err)
}

// ---------------------------------------------------------------- bookmarks

#[tauri::command]
async fn list_bookmarks(state: State<'_, AppState>) -> CmdResult<Vec<search::Bookmark>> {
    state.read(|c| search::list_bookmarks(c).map_err(err))
}

#[tauri::command]
async fn add_bookmark(state: State<'_, AppState>, doc_id: i64, ordinal: i64, note: String, line: Option<search::Underline>) -> CmdResult<i64> {
    search::add_bookmark(&state.db(), doc_id, ordinal, &note, &line.unwrap_or_default()).map_err(err)
}

#[tauri::command]
async fn update_bookmark(state: State<'_, AppState>, id: i64, note: String, colour: Option<String>) -> CmdResult<()> {
    let conn = state.db();
    conn.execute("UPDATE bookmarks SET note = ?1, colour = COALESCE(?3, colour) WHERE id = ?2", rusqlite::params![note, id, colour])
        .map(|_| ())
        .map_err(err)
}

#[tauri::command]
async fn delete_bookmark(state: State<'_, AppState>, id: i64) -> CmdResult<()> {
    let conn = state.db();
    conn.execute("DELETE FROM bookmarks WHERE id = ?1", [id]).map(|_| ()).map_err(err)
}

// ---------------------------------------------------------------- files out

/// Writes the stored original (PDF / Word) to `path`.
#[tauri::command]
async fn save_original(state: State<'_, AppState>, doc_id: i64, path: String) -> CmdResult<()> {
    let file = state.read(|c| search::get_file(c, doc_id, "original").map_err(err))?;
    let (_, _, data) = file.ok_or("Este documento no tiene archivo original guardado")?;
    std::fs::write(&path, data).map_err(err)
}

/// Opens the stored original with its usual program (from a temporary copy).
#[tauri::command]
async fn open_original(app: AppHandle, state: State<'_, AppState>, doc_id: i64) -> CmdResult<()> {
    let file = state.read(|c| search::get_file(c, doc_id, "original").map_err(err))?;
    let (_, name, data) = file.ok_or("Este documento no tiene archivo original guardado")?;
    let dir = std::env::temp_dir().join("Gaudiya Vaisnavas DB");
    std::fs::create_dir_all(&dir).map_err(err)?;
    let target = dir.join(format!("{doc_id}-{name}"));
    std::fs::write(&target, data).map_err(err)?;
    app.opener().open_path(target.to_string_lossy().to_string(), None::<&str>).map_err(err)
}

/// Saves a document's text as a Markdown file.
#[tauri::command]
async fn export_doc(state: State<'_, AppState>, doc_id: i64, path: String) -> CmdResult<()> {
    let (title, body) = state.read(|c| Ok((search::get_doc(c, doc_id).map_err(err)?.title, search::full_text(c, doc_id).map_err(err)?)))?;
    std::fs::write(&path, format!("# {title}\n\n{body}\n")).map_err(err)
}

/// A complete copy of the database (everything is inside it). Made on its
/// own connection so the program keeps answering meanwhile.
#[tauri::command]
async fn backup(app: AppHandle, state: State<'_, AppState>, path: String) -> CmdResult<()> {
    backup::copy_to(&db::open(&state.db_path).map_err(err)?, Path::new(&path))?;
    // (saved among the others: it counts as one of the three)
    if Path::new(&path).parent() == Some(backup::copies_dir(&state.db_path).as_path()) {
        tidy_copies(&app, None);
    }
    Ok(())
}

// ---------------------------------------------------------------- backup copies

#[tauri::command]
async fn backup_settings(state: State<'_, AppState>) -> CmdResult<backup::Settings> {
    state.read(|c| Ok(backup::settings(c)))
}

#[tauri::command]
async fn set_backup_settings(state: State<'_, AppState>, days: u32, keep: u32) -> CmdResult<()> {
    backup::set_settings(&state.db(), days, keep)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Copies {
    dir: String,
    copies: Vec<backup::Copy>,
}

#[tauri::command]
async fn list_copies(state: State<'_, AppState>) -> CmdResult<Copies> {
    Ok(Copies {
        dir: backup::copies_dir(&state.db_path).to_string_lossy().to_string(),
        copies: backup::list_copies(&state.db_path),
    })
}

/// A copy now, into the copies folder.
#[tauri::command]
async fn backup_now(app: AppHandle, state: State<'_, AppState>) -> CmdResult<String> {
    let target = backup::make(&db::open(&state.db_path).map_err(err)?, &state.db_path, "")?;
    tidy_copies(&app, None);
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
async fn delete_copy(state: State<'_, AppState>, path: String) -> CmdResult<()> {
    backup::delete_copy(&state.db_path, &path)
}

/// The database could not be opened at the start: the copy at `path` takes its place (the damaged file is put aside).
/// The program starts again afterwards. Returns where the damaged one is.
#[tauri::command]
async fn rescue_with_copy(state: State<'_, AppState>, path: String) -> CmdResult<String> {
    match &state.startup_error {
        None => return Err("La base de datos está abierta: usa Ajustes › Copias de seguridad".into()),
        Some(p) if p.kind == "newer" => return Err(p.message.clone()),
        _ => {}
    }
    let src = PathBuf::from(&path);
    if src == state.db_path {
        return Err("Ese archivo es la base de datos en uso".into());
    }
    backup::check_copy(&src)?;
    state.readers.alone(|| backup::rescue(&state.db_path, &src)).map(|p| p.to_string_lossy().to_string())
}

/// Replaces everything with the copy at `path` (what there was is kept as a
/// copy first). The page reloads afterwards.
#[tauri::command]
async fn restore_copy(app: AppHandle, state: State<'_, AppState>, path: String) -> CmdResult<String> {
    let src = PathBuf::from(&path);
    if src == state.db_path {
        return Err("Ese archivo es la base de datos en uso".into());
    }
    backup::check_copy(&src)?;
    if state.backing_up.load(Ordering::SeqCst) {
        return Err("Se está haciendo una copia automática; prueba dentro de un momento.".into());
    }
    if state.busy.swap(true, Ordering::SeqCst) {
        return Err("Hay una importación en marcha; espera a que termine.".into());
    }
    let result = (|| {
        // the search by meaning and the AI have the file open while they work: they stop first
        // (they go on from where they were the next time)
        state.semantic.stop.store(true, Ordering::SeqCst);
        state.ai.stop.store(true, Ordering::SeqCst);
        let working = || state.semantic.busy.load(Ordering::SeqCst) || state.ai.busy.load(Ordering::SeqCst);
        for _ in 0..300 {
            if !working() {
                break;
            }
            std::thread::sleep(std::time::Duration::from_millis(100));
        }
        if working() {
            return Err("La búsqueda por significado o la IA siguen leyendo la base de datos; prueba dentro de un momento.".to_string());
        }
        // nobody else reading while the files are changed
        state.readers.alone(|| {
            let mut guard = state.db();
            let old = std::mem::replace(&mut *guard, Connection::open_in_memory().map_err(err)?);
            let (conn, r) = backup::restore(old, &state.db_path, &src);
            *guard = conn;
            let safety = r?;
            let stale = db::init(&guard)?;
            Ok((safety, stale))
        })
    })();
    state.busy.store(false, Ordering::SeqCst);
    let (safety, stale) = result?;
    tidy_copies(&app, Some(src));
    if stale {
        start_rebuild(&app)?;
    }
    Ok(safety.to_string_lossy().to_string())
}

// ---------------------------------------------------------------- calendar, labels, pictures

/// The next `count` days from y-m-d (the page's local date), with their lunar
/// day and the appearances / disappearances on each.
#[tauri::command]
async fn upcoming(state: State<'_, AppState>, y: i32, m: u32, d: u32, count: i64) -> CmdResult<Vec<calendar::CalDay>> {
    state.read(|c| calendar::upcoming(c, y, m, d, count.clamp(1, 400)).map_err(err))
}

#[tauri::command]
async fn timeline(state: State<'_, AppState>) -> CmdResult<Vec<calendar::LifeSpan>> {
    state.read(|c| calendar::timeline(c).map_err(err))
}

#[tauri::command]
async fn overview(state: State<'_, AppState>) -> CmdResult<Vec<overview::OverviewPerson>> {
    state.read(|c| overview::overview(c).map_err(err))
}

/// The dated entries of the chronologies of the library (Digdarśanī).
#[tauri::command]
async fn chronicle(state: State<'_, AppState>) -> CmdResult<Vec<chronicle::Entry>> {
    state.read(chronicle::timeline)
}

/// Everything out as Markdown files into `dir` (in the background).
#[tauri::command]
async fn export_markdown(app: AppHandle, dir: String) -> CmdResult<()> {
    background(&app, move |conn, app| {
        let (persons, docs) = export::export_all(conn, Path::new(&dir), |done, total| {
            let _ = app.emit("import-progress", import::Progress { phase: "export", done, total });
        })?;
        let _ = app.emit("export-done", (persons, docs, dir.clone()));
        Ok(())
    })
}

/// One record with all its texts as a single Markdown file.
#[tauri::command]
async fn export_person(state: State<'_, AppState>, id: i64, path: String) -> CmdResult<()> {
    state.read(|c| export::export_person(c, id, Path::new(&path)))
}

/// Replaces the imported calendar with an .ics file (the user's Vaiṣṇava calendar).
#[tauri::command]
async fn import_calendar(state: State<'_, AppState>, path: String) -> CmdResult<usize> {
    let bytes = std::fs::read(&path).map_err(err)?;
    calendar::import_ics(&mut state.db(), &text::decode(&bytes))
}

#[tauri::command]
async fn calendar_info(state: State<'_, AppState>) -> CmdResult<calendar::CalendarInfo> {
    state.read(|c| calendar::calendar_info(c).map_err(err))
}

#[tauri::command]
async fn clear_calendar(state: State<'_, AppState>) -> CmdResult<()> {
    state.db().execute("DELETE FROM calendar_events", []).map(|_| ()).map_err(err)
}

/// The lunar day a field's text is read as (for the record form).
#[tauri::command]
async fn lunar_label(text: String) -> CmdResult<Option<String>> {
    Ok(calendar::parse_day(&text).map(calendar::label))
}

#[tauri::command]
async fn list_tags(state: State<'_, AppState>) -> CmdResult<Vec<(String, i64)>> {
    state.read(store::list_tags)
}

#[tauri::command]
async fn add_person_images(state: State<'_, AppState>, id: i64, paths: Vec<String>) -> CmdResult<usize> {
    store::add_person_images(&mut state.db(), id, &paths)
}

#[tauri::command]
async fn remove_person_image(state: State<'_, AppState>, image_id: i64) -> CmdResult<()> {
    store::remove_person_image(&state.db(), image_id)
}

#[tauri::command]
async fn rename_person_image(state: State<'_, AppState>, image_id: i64, name: String) -> CmdResult<()> {
    store::rename_person_image(&state.db(), image_id, &name)
}

#[tauri::command]
async fn image_as_photo(state: State<'_, AppState>, image_id: i64) -> CmdResult<()> {
    store::image_as_photo(&mut state.db(), image_id)
}

// ---------------------------------------------------------------- tidying up

#[tauri::command]
async fn review_docs(state: State<'_, AppState>) -> CmdResult<store::Review> {
    state.read(store::review)
}

#[tauri::command]
async fn mark_distinct(state: State<'_, AppState>, ids: Vec<i64>) -> CmdResult<()> {
    store::mark_distinct(&mut state.db(), &ids)
}

#[tauri::command]
async fn unmark_distinct(state: State<'_, AppState>, a: i64, b: i64) -> CmdResult<()> {
    store::unmark_distinct(&state.db(), a, b)
}

#[tauri::command]
async fn set_tag(state: State<'_, AppState>, ids: Vec<i64>, tag: String, on: bool) -> CmdResult<()> {
    store::set_tag(&mut state.db(), &ids, &tag, on)
}

#[tauri::command]
async fn list_distinct(state: State<'_, AppState>) -> CmdResult<Vec<(i64, i64)>> {
    state.read(store::list_distinct)
}

// ---------------------------------------------------------------- holy places

#[tauri::command]
async fn list_places(state: State<'_, AppState>) -> CmdResult<Vec<places::Place>> {
    state.read(places::list)
}

/// «Galería»: every picture of the records and of the holy places, with its size.
#[tauri::command]
async fn list_pictures(state: State<'_, AppState>) -> CmdResult<Vec<pictures::Picture>> {
    state.read(|c| pictures::list(c).map_err(err))
}

#[tauri::command]
async fn save_place(
    state: State<'_, AppState>,
    id: Option<i64>,
    fields: places::PlaceFields,
    base: Option<places::PlaceFields>,
    over: Option<bool>,
) -> CmdResult<i64> {
    places::edit(&mut state.db(), id, &fields, &store::Base::of(base, over))
}

#[tauri::command]
async fn delete_place(state: State<'_, AppState>, id: i64) -> CmdResult<()> {
    places::delete(&mut state.db(), id)
}

#[tauri::command]
async fn set_place_photo(state: State<'_, AppState>, id: i64, path: String) -> CmdResult<()> {
    let photo = store::read_photo(Path::new(&path))?;
    places::set_photo(&state.db(), id, photo)
}

#[tauri::command]
async fn remove_place_photo(state: State<'_, AppState>, id: i64) -> CmdResult<()> {
    places::remove_photo(&state.db(), id)
}

#[tauri::command]
async fn add_place_images(state: State<'_, AppState>, id: i64, paths: Vec<String>) -> CmdResult<usize> {
    places::add_images(&mut state.db(), id, &paths)
}

#[tauri::command]
async fn remove_place_image(state: State<'_, AppState>, image_id: i64) -> CmdResult<()> {
    places::remove_image(&state.db(), image_id)
}

#[tauri::command]
async fn place_image_as_photo(state: State<'_, AppState>, image_id: i64) -> CmdResult<()> {
    places::image_as_photo(&mut state.db(), image_id)
}

#[tauri::command]
async fn rename_place_image(state: State<'_, AppState>, image_id: i64, name: String) -> CmdResult<()> {
    places::rename_image(&state.db(), image_id, &name)
}

// ---------------------------------------------------------------- a record's own library (folder on the PC)

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct LibraryView {
    folder: Option<String>,
    entries: Vec<library::Entry>,
    /// files of it already in the search index
    indexed: usize,
    /// the folder is linked but cannot be read (moved, a disk not connected)
    missing: bool,
}

#[tauri::command]
async fn get_library(state: State<'_, AppState>, id: i64) -> CmdResult<LibraryView> {
    let folder = state.read(|c| library::folder_of(c, id))?;
    let Some(f) = folder else { return Ok(LibraryView { folder: None, entries: vec![], indexed: 0, missing: false }) };
    match library::scan(&f) {
        Ok(entries) => Ok(LibraryView { indexed: library::indexed(&state.db_path, &f), folder: Some(f), entries, missing: false }),
        Err(_) => Ok(LibraryView { folder: Some(f), entries: vec![], indexed: 0, missing: true }),
    }
}

#[tauri::command]
async fn set_library_folder(state: State<'_, AppState>, id: i64, folder: Option<String>) -> CmdResult<()> {
    library::set_folder(&state.db(), id, folder.as_deref())
}

/// Recordings of the PC put in the folder of a library, in that of who sings: their paths inside it.
#[tauri::command]
async fn library_add_audio(state: State<'_, AppState>, id: i64, files: Vec<String>, singer: String) -> CmdResult<Vec<String>> {
    let f = state.read(|c| library::folder_of(c, id))?.ok_or("Sin carpeta")?;
    tauri::async_runtime::spawn_blocking(move || files.iter().map(|x| library::add_audio(&f, x, &singer)).collect()).await.map_err(err)?
}

/// The letters of Windows the app is written with, for the names without marks («Krsna»: src/marks.ts). Only these files:
/// the first that is there.
#[tauri::command]
async fn system_font(kind: String) -> CmdResult<tauri::ipc::Response> {
    let files: &[&str] = match kind.as_str() {
        "ui" => &["SegUIVar.ttf", "segoeui.ttf"],
        "mono" => &["CascadiaCode.ttf", "CascadiaMono.ttf", "consola.ttf"],
        _ => return Err(format!("system_font: {kind}")),
    };
    let dir = PathBuf::from(std::env::var_os("SystemRoot").unwrap_or_else(|| r"C:\Windows".into())).join("Fonts");
    let read = move || files.iter().find_map(|f| std::fs::read(dir.join(f)).ok());
    let bytes = tauri::async_runtime::spawn_blocking(read).await.map_err(err)?.ok_or("sin letra")?;
    Ok(tauri::ipc::Response::new(bytes))
}

/// The records that have a library (for the button on their ficha).
#[tauri::command]
async fn library_ids(state: State<'_, AppState>) -> CmdResult<Vec<i64>> {
    Ok(state.read(library::all_folders)?.into_iter().map(|(id, _)| id).collect())
}

/// `later`: books that are not read now (their text is in the app: «Advanced search»).
#[tauri::command]
async fn library_index(state: State<'_, AppState>, id: i64, later: Option<std::collections::HashSet<String>>) -> CmdResult<library::IndexState> {
    let f = state.read(|c| library::folder_of(c, id))?.ok_or("Sin carpeta")?;
    let db = state.db_path.clone();
    tauri::async_runtime::spawn_blocking(move || library::update_index(&db, &f, &later.unwrap_or_default())).await.map_err(err)?
}

/// What has the words, in everything there is: «Advanced search».
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Everywhere {
    docs: Vec<search::FoundDoc>,
    files: Vec<library::Found>,
    persons: Vec<i64>,
    /// the words, to mark them
    terms: Vec<text::Term>,
    /// the words as one phrase, for the extracts: they are taken from where they are together
    phrase: Vec<text::Term>,
    /// words a letter away that were looked for too
    also: Vec<String>,
}

/// With less than this, words that differ in a letter are looked for too (as search::search does).
const FEW_FOUND: usize = 4;

/// Every text, record and file of a library with the words. `files_only`: only the files of the libraries (the search box on top).
#[tauri::command]
async fn find_everywhere(state: State<'_, AppState>, query: String, prefix: bool, files_only: bool) -> CmdResult<Everywhere> {
    let folders = state.read(library::all_folders)?;
    let look = |read: search::Parsed, also: Vec<String>| -> CmdResult<Everywhere> {
        let mut out = Everywhere { docs: vec![], files: vec![], persons: vec![], terms: read.terms, phrase: vec![], also };
        let Some(fts) = read.fts else { return Ok(out) };
        if !files_only {
            (out.docs, out.persons) = state.read(|c| Ok((search::find_docs(c, &fts).map_err(err)?, search::find_persons(c, &fts).map_err(err)?)))?;
        }
        out.files = library::find(&state.db_path, &folders, &fts)?;
        if let Some((fts, terms)) = read.phrase {
            if !files_only {
                let so = state.read(|c| search::find_docs(c, &fts).map_err(err))?;
                search::together_first(&mut out.docs, so);
            }
            library::together_first(&mut out.files, library::find(&state.db_path, &folders, &fts)?);
            out.phrase = terms;
        }
        Ok(out)
    };
    let found = look(search::parse_query(&query, prefix), vec![])?;
    if found.terms.is_empty() || found.docs.len() + found.files.len() >= FEW_FOUND || files_only {
        return Ok(found);
    }
    match state.read(|c| search::wider(c, &query, prefix).map_err(err))? {
        Some((read, also)) => look(read, also),
        None => Ok(found),
    }
}

/// The extracts of what is on screen: of texts (text, part) and of files of the libraries (library, file, where).
#[tauri::command]
async fn find_extracts(state: State<'_, AppState>, terms: Vec<text::Term>, docs: Vec<(i64, i64)>, files: Vec<(i64, String, i64)>) -> CmdResult<(Vec<String>, Vec<String>)> {
    let folders = state.read(library::all_folders)?;
    let files: Vec<(String, String, i64)> = files
        .into_iter()
        .map(|(lib, rel, at)| (folders.iter().find(|(id, _)| *id == lib).map(|(_, f)| f.clone()).unwrap_or_default(), rel, at))
        .collect();
    Ok((state.read(|c| search::extracts(c, &docs, &terms).map_err(err))?, library::extracts(&state.db_path, &files, &terms)?))
}

/// How each text begins, and a piece of its middle: [text, beginning, piece].
#[tauri::command]
async fn doc_samples(state: State<'_, AppState>) -> CmdResult<Vec<(i64, String, String)>> {
    state.read(|c| search::doc_samples(c).map_err(err))
}

/// How long each recording of a library lasts, in seconds (Audios, 18-11-2026; kept in «biodata-duraciones.json»).
#[tauri::command]
async fn audio_durations(state: State<'_, AppState>, id: i64) -> CmdResult<std::collections::HashMap<String, f64>> {
    let f = state.read(|c| library::folder_of(c, id))?.ok_or("Sin carpeta")?;
    let db = state.db_path.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let rels: Vec<String> = library::scan(&f)?
            .into_iter()
            .filter(|x| {
                let n = x.name.to_lowercase();
                [".mp3", ".wav", ".wma", ".wmv", ".asf", ".mp4", ".m4a"].iter().any(|e| n.ends_with(e))
            })
            .map(|x| x.rel)
            .collect();
        Ok(duration::durations(&db, id, &f, &rels))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn library_search(state: State<'_, AppState>, id: i64, query: String) -> CmdResult<Vec<library::Hit>> {
    let f = state.read(|c| library::folder_of(c, id))?.ok_or("Sin carpeta")?;
    library::search(&state.db_path, &f, &query, 200)
}

/// The pictures a Markdown note of the library embeds, found in its folder or «_resources» (names → paths; null: none).
#[tauri::command]
async fn library_attachments(state: State<'_, AppState>, id: i64, rel: String, names: Vec<String>) -> CmdResult<Vec<Option<String>>> {
    let f = state.read(|c| library::folder_of(c, id))?.ok_or("Sin carpeta")?;
    tauri::async_runtime::spawn_blocking(move || names.iter().map(|n| library::attachment(&f, &rel, n)).collect())
        .await
        .map_err(err)
}

/// Opens a file of the library with its own program, or shows the folder (rel empty).
#[tauri::command]
async fn library_open(app: AppHandle, state: State<'_, AppState>, id: i64, rel: String) -> CmdResult<()> {
    let f = state.read(|c| library::folder_of(c, id))?.ok_or("Sin carpeta")?;
    let p = if rel.is_empty() { PathBuf::from(&f) } else { library::resolve(&f, &rel).ok_or("No se encuentra el archivo")? };
    open_file(&app, &p.to_string_lossy())
}

// ---------------------------------------------------------------- earlier versions

#[tauri::command]
async fn list_versions(state: State<'_, AppState>, kind: String, target: i64) -> CmdResult<Vec<store::Version>> {
    state.read(|c| store::list_versions(c, &kind, target))
}

#[tauri::command]
async fn restore_version(state: State<'_, AppState>, id: i64) -> CmdResult<()> {
    store::restore_version(&mut state.db(), id)
}

#[tauri::command]
async fn open_external(app: AppHandle, target: String) -> CmdResult<()> {
    if ["http://", "https://", "mailto:"].iter().any(|p| target.starts_with(p)) {
        app.opener().open_url(target, None::<&str>).map_err(err)
    } else {
        open_file(&app, &target)
    }
}

// ---------------------------------------------------------------- a web page inside the window (web.rs)

#[tauri::command]
async fn web_open(app: AppHandle, url: String, x: f64, y: f64, w: f64, h: f64) -> CmdResult<()> {
    web::open(&app, &url, x, y, w, h)
}

#[tauri::command]
async fn web_bounds(app: AppHandle, x: f64, y: f64, w: f64, h: f64) -> CmdResult<()> {
    web::bounds(&app, x, y, w, h)
}

#[tauri::command]
async fn web_hide(app: AppHandle) -> CmdResult<()> {
    web::hide(&app)
}

#[tauri::command]
async fn web_show(app: AppHandle) -> CmdResult<()> {
    web::show(&app)
}

#[tauri::command]
async fn web_go(app: AppHandle, dir: String) -> CmdResult<()> {
    web::go(&app, &dir)
}

#[tauri::command]
async fn web_current(app: AppHandle) -> CmdResult<Option<String>> {
    Ok(web::current(&app))
}

#[tauri::command]
async fn path_kinds(paths: Vec<String>) -> CmdResult<Vec<&'static str>> {
    Ok(paths
        .iter()
        .map(|p| {
            let p = Path::new(p);
            if p.is_dir() {
                "dir"
            } else if extract::is_importable(p) {
                "text"
            } else {
                "other"
            }
        })
        .collect())
}

/// Convert a PDF file to text, optionally applying Balaram→IAST encoding.
/// Returns the text (pages separated by \f), page count, and whether Balaram was detected.
#[derive(serde::Serialize)]
struct PdfConvertResult {
    text: String,
    pages: usize,
    is_balaram: bool,
}

/// pdftotext's output for a PDF; None if the program is not on this PC or reads nothing.
fn run_pdftotext(path: &str, utf8: bool) -> Option<Vec<u8>> {
    let exe = [
        r"C:\Program Files\Git\ucrt64\bin\pdftotext.exe",
        r"C:\msys64\ucrt64\bin\pdftotext.exe",
        r"C:\Program Files\Xpdf\pdftotext.exe",
        r"C:\Program Files (x86)\Xpdf\pdftotext.exe",
    ]
    .iter()
    .find(|p| Path::new(p).exists())
    .map(|p| p.to_string())
    .unwrap_or_else(|| "pdftotext".to_string());
    let mut cmd = std::process::Command::new(exe);
    if utf8 {
        cmd.args(["-enc", "UTF-8"]);
    }
    cmd.args([path, "-"]);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // no console window
    }
    let out = cmd.output().ok()?;
    (!out.stdout.is_empty()).then_some(out.stdout)
}

/// the final touches of a converted PDF: Windows line ends and soft hyphens (U+00AD, invisible marks some PDFs put inside
/// words) out, and Balaram → IAST when it is Balaram (or when the user forces it). Returns the text and whether it is Balaram.
fn finish_text(text: &str, apply_balaram: bool, force: bool) -> (String, bool) {
    let text = text.replace("\r\n", "\n").replace('\u{ad}', "");
    let is_balaram = extract::is_balaram(&text);
    let text = if apply_balaram && (is_balaram || force) { extract::balaram_to_iast(&text) } else { text };
    (text, is_balaram)
}

fn pdf_to_text(path: &str, apply_balaram: bool, force: bool) -> CmdResult<PdfConvertResult> {
    let mut text: Option<String> = None;
    if let Some(bytes) = run_pdftotext(path, false) {
        // a Balaram font comes out as raw Latin-1 bytes, any other PDF as UTF-8
        let (t, was_utf8) = match String::from_utf8(bytes) {
            Ok(s) => (s, true),
            Err(e) => (e.into_bytes().iter().map(|&b| b as char).collect::<String>(), false),
        };
        text = Some(if !extract::is_balaram(&t) && !was_utf8 {
            run_pdftotext(path, true).map(|b| String::from_utf8_lossy(&b).into_owned()).unwrap_or(t)
        } else {
            t
        });
    }
    // without pdftotext on this PC: the reader the library uses to import PDFs
    let text = match text {
        Some(t) => t,
        None => {
            let bytes = std::fs::read(path).map_err(|e| format!("{path}: {e}"))?;
            let pages = extract::pdf_pages(&bytes);
            if pages.iter().all(|p| p.trim().is_empty()) {
                return Err("No se pudo leer texto de este PDF (¿está escaneado?)".into());
            }
            pages.join("\x0c")
        }
    };
    let (text, is_balaram) = finish_text(&text, apply_balaram, force);
    // pdftotext ends every page with \f: the last one does not start another page
    let pages = text.trim_end_matches(['\x0c', '\n']).matches('\x0c').count() + 1;
    Ok(PdfConvertResult { text, pages, is_balaram })
}

#[tauri::command]
async fn convert_pdf(path: String, apply_balaram: bool, force: Option<bool>) -> CmdResult<PdfConvertResult> {
    tauri::async_runtime::spawn_blocking(move || pdf_to_text(&path, apply_balaram, force.unwrap_or(false)))
        .await
        .map_err(|e| e.to_string())?
}

/// Is the good converter on this PC? (convert.rs)
#[tauri::command]
async fn convert_ready(app: AppHandle) -> CmdResult<bool> {
    Ok(convert::ready(&our_folder(&app, "Taller de libros")?))
}

/// Reads a PDF with the workshop: `convert-book` says how it goes. Stopped by the user, the error is empty.
#[tauri::command]
async fn convert_book(app: AppHandle, path: String) -> CmdResult<convert::Converted> {
    let home = our_folder(&app, "Taller de libros")?;
    tauri::async_runtime::spawn_blocking(move || convert::read(&home, &path, |v| drop(app.emit("convert-book", v)))).await.map_err(err)?
}

#[tauri::command]
async fn convert_stop() {
    convert::stop();
}

#[derive(Serialize)]
struct Added {
    id: i64,
    epub: Option<String>,
    /// the book is in, but its EPUB could not be made
    failed: Option<String>,
}

/// Puts in the library a book that was read, and makes its EPUB. The same PDF again changes that book.
#[tauri::command]
async fn convert_add(app: AppHandle, state: State<'_, AppState>, key: String, title: String, author: String) -> CmdResult<Added> {
    let home = our_folder(&app, "Taller de libros")?;
    let b = convert::book(&home, &key)?;
    let (title, author) = (title.trim().to_string(), author.trim().replace(['/', '\\'], "-"));
    let dir = if author.is_empty() { "Libros".to_string() } else { format!("Libros/{author}") };
    let id = store::put_book(&mut state.db(), "Libros", &dir, &title, None, &b.source, b.sections, b.cover.as_deref())?;
    let epubs = epubs_dir(&app)?;
    let made = tauri::async_runtime::spawn_blocking(move || convert::epub(&home, &key, &title, &author, &epubs)).await.map_err(err)?;
    Ok(match made {
        Ok(path) => Added { id, epub: Some(path), failed: None },
        Err(e) => Added { id, epub: None, failed: Some(e) },
    })
}

/// Write a UTF-8 text file to disk (used by the PDF Convertor «Export» button).
#[tauri::command]
async fn write_text_file(path: String, text: String) -> CmdResult<()> {
    std::fs::write(&path, text.as_bytes()).map_err(|e| format!("No se pudo escribir {path}: {e}"))
}

/// `bio://localhost/cover/12` and `bio://localhost/original/12` (on Windows
/// `http://bio.localhost/...`): files stored in the database, for <img> and
/// the PDF viewer.
fn serve_file(app: &AppHandle, uri: &str, range: Option<&str>) -> tauri::http::Response<Vec<u8>> {
    let not_found = || tauri::http::Response::builder().status(404).body(Vec::new()).unwrap();
    let path = uri.split("://").nth(1).and_then(|r| r.split_once('/')).map(|(_, p)| p).unwrap_or("");
    // lib/<record>/<path inside its folder>: the files of a record's library, read from the PC
    if let Some(rest) = path.strip_prefix("lib/") {
        let rest = rest.split(['?', '#']).next().unwrap_or("");
        let Some((id, rel)) = rest.split_once('/') else { return not_found() };
        let Ok(id) = id.parse::<i64>() else { return not_found() };
        let folder = {
            app.state::<AppState>().read(|c| library::folder_of(c, id)).ok().flatten()
        };
        return match folder.and_then(|f| library::resolve(&f, &library::percent_decode(rel))) {
            Some(p) => library::respond(&p, range),
            None => not_found(),
        };
    }
    // src/<text>: the PDF on the PC a text of the app came from (its Calibre book), read with byte ranges
    if let Some(rest) = path.strip_prefix("src/") {
        let Ok(id) = rest.split(['?', '#', '/']).next().unwrap_or("").parse::<i64>() else { return not_found() };
        let found = app.state::<AppState>().read(|c| Ok((search::get_doc(c, id).map_err(err)?.source, library::calibre_library(c))));
        return match found.ok().and_then(|(source, calibre)| library::source_pdf(&calibre, &source)) {
            Some(p) => library::respond(&p, range),
            None => not_found(),
        };
    }
    let mut parts = path.split(['/', '?']);
    // tile/z/x/y (the satellite) and tile/topo/z/x/y: a picture of the map, kept on the disk once seen;
    // tile/v|h|c/z/x/y: a piece of the map that is on the PC whole (the app draws it: src/topo)
    if let Some(rest) = path.strip_prefix("tile/") {
        let layer = rest.split('/').next().filter(|s| s.parse::<u32>().is_err()).unwrap_or("");
        let n: Vec<u32> = rest[layer.len()..].split(['/', '?']).filter(|s| !s.is_empty()).take(3).filter_map(|s| s.parse().ok()).collect();
        let db_path = app.state::<AppState>().db_path.clone();
        let found = (n.len() == 3)
            .then(|| match layer {
                "" => tiles::tile(&db_path, tiles::Kind::Satellite, n[0], n[1], n[2]),
                "topo" => tiles::tile(&db_path, tiles::Kind::Topo, n[0], n[1], n[2]),
                _ => tiles::piece(&db_path, layer, n[0], n[1], n[2]),
            })
            .flatten();
        // (they are asked for from the code too, not only as pictures: it has to be allowed)
        let answer = tauri::http::Response::builder().header("Access-Control-Allow-Origin", "*");
        return match found {
            // (the map on the PC can be made again: only the pictures of the internet stay the same)
            Some(data) if layer.len() == 1 => answer.header("Content-Type", "application/octet-stream").header("Cache-Control", "no-cache").body(data).unwrap(),
            Some(data) => answer.header("Content-Type", tiles::mime_of(&data)).header("Cache-Control", "max-age=31536000, immutable").body(data).unwrap(),
            None => answer.status(404).header("Cache-Control", "no-store").body(Vec::new()).unwrap(),
        };
    }
    let (Some(role), Some(id)) = (parts.next(), parts.next().and_then(|s| s.parse::<i64>().ok())) else {
        return not_found();
    };
    if !["cover", "original", "photo", "image", "placephoto", "placeimage"].contains(&role) {
        return not_found();
    }
    // the pictures of records and places can change at any time: never cached
    let found = app.state::<AppState>().read(|c| {
        match role {
            "photo" => search::get_photo(c, id),
            "image" => search::get_image(c, id),
            "placephoto" => places::get_photo(c, id),
            "placeimage" => places::get_image(c, id),
            _ => return Ok(search::get_file(c, id, role).map_err(err)?.map(|(mime, _, data)| (mime, data, "max-age=3600"))),
        }
        .map(|found| found.map(|(mime, data)| (mime, data, "no-store")))
        .map_err(err)
    });
    match found {
        Ok(Some((mime, data, cache))) => {
            let answer = tauri::http::Response::builder().header("Content-Type", mime).header("Cache-Control", cache);
            // (a PDF is read by the program itself, pdf.js, and not by a picture: `only_for_us` says who may)
            if role == "original" { answer.header("Access-Control-Allow-Origin", "*") } else { answer }.body(data).unwrap()
        }
        _ => not_found(),
    }
}

/// The files of the library may be read by the program's own window, not by a web page opened inside it.
fn only_for_us(mut answer: tauri::http::Response<Vec<u8>>, origin: Option<&str>) -> tauri::http::Response<Vec<u8>> {
    use tauri::http::header::{HeaderValue, ACCESS_CONTROL_ALLOW_ORIGIN, VARY};
    if answer.headers_mut().remove(ACCESS_CONTROL_ALLOW_ORIGIN).is_some() {
        let ours = |o: &&str| {
            ["http://tauri.localhost", "https://tauri.localhost", "tauri://localhost"].contains(o)
                || (cfg!(debug_assertions) && *o == "http://localhost:1421")
        };
        if let Some(o) = origin.filter(ours).and_then(|o| HeaderValue::from_str(o).ok()) {
            answer.headers_mut().insert(ACCESS_CONTROL_ALLOW_ORIGIN, o);
        }
        answer.headers_mut().insert(VARY, HeaderValue::from_static("Origin"));
    }
    answer
}

/// The library to open: BIO_DB (only in development builds) points at a test copy instead of the real one.
fn test_library() -> Option<PathBuf> {
    cfg!(debug_assertions).then(|| std::env::var_os("BIO_DB")).flatten().map(PathBuf::from)
}

fn main() {
    let mut builder = tauri::Builder::default();
    // (the test app may be open beside the real one; BIO_SINGLE=1 is there to try this with it)
    if test_library().is_none() || std::env::var_os("BIO_SINGLE").is_some() {
        // one window at a time: starting it again brings the open one to the front (the first plugin of all: the
        // second program ends before it opens the library)
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _dir| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.show();
                let _ = w.set_focus();
            }
        }));
    }
    builder
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        // each request on its own thread: a satellite picture coming from the
        // internet does not hold up the others (nor the window)
        .register_asynchronous_uri_scheme_protocol("bio", |ctx, req, responder| {
            let app = ctx.app_handle().clone();
            let uri = req.uri().to_string();
            let header = |name: &str| req.headers().get(name).and_then(|v| v.to_str().ok()).map(str::to_string);
            let (range, origin) = (header("range"), header("origin"));
            std::thread::spawn(move || responder.respond(only_for_us(serve_file(&app, &uri, range.as_deref()), origin.as_deref())));
        })
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            let test_db = test_library();
            let testing = test_db.is_some();
            let db_path = test_db.unwrap_or_else(|| dir.join("biodata.db"));
            // the copies live in Documents, outside the program's data folder:
            // uninstalling with "delete the application data" must not take them
            if !testing {
                if let Ok(docs) = app.path().document_dir() {
                    backup::set_copies_dir(docs.join("Gaudiya Vaisnavas DB").join("Copias de seguridad"));
                }
            }
            backup::mend(&db_path);
            // a database problem is shown in the window, with a way out, instead of closing silently
            let (conn, stale_fts, first_run, startup_error) = match open_library(&db_path) {
                Ok((conn, stale, first)) => (conn, stale, first, None),
                Err(p) => (Connection::open_in_memory()?, false, false, Some(p)),
            };
            let backing_up = Arc::new(AtomicBool::new(false));
            if startup_error.is_none() && !first_run {
                // the automatic copy, a little after starting so the window opens fast
                let (path, flag, handle) = (db_path.clone(), backing_up.clone(), app.handle().clone());
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_secs(20));
                    flag.store(true, Ordering::SeqCst);
                    let made = backup::auto_backup(&path);
                    flag.store(false, Ordering::SeqCst);
                    match made {
                        Ok(Some(p)) => {
                            let _ = handle.emit("backup-done", p.to_string_lossy().to_string());
                        }
                        Ok(None) => {}
                        Err(e) => {
                            let _ = handle.emit("import-error", format!("Copia automática: {e}"));
                            return;
                        }
                    }
                    // also without a new one: the last time the program may have been closed half way
                    tidy_copies(&handle, None);
                });
            }
            app.manage(AppState {
                readers: readers::Readers::new(&db_path),
                db_path,
                conn: Mutex::new(conn),
                busy: Arc::new(AtomicBool::new(false)),
                backing_up,
                startup_error,
                semantic: Arc::new(semantic::Shared::default()),
                ai: Arc::new(ai::Shared::default()),
            });
            // the search by meaning catches up with the changes, once it has
            // been prepared and Ollama is there
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_secs(60));
                let state = handle.state::<AppState>();
                if semantic::status(&state.db_path, &state.semantic).pieces > 0 && semantic::ollama_state().1 {
                    let _ = start_semantic(&handle);
                }
            });
            if first_run {
                let sources = DEFAULT_SOURCES
                    .iter()
                    .filter(|(p, _)| Path::new(p).is_dir())
                    .map(|(p, c)| import::Source { path: p.to_string(), collection: c.to_string() })
                    .collect();
                let _ = start_import(app.handle(), import::Options { sources, person_per_file: false, person_id: None, text_only: false });
            } else if stale_fts {
                let _ = start_rebuild(app.handle());
            }
            // The window starts hidden and the page shows it once the splash
            // is painted; this is only a safety net if that never happens.
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_secs(4));
                if let Some(w) = handle.get_webview_window("main") {
                    let _ = w.show();
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_status,
            startup_problem,
            rescue_with_copy,
            get_prefs,
            set_pref,
            list_gone,
            restore_person,
            purge_persons,
            save_text,
            import_sources,
            rebuild_search,
            default_sources,
            search,
            list_docs,
            get_doc,
            doc_source_pdf,
            doc_epub,
            epub_chapters,
            list_epubs,
            open_epub,
            get_calibre_library,
            set_calibre_library,
            reveal_file,
            get_sections,
            resolve_link,
            list_persons,
            get_person,
            search_persons,
            new_person,
            update_person,
            delete_person,
            merge_persons,
            list_merges,
            undo_merge,
            move_person,
            set_tree_kind,
            set_links,
            set_tree_group,
            set_line_info,
            set_family,
            save_tree_svg,
            tree_marks,
            set_tree_marks,
            audio_texts,
            set_audio_texts,
            audio_lists,
            set_audio_lists,
            relate,
            unrelate,
            sync_tree,
            complete_back,
            check_data,
            move_text,
            cut_text,
            set_person_photo,
            set_person_photo_bytes,
            set_doc_cover,
            remove_person_photo,
            create_doc,
            put_book,
            save_section,
            set_section_text,
            update_doc,
            set_doc_tag,
            place_book,
            rename_folder,
            trash_folder,
            trash_doc,
            restore_doc,
            list_trash,
            purge_docs,
            get_headings,
            get_chapters,
            set_chapters,
            list_bookmarks,
            add_bookmark,
            update_bookmark,
            delete_bookmark,
            save_original,
            open_original,
            export_doc,
            backup,
            backup_settings,
            set_backup_settings,
            list_copies,
            backup_now,
            delete_copy,
            restore_copy,
            list_versions,
            restore_version,
            versions_size,
            clear_versions,
            fill_gather,
            fill_list,
            fill_accept,
            fill_reject,
            ai_status,
            ai_start,
            ai_stop,
            ai_pull,
            ai_set_model,
            upcoming,
            lunar_label,
            import_calendar,
            timeline,
            overview,
            chronicle,
            export_markdown,
            export_person,
            calendar_info,
            clear_calendar,
            list_tags,
            add_person_images,
            remove_person_image,
            rename_person_image,
            image_as_photo,
            review_docs,
            mark_distinct,
            unmark_distinct,
            set_tag,
            list_distinct,
            list_pictures,
            list_places,
            save_place,
            delete_place,
            set_place_photo,
            remove_place_photo,
            add_place_images,
            remove_place_image,
            place_image_as_photo,
            rename_place_image,
            get_library,
            set_library_folder,
            library_ids,
            system_font,
            library_index,
            library_search,
            find_everywhere,
            find_extracts,
            doc_samples,
            audio_durations,
            build_verse_index,
            look_up_word,
            verse_index_status,
            search_verse_index,
            verses_typed,
            verse_cards,
            verse_of_day,
            verse_one,
            verse_steps,
            verse_own_set,
            verse_comment,
            verse_works,
            verse_sets,
            verse_set_section,
            verse_topics,
            verses_quoted_in,
            work_verses,
            library_open,
            library_add_audio,
            library_attachments,
            open_external,
            web_open,
            web_bounds,
            web_hide,
            web_show,
            web_go,
            web_current,
            path_kinds,
            replace_preview,
            replace_apply,
            slim_library,
            join_texts,
            diacritic_suggestions,
            semantic_status,
            semantic_index,
            semantic_stop,
            semantic_pull,
            semantic_search,
            convert_pdf,
            convert_ready,
            convert_book,
            convert_stop,
            convert_add,
            write_text_file
        ])
        .run(tauri::generate_context!())
        .expect("error while running Gaudiya Vaisnavas DB");
}

#[cfg(test)]
mod startup_tests {
    use super::*;

    fn dir(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("bio-start-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn a_damaged_file_is_told_and_not_touched() {
        let d = dir("damaged");
        let db = d.join("biodata.db");
        std::fs::write(&db, b"only some words, nothing like a database in here").unwrap();
        assert_eq!(open_library(&db).err().unwrap().kind, "damaged");
        assert!(std::fs::read(&db).unwrap().starts_with(b"only some words"));
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn a_newer_file_is_left_alone() {
        let d = dir("newer");
        let db = d.join("biodata.db");
        let (conn, ..) = open_library(&db).unwrap();
        db::set_meta(&conn, "data", "99").unwrap();
        drop(conn);
        let p = open_library(&db).err().unwrap();
        assert!(p.kind == "newer" && p.message.contains("99"));
        assert_eq!(db::format_of(&db::open(&db).unwrap()).unwrap(), Some(99));
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn a_copy_before_changing_the_format_or_nothing() {
        let d = dir("older");
        let db = d.join("biodata.db");
        let (conn, _, first) = open_library(&db).unwrap();
        assert!(first);
        conn.execute("INSERT INTO persons(name, key) VALUES('Rūpa', 'rup')", []).unwrap();
        db::set_meta(&conn, "data", "9").unwrap();
        drop(conn);
        // where the copies go there is a file: none can be made, so the format stays
        let copies = backup::copies_dir(&db);
        std::fs::write(&copies, b"x").unwrap();
        assert_eq!(open_library(&db).err().unwrap().kind, "copy");
        assert_eq!(db::format_of(&db::open(&db).unwrap()).unwrap(), Some(9));
        std::fs::remove_file(&copies).unwrap();
        let (conn, _, first) = open_library(&db).unwrap();
        assert!(!first);
        assert_eq!(db::format_of(&conn).unwrap(), Some(db::DATA_VERSION));
        let made = backup::list_copies(&db);
        assert!(made.len() == 1 && made[0].name.contains("antes de actualizar"));
        assert_eq!(db::format_of(&Connection::open(&made[0].path).unwrap()).unwrap(), Some(9), "the copy is of what there was");
        // the next time there is nothing to change: no more copies
        drop(conn);
        drop(open_library(&db).unwrap());
        assert_eq!(backup::list_copies(&db).len(), 1);
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn library_files_are_only_for_our_window() {
        let answer = || tauri::http::Response::builder().header("Access-Control-Allow-Origin", "*").body(Vec::new()).unwrap();
        let allowed = |origin: Option<&str>| {
            only_for_us(answer(), origin).headers().get("access-control-allow-origin").map(|v| v.to_str().unwrap().to_string())
        };
        assert_eq!(allowed(Some("http://tauri.localhost")).as_deref(), Some("http://tauri.localhost"));
        assert_eq!(allowed(Some("https://example.com")), None);
        assert_eq!(allowed(Some("null")), None, "a page kept apart");
        assert_eq!(allowed(None), None);
    }
}

#[cfg(test)]
mod convert_tests {
    use super::finish_text;

    #[test]
    fn soft_hyphens_and_forced_balaram() {
        // soft hyphen inside a word: gone; plain English is not Balaram
        let (t, b) = finish_text("Kr\u{ad}ishna said\r\nhello", true, false);
        assert_eq!(t, "Krishna said\nhello");
        assert!(!b);
        // a short text with a few Balaram letters is not detected…
        let (t, b) = finish_text("Çré Kåñëa", true, false);
        assert!(!b);
        assert_eq!(t, "Çré Kåñëa");
        // …unless the user forces it
        let (t, _) = finish_text("Çré Kåñëa", true, true);
        assert_eq!(t, "Śrī Kṛṣṇa");
        // and never when conversion is switched off
        let (t, _) = finish_text("Çré Kåñëa", false, true);
        assert_eq!(t, "Çré Kåñëa");
    }
}
