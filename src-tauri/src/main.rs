#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod ai;
mod backup;
mod web;
mod calendar;
mod check;
mod chronicle;
mod db;
mod duration;
mod export;
mod extract;
mod fill;
mod fold;
mod import;
mod library;
mod overview;
mod places;
mod replace;
mod sanskrit;
mod search;
mod semantic;
mod store;
mod text;
mod tiles;
mod verse_index;

use rusqlite::Connection;
use serde::Serialize;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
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
    conn: Mutex<Connection>,
    /// an import or a search-table rebuild is running
    busy: Arc<AtomicBool>,
    /// an automatic backup copy is being made
    backing_up: Arc<AtomicBool>,
    /// the database could not be opened (e.g. it belongs to a newer version)
    startup_error: Option<String>,
    /// the search by meaning (its own file and thread)
    semantic: Arc<semantic::Shared>,
    /// filling in records with the local AI (its own thread)
    ai: Arc<ai::Shared>,
}

type CmdResult<T> = Result<T, String>;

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
        return Err(e.clone());
    }
    let conn = state.conn.lock().unwrap();
    let count = |sql: &str| conn.query_row(sql, [], |r| r.get::<_, i64>(0)).unwrap_or(0);
    Ok(Status {
        docs: count("SELECT COUNT(*) FROM docs WHERE deleted IS NULL"),
        sections: count("SELECT COUNT(*) FROM sections"),
        persons: count("SELECT COUNT(*) FROM persons"),
        trash: count("SELECT COUNT(*) FROM docs WHERE deleted IS NOT NULL"),
        files_mb: count("SELECT COALESCE(SUM(length(data)), 0) FROM files") as f64 / 1048576.0,
        busy: state.busy.load(Ordering::SeqCst),
        db_path: state.db_path.to_string_lossy().to_string(),
        db_size: std::fs::metadata(&state.db_path).map(|m| m.len()).unwrap_or(0)
            + std::fs::metadata(state.db_path.with_extension("db-wal")).map(|m| m.len()).unwrap_or(0),
    })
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
        let result = db::open(&db_path).map_err(err).and_then(|mut conn| job(&mut conn, &app));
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

// ---------------------------------------------------------------- find and replace

#[tauri::command]
async fn replace_preview(state: State<'_, AppState>, spec: replace::Spec) -> CmdResult<replace::Preview> {
    let r = replace::Replacer::new(&spec)?;
    replace::preview(&db::open(&state.db_path).map_err(err)?, &r, spec.scope)
}

/// Makes the replacement in the background, after a copy of the database.
#[tauri::command]
async fn replace_apply(app: AppHandle, spec: replace::Spec) -> CmdResult<()> {
    let r = replace::Replacer::new(&spec)?;
    let copies = backup::copies_dir(&app.state::<AppState>().db_path);
    background(&app, move |conn, app| {
        let _ = app.emit("import-progress", import::Progress { phase: "backup", done: 0, total: 1 });
        let stamp: String =
            conn.query_row("SELECT strftime('%Y-%m-%d %H%M', 'now', 'localtime')", [], |r| r.get(0)).map_err(err)?;
        let target = copies.join(format!("Gaudiya Vaisnavas DB antes de reemplazar {stamp}.db"));
        backup::copy_to(conn, &target)?;
        let mut done = store::replace_all(conn, &r, spec.scope, |done, total| {
            let _ = app.emit("import-progress", import::Progress { phase: "replace", done, total });
        })?;
        done.backup = target.to_string_lossy().to_string();
        let _ = app.emit("replace-done", done);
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
    let copies = backup::copies_dir(&db_path);
    background(&app, move |conn, app| {
        let size = || {
            std::fs::metadata(&db_path).map(|m| m.len()).unwrap_or(0)
                + std::fs::metadata(db_path.with_extension("db-wal")).map(|m| m.len()).unwrap_or(0)
        };
        let before = size();
        let _ = app.emit("import-progress", import::Progress { phase: "backup", done: 0, total: 1 });
        let stamp: String =
            conn.query_row("SELECT strftime('%Y-%m-%d %H%M', 'now', 'localtime')", [], |r| r.get(0)).map_err(err)?;
        let target = copies.join(format!("Gaudiya Vaisnavas DB antes de ocupar menos {stamp}.db"));
        backup::copy_to(conn, &target)?;
        let mut done = store::slim_library(conn, what, |done, total| {
            let _ = app.emit("import-progress", import::Progress { phase: "slim", done, total });
        })?;
        done.before = before;
        done.after = size();
        done.backup = target.to_string_lossy().to_string();
        let _ = app.emit("slim-done", done);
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
    let copies = backup::copies_dir(&app.state::<AppState>().db_path);
    background(&app, move |conn, app| {
        let mut backup_path = String::new();
        if person_id.is_none() {
            let _ = app.emit("import-progress", import::Progress { phase: "backup", done: 0, total: 1 });
            let stamp: String =
                conn.query_row("SELECT strftime('%Y-%m-%d %H%M', 'now', 'localtime')", [], |r| r.get(0)).map_err(err)?;
            let target = copies.join(format!("Gaudiya Vaisnavas DB antes de unir textos {stamp}.db"));
            backup::copy_to(conn, &target)?;
            backup_path = target.to_string_lossy().to_string();
        }
        let mut done = store::join_person_texts(conn, person_id, order.as_deref().unwrap_or(&[]), |done, total| {
            let _ = app.emit("import-progress", import::Progress { phase: "join", done, total });
        })?;
        done.backup = backup_path;
        let _ = app.emit("join-done", done);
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
    store::versions_size(&state.conn.lock().unwrap())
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
    let copies = backup::copies_dir(&db_path);
    background(&app, move |conn, app| {
        let size = || {
            std::fs::metadata(&db_path).map(|m| m.len()).unwrap_or(0)
                + std::fs::metadata(db_path.with_extension("db-wal")).map(|m| m.len()).unwrap_or(0)
        };
        let before = size();
        let _ = app.emit("import-progress", import::Progress { phase: "backup", done: 0, total: 1 });
        let stamp: String =
            conn.query_row("SELECT strftime('%Y-%m-%d %H%M', 'now', 'localtime')", [], |r| r.get(0)).map_err(err)?;
        let target = copies.join(format!("Gaudiya Vaisnavas DB antes de vaciar versiones {stamp}.db"));
        backup::copy_to(conn, &target)?;
        let count = store::clear_versions(conn)?;
        let _ = app.emit(
            "versions-cleared",
            VersionsCleared { count, before, after: size(), backup: target.to_string_lossy().to_string() },
        );
        Ok(())
    })
}

// ---------------------------------------------------------------- rellenar fichas

/// Looks for new proposals (calendar, disciples) and returns how many.
#[tauri::command]
async fn fill_gather(state: State<'_, AppState>) -> CmdResult<usize> {
    let side = fill::open(&state.db_path)?;
    fill::gather(&state.conn.lock().unwrap(), &side)
}

#[tauri::command]
async fn fill_list(state: State<'_, AppState>) -> CmdResult<Vec<fill::Proposal>> {
    let side = fill::open(&state.db_path)?;
    fill::list(&state.conn.lock().unwrap(), &side)
}

#[tauri::command]
async fn fill_accept(state: State<'_, AppState>, ids: Vec<i64>) -> CmdResult<usize> {
    let side = fill::open(&state.db_path)?;
    fill::accept(&mut state.conn.lock().unwrap(), &side, &ids)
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
    replace::suggestions(&db::open(&state.db_path).map_err(err)?)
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
    let conn = state.conn.lock().unwrap();
    search::search(&conn, &params).map_err(err)
}

/// Verse index (derived): build it again from the whole library (a few seconds).
#[tauri::command]
async fn build_verse_index(state: State<'_, AppState>) -> CmdResult<verse_index::BuildInfo> {
    let mut conn = state.conn.lock().unwrap();
    verse_index::build(&mut conn).map_err(err)
}

/// how many verses the index has (0 = not built yet)
#[tauri::command]
async fn verse_index_status(state: State<'_, AppState>) -> CmdResult<verse_index::Status> {
    Ok(verse_index::status(&state.conn.lock().unwrap()))
}

#[tauri::command]
async fn search_verse_index(state: State<'_, AppState>, query: String, limit: Option<usize>) -> CmdResult<Vec<verse_index::VerseHit>> {
    verse_index::search(&state.conn.lock().unwrap(), &query, limit.unwrap_or(40).clamp(1, 200)).map_err(err)
}

#[tauri::command]
async fn list_docs(state: State<'_, AppState>) -> CmdResult<Vec<search::DocListItem>> {
    search::list_docs(&state.conn.lock().unwrap()).map_err(err)
}

#[derive(Serialize)]
struct DocWithToc {
    doc: search::DocInfo,
    toc: Vec<search::TocEntry>,
}

#[tauri::command]
async fn get_doc(state: State<'_, AppState>, id: i64) -> CmdResult<DocWithToc> {
    let conn = state.conn.lock().unwrap();
    Ok(DocWithToc {
        doc: search::get_doc(&conn, id).map_err(err)?,
        toc: search::get_toc(&conn, id).map_err(err)?,
    })
}

/// The PDF on the PC a text came from (its Calibre book, or the PDF its source names), if it is there.
#[tauri::command]
async fn doc_source_pdf(state: State<'_, AppState>, id: i64) -> CmdResult<Option<String>> {
    let (source, calibre) = {
        let conn = state.conn.lock().unwrap();
        (search::get_doc(&conn, id).map_err(err)?.source, library::calibre_library(&conn))
    };
    Ok(library::source_pdf(&calibre, &source).map(|p| p.to_string_lossy().into_owned()))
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
    let path = library::calibre_library(&state.conn.lock().unwrap());
    Ok(CalibreLibrary { ok: Path::new(&path).join("metadata.db").is_file(), is_default: path == library::CALIBRE_DEFAULT, path })
}

/// Change where the Whisper Library of Calibre is (None: back to the usual place). Only a folder with Calibre's metadata.db.
#[tauri::command]
async fn set_calibre_library(state: State<'_, AppState>, path: Option<String>) -> CmdResult<()> {
    let value = match path {
        Some(p) => {
            if !Path::new(&p).join("metadata.db").is_file() {
                return Err(format!("«{p}» no es una biblioteca de Calibre (no tiene metadata.db)").into());
            }
            p
        }
        None => String::new(),
    };
    db::set_meta(&state.conn.lock().unwrap(), "calibre_library", &value).map_err(err)
}

/// Show a file selected in the Windows Explorer (its folder opened).
#[tauri::command]
async fn reveal_file(path: String) -> CmdResult<()> {
    if !Path::new(&path).exists() {
        return Err(format!("No existe: {path}").into());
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
    search::get_sections(&state.conn.lock().unwrap(), doc_id, from, to).map_err(err)
}

#[tauri::command]
async fn resolve_link(state: State<'_, AppState>, target: String) -> CmdResult<search::LinkTarget> {
    search::resolve_link(&state.conn.lock().unwrap(), &target).map_err(err)
}

// ---------------------------------------------------------------- persons

#[tauri::command]
async fn list_persons(state: State<'_, AppState>) -> CmdResult<Vec<search::PersonListItem>> {
    search::list_persons(&state.conn.lock().unwrap()).map_err(err)
}

#[tauri::command]
async fn get_person(state: State<'_, AppState>, id: i64) -> CmdResult<search::Person> {
    search::get_person(&state.conn.lock().unwrap(), id).map_err(err)
}

#[tauri::command]
async fn search_persons(state: State<'_, AppState>, query: String) -> CmdResult<Vec<i64>> {
    search::search_persons(&state.conn.lock().unwrap(), &query).map_err(err)
}

#[tauri::command]
async fn new_person(state: State<'_, AppState>, fields: store::PersonFields) -> CmdResult<i64> {
    store::new_person(&mut state.conn.lock().unwrap(), &fields)
}

#[tauri::command]
async fn update_person(state: State<'_, AppState>, id: i64, fields: store::PersonFields) -> CmdResult<()> {
    store::update_person(&mut state.conn.lock().unwrap(), id, &fields)
}

#[tauri::command]
async fn delete_person(state: State<'_, AppState>, id: i64) -> CmdResult<()> {
    store::delete_person(&mut state.conn.lock().unwrap(), id)
}

#[tauri::command]
async fn merge_persons(state: State<'_, AppState>, into: i64, from: Vec<i64>) -> CmdResult<()> {
    store::merge_persons(&mut state.conn.lock().unwrap(), into, &from)
}

#[tauri::command]
async fn list_merges(state: State<'_, AppState>, person: i64) -> CmdResult<Vec<store::MergeInfo>> {
    store::list_merges(&state.conn.lock().unwrap(), person)
}

#[tauri::command]
async fn undo_merge(state: State<'_, AppState>, id: i64) -> CmdResult<()> {
    store::undo_merge(&mut state.conn.lock().unwrap(), id)
}

#[tauri::command]
async fn move_person(state: State<'_, AppState>, id: i64, place: Option<store::TreePlace>) -> CmdResult<()> {
    store::move_person(&mut state.conn.lock().unwrap(), id, place)
}

#[tauri::command]
async fn set_person_photo(state: State<'_, AppState>, id: i64, path: String) -> CmdResult<()> {
    store::set_person_photo(&state.conn.lock().unwrap(), id, std::path::Path::new(&path))
}

/// A picture pasted with Ctrl+V (copied in a browser) as the record's photo (15-11-2026): the bytes go
/// through a file in the temporary folder, so that it is read like any chosen picture.
/// The cover of a text (book): a picture of the PC, for the books that show a generic one.
#[tauri::command]
async fn set_doc_cover(state: State<'_, AppState>, doc_id: i64, path: String) -> CmdResult<()> {
    store::set_doc_cover(&mut state.conn.lock().unwrap(), doc_id, std::path::Path::new(&path))
}

#[tauri::command]
async fn set_person_photo_bytes(state: State<'_, AppState>, id: i64, data: Vec<u8>, ext: String) -> CmdResult<()> {
    let ext: String = ext.chars().filter(|c| c.is_ascii_alphanumeric()).take(5).collect();
    let path = std::env::temp_dir().join(format!("vaisnava-kosa-pasted-{id}.{}", if ext.is_empty() { "png" } else { &ext }));
    std::fs::write(&path, &data).map_err(err)?;
    let r = store::set_person_photo(&state.conn.lock().unwrap(), id, &path);
    let _ = std::fs::remove_file(&path);
    r
}

/// dīkṣā / śikṣā disciple or associate of the guru above in the tree.
#[tauri::command]
async fn set_tree_kind(state: State<'_, AppState>, id: i64, kind: String) -> CmdResult<()> {
    store::set_tree_kind(&state.conn.lock().unwrap(), id, &kind)
}

/// The colours given to records with a double click in the tree (JSON
/// {id: colour}, in meta: no table of its own, so the format stays).
#[tauri::command]
async fn tree_marks(state: State<'_, AppState>) -> CmdResult<String> {
    Ok(db::get_meta(&state.conn.lock().unwrap(), "tree_marks").map_err(err)?.unwrap_or_else(|| "{}".into()))
}

#[tauri::command]
async fn set_tree_marks(state: State<'_, AppState>, marks: String) -> CmdResult<()> {
    serde_json::from_str::<std::collections::HashMap<String, String>>(&marks).map_err(err)?;
    db::set_meta(&state.conn.lock().unwrap(), "tree_marks", &marks).map_err(err)
}

/// The written lecture linked to each recording of the Audios section (Whisper, 18-11-2026): JSON
/// {file name in lower case: {doc, ord}}, in meta (no table of its own: the format stays). The section's
/// folder is the library «folder:0» (the same commands and `lib/0/…` addresses as a record's library).
#[tauri::command]
async fn audio_texts(state: State<'_, AppState>) -> CmdResult<String> {
    Ok(db::get_meta(&state.conn.lock().unwrap(), "audio_texts").map_err(err)?.unwrap_or_else(|| "{}".into()))
}

#[tauri::command]
async fn set_audio_texts(state: State<'_, AppState>, links: String) -> CmdResult<()> {
    serde_json::from_str::<serde_json::Value>(&links).map_err(err)?;
    db::set_meta(&state.conn.lock().unwrap(), "audio_texts", &links).map_err(err)
}

/// Whisper's own lists of recordings («Kārtika», «for the car»…; 18-11-2026): JSON [{id, name, items: [file name in
/// lower case]}], in meta like `audio_texts` (the format stays).
#[tauri::command]
async fn audio_lists(state: State<'_, AppState>) -> CmdResult<String> {
    Ok(db::get_meta(&state.conn.lock().unwrap(), "audio_lists").map_err(err)?.unwrap_or_else(|| "[]".into()))
}

#[tauri::command]
async fn set_audio_lists(state: State<'_, AppState>, lists: String) -> CmdResult<()> {
    serde_json::from_str::<serde_json::Value>(&lists).map_err(err)?;
    db::set_meta(&state.conn.lock().unwrap(), "audio_lists", &lists).map_err(err)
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
    store::set_tree_group(&state.conn.lock().unwrap(), &ids, &group)
}

/// A word on a line of the tree and whether it is disputed (format 9).
#[tauri::command]
async fn set_line_info(state: State<'_, AppState>, id: i64, guru: Option<i64>, note: String, disputed: bool) -> CmdResult<usize> {
    store::set_line_info(&state.conn.lock().unwrap(), id, guru, &note, disputed)
}

/// The relatives of a record drawn in the tree: (relative, «son»…) (format 9).
#[tauri::command]
async fn set_family(state: State<'_, AppState>, id: i64, relatives: Vec<(i64, String)>) -> CmdResult<()> {
    store::set_family(&mut state.conn.lock().unwrap(), id, &relatives)
}

/// The other gurus of a record besides its place in the tree (its śikṣā gurus).
#[tauri::command]
async fn set_links(state: State<'_, AppState>, id: i64, links: Vec<(i64, String)>) -> CmdResult<()> {
    store::set_links(&mut state.conn.lock().unwrap(), id, &links)
}

/// Writes guru and disciple in both records (see store::relate).
#[tauri::command]
async fn relate(state: State<'_, AppState>, disciple: i64, guru: i64, kind: String, old_guru: Option<i64>) -> CmdResult<usize> {
    store::relate(&mut state.conn.lock().unwrap(), disciple, guru, &kind, old_guru)
}

/// Takes guru and disciple out of both records (see store::unrelate).
#[tauri::command]
async fn unrelate(state: State<'_, AppState>, disciple: i64, guru: i64) -> CmdResult<usize> {
    store::unrelate(&mut state.conn.lock().unwrap(), disciple, guru)
}

/// A piece of a text made a text of another record (see store::move_text).
#[tauri::command]
async fn move_text(state: State<'_, AppState>, doc_id: i64, fragment: String, to_person: i64, title: String) -> CmdResult<i64> {
    store::move_text(&mut state.conn.lock().unwrap(), doc_id, &fragment, to_person, &title)
}

/// «Crear ficha con este texto»: the piece leaves its text (which keeps its earlier version).
#[tauri::command]
async fn cut_text(state: State<'_, AppState>, doc_id: i64, fragment: String) -> CmdResult<String> {
    store::cut_text(&mut state.conn.lock().unwrap(), doc_id, &fragment)
}

/// What does not fit in the records: gurus, disciples, dates (see check::check).
#[tauri::command]
async fn check_data(state: State<'_, AppState>) -> CmdResult<Vec<check::Issue>> {
    check::check(&state.conn.lock().unwrap()).map_err(err)
}

/// Writes the Guru Paramparā in the records (see store::sync_tree).
#[tauri::command]
async fn sync_tree(state: State<'_, AppState>, write: bool) -> CmdResult<Vec<store::SyncChange>> {
    store::sync_tree(&mut state.conn.lock().unwrap(), write)
}

#[tauri::command]
async fn complete_back(state: State<'_, AppState>, id: i64, other: i64) -> CmdResult<Vec<store::SyncChange>> {
    store::complete_back(&mut state.conn.lock().unwrap(), id, other)
}

#[tauri::command]
async fn remove_person_photo(state: State<'_, AppState>, id: i64) -> CmdResult<()> {
    store::remove_person_photo(&state.conn.lock().unwrap(), id)
}

// ---------------------------------------------------------------- editing

#[tauri::command]
async fn create_doc(state: State<'_, AppState>, person_id: Option<i64>, title: String, collection: String) -> CmdResult<i64> {
    store::create_doc(&mut state.conn.lock().unwrap(), person_id, &title, &collection)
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
    store::put_book(&mut state.conn.lock().unwrap(), &collection, &dir, &title, date.as_deref(), &source, sections, cover.as_deref())
}

#[tauri::command]
async fn save_section(state: State<'_, AppState>, doc_id: i64, ordinal: i64, text: String) -> CmdResult<()> {
    store::save_section(&mut state.conn.lock().unwrap(), doc_id, ordinal, &text)
}

/// One section's text exactly as given, without cutting it again at its headings (used by the verse scripts).
#[tauri::command]
async fn set_section_text(state: State<'_, AppState>, doc_id: i64, ordinal: i64, text: String) -> CmdResult<()> {
    store::set_section_text(&mut state.conn.lock().unwrap(), doc_id, ordinal, &text)
}

#[tauri::command]
async fn update_doc(state: State<'_, AppState>, doc_id: i64, meta: store::DocMeta) -> CmdResult<()> {
    store::update_doc(&mut state.conn.lock().unwrap(), doc_id, &meta)
}

#[tauri::command]
async fn set_doc_tag(state: State<'_, AppState>, doc_id: i64, tag: String, on: bool) -> CmdResult<()> {
    store::set_doc_tag(&state.conn.lock().unwrap(), doc_id, &tag, on)
}

#[tauri::command]
async fn rename_folder(state: State<'_, AppState>, dir: String, name: String) -> CmdResult<()> {
    store::rename_folder(&mut state.conn.lock().unwrap(), &dir, &name)
}

#[tauri::command]
async fn trash_folder(state: State<'_, AppState>, dir: String) -> CmdResult<usize> {
    store::trash_folder(&mut state.conn.lock().unwrap(), &dir)
}

#[tauri::command]
async fn trash_doc(state: State<'_, AppState>, doc_id: i64) -> CmdResult<()> {
    store::trash_doc(&mut state.conn.lock().unwrap(), doc_id)
}

#[tauri::command]
async fn restore_doc(state: State<'_, AppState>, doc_id: i64) -> CmdResult<()> {
    store::restore_doc(&mut state.conn.lock().unwrap(), doc_id)
}

#[tauri::command]
async fn list_trash(state: State<'_, AppState>) -> CmdResult<Vec<store::Trashed>> {
    store::list_trash(&state.conn.lock().unwrap())
}

#[tauri::command]
async fn purge_docs(state: State<'_, AppState>, ids: Vec<i64>) -> CmdResult<()> {
    store::purge_docs(&mut state.conn.lock().unwrap(), &ids)
}

// ---------------------------------------------------------------- bookmarks

#[tauri::command]
async fn list_bookmarks(state: State<'_, AppState>) -> CmdResult<Vec<search::Bookmark>> {
    search::list_bookmarks(&state.conn.lock().unwrap()).map_err(err)
}

#[tauri::command]
async fn add_bookmark(state: State<'_, AppState>, doc_id: i64, ordinal: i64, note: String) -> CmdResult<i64> {
    search::add_bookmark(&state.conn.lock().unwrap(), doc_id, ordinal, &note).map_err(err)
}

#[tauri::command]
async fn update_bookmark(state: State<'_, AppState>, id: i64, note: String) -> CmdResult<()> {
    let conn = state.conn.lock().unwrap();
    conn.execute("UPDATE bookmarks SET note = ?1 WHERE id = ?2", rusqlite::params![note, id])
        .map(|_| ())
        .map_err(err)
}

#[tauri::command]
async fn delete_bookmark(state: State<'_, AppState>, id: i64) -> CmdResult<()> {
    let conn = state.conn.lock().unwrap();
    conn.execute("DELETE FROM bookmarks WHERE id = ?1", [id]).map(|_| ()).map_err(err)
}

// ---------------------------------------------------------------- files out

/// Writes the stored original (PDF / Word) to `path`.
#[tauri::command]
async fn save_original(state: State<'_, AppState>, doc_id: i64, path: String) -> CmdResult<()> {
    let file = search::get_file(&state.conn.lock().unwrap(), doc_id, "original").map_err(err)?;
    let (_, _, data) = file.ok_or("Este documento no tiene archivo original guardado")?;
    std::fs::write(&path, data).map_err(err)
}

/// Opens the stored original with its usual program (from a temporary copy).
#[tauri::command]
async fn open_original(app: AppHandle, state: State<'_, AppState>, doc_id: i64) -> CmdResult<()> {
    let file = search::get_file(&state.conn.lock().unwrap(), doc_id, "original").map_err(err)?;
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
    let conn = state.conn.lock().unwrap();
    let doc = search::get_doc(&conn, doc_id).map_err(err)?;
    let body = search::full_text(&conn, doc_id).map_err(err)?;
    std::fs::write(&path, format!("# {}\n\n{}\n", doc.title, body)).map_err(err)
}

/// A complete copy of the database (everything is inside it). Made on its
/// own connection so the program keeps answering meanwhile.
#[tauri::command]
async fn backup(state: State<'_, AppState>, path: String) -> CmdResult<()> {
    let conn = db::open(&state.db_path).map_err(err)?;
    backup::copy_to(&conn, Path::new(&path))
}

// ---------------------------------------------------------------- backup copies

#[tauri::command]
async fn backup_settings(state: State<'_, AppState>) -> CmdResult<backup::Settings> {
    Ok(backup::settings(&state.conn.lock().unwrap()))
}

#[tauri::command]
async fn set_backup_settings(state: State<'_, AppState>, days: u32, keep: u32) -> CmdResult<()> {
    backup::set_settings(&state.conn.lock().unwrap(), days, keep)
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
async fn backup_now(state: State<'_, AppState>) -> CmdResult<String> {
    let conn = db::open(&state.db_path).map_err(err)?;
    let stamp: String = conn
        .query_row("SELECT strftime('%Y-%m-%d %H%M', 'now', 'localtime')", [], |r| r.get(0))
        .map_err(err)?;
    let target = backup::copies_dir(&state.db_path).join(format!("Gaudiya Vaisnavas DB {stamp}.db"));
    backup::copy_to(&conn, &target)?;
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
async fn delete_copy(state: State<'_, AppState>, path: String) -> CmdResult<()> {
    backup::delete_copy(&state.db_path, &path)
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
        let mut guard = state.conn.lock().unwrap();
        let old = std::mem::replace(&mut *guard, Connection::open_in_memory().map_err(err)?);
        let (conn, r) = backup::restore(old, &state.db_path, &src);
        *guard = conn;
        let safety = r?;
        let stale = db::init(&guard)?;
        Ok::<_, String>((safety, stale))
    })();
    state.busy.store(false, Ordering::SeqCst);
    let (safety, stale) = result?;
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
    calendar::upcoming(&state.conn.lock().unwrap(), y, m, d, count.clamp(1, 400)).map_err(err)
}

#[tauri::command]
async fn timeline(state: State<'_, AppState>) -> CmdResult<Vec<calendar::LifeSpan>> {
    calendar::timeline(&state.conn.lock().unwrap()).map_err(err)
}

#[tauri::command]
async fn overview(state: State<'_, AppState>) -> CmdResult<Vec<overview::OverviewPerson>> {
    overview::overview(&state.conn.lock().unwrap()).map_err(err)
}

/// The dated entries of the chronologies of the library (Digdarśanī).
#[tauri::command]
async fn chronicle(state: State<'_, AppState>) -> CmdResult<Vec<chronicle::Entry>> {
    // its own connection: reading the whole book must not hold up the rest
    chronicle::timeline(&db::open(&state.db_path).map_err(err)?)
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
    export::export_person(&state.conn.lock().unwrap(), id, Path::new(&path))
}

/// Replaces the imported calendar with an .ics file (the user's Vaiṣṇava calendar).
#[tauri::command]
async fn import_calendar(state: State<'_, AppState>, path: String) -> CmdResult<usize> {
    let bytes = std::fs::read(&path).map_err(err)?;
    calendar::import_ics(&mut state.conn.lock().unwrap(), &text::decode(&bytes))
}

#[tauri::command]
async fn calendar_info(state: State<'_, AppState>) -> CmdResult<calendar::CalendarInfo> {
    calendar::calendar_info(&state.conn.lock().unwrap()).map_err(err)
}

#[tauri::command]
async fn clear_calendar(state: State<'_, AppState>) -> CmdResult<()> {
    state.conn.lock().unwrap().execute("DELETE FROM calendar_events", []).map(|_| ()).map_err(err)
}

/// The lunar day a field's text is read as (for the record form).
#[tauri::command]
async fn lunar_label(text: String) -> CmdResult<Option<String>> {
    Ok(calendar::parse_day(&text).map(calendar::label))
}

#[tauri::command]
async fn list_tags(state: State<'_, AppState>) -> CmdResult<Vec<(String, i64)>> {
    store::list_tags(&state.conn.lock().unwrap())
}

#[tauri::command]
async fn add_person_images(state: State<'_, AppState>, id: i64, paths: Vec<String>) -> CmdResult<usize> {
    store::add_person_images(&mut state.conn.lock().unwrap(), id, &paths)
}

#[tauri::command]
async fn remove_person_image(state: State<'_, AppState>, image_id: i64) -> CmdResult<()> {
    store::remove_person_image(&state.conn.lock().unwrap(), image_id)
}

#[tauri::command]
async fn rename_person_image(state: State<'_, AppState>, image_id: i64, name: String) -> CmdResult<()> {
    store::rename_person_image(&state.conn.lock().unwrap(), image_id, &name)
}

#[tauri::command]
async fn image_as_photo(state: State<'_, AppState>, image_id: i64) -> CmdResult<()> {
    store::image_as_photo(&mut state.conn.lock().unwrap(), image_id)
}

// ---------------------------------------------------------------- tidying up

#[tauri::command]
async fn review_docs(state: State<'_, AppState>) -> CmdResult<store::Review> {
    store::review(&state.conn.lock().unwrap())
}

#[tauri::command]
async fn mark_distinct(state: State<'_, AppState>, ids: Vec<i64>) -> CmdResult<()> {
    store::mark_distinct(&mut state.conn.lock().unwrap(), &ids)
}

#[tauri::command]
async fn unmark_distinct(state: State<'_, AppState>, a: i64, b: i64) -> CmdResult<()> {
    store::unmark_distinct(&state.conn.lock().unwrap(), a, b)
}

#[tauri::command]
async fn set_tag(state: State<'_, AppState>, ids: Vec<i64>, tag: String, on: bool) -> CmdResult<()> {
    store::set_tag(&mut state.conn.lock().unwrap(), &ids, &tag, on)
}

#[tauri::command]
async fn list_distinct(state: State<'_, AppState>) -> CmdResult<Vec<(i64, i64)>> {
    store::list_distinct(&state.conn.lock().unwrap())
}

// ---------------------------------------------------------------- holy places

#[tauri::command]
async fn list_places(state: State<'_, AppState>) -> CmdResult<Vec<places::Place>> {
    places::list(&state.conn.lock().unwrap())
}

#[tauri::command]
async fn save_place(state: State<'_, AppState>, id: Option<i64>, fields: places::PlaceFields) -> CmdResult<i64> {
    places::save(&mut state.conn.lock().unwrap(), id, &fields)
}

#[tauri::command]
async fn delete_place(state: State<'_, AppState>, id: i64) -> CmdResult<()> {
    places::delete(&mut state.conn.lock().unwrap(), id)
}

#[tauri::command]
async fn set_place_photo(state: State<'_, AppState>, id: i64, path: String) -> CmdResult<()> {
    places::set_photo(&state.conn.lock().unwrap(), id, std::path::Path::new(&path))
}

#[tauri::command]
async fn remove_place_photo(state: State<'_, AppState>, id: i64) -> CmdResult<()> {
    places::remove_photo(&state.conn.lock().unwrap(), id)
}

#[tauri::command]
async fn add_place_images(state: State<'_, AppState>, id: i64, paths: Vec<String>) -> CmdResult<usize> {
    places::add_images(&mut state.conn.lock().unwrap(), id, &paths)
}

#[tauri::command]
async fn remove_place_image(state: State<'_, AppState>, image_id: i64) -> CmdResult<()> {
    places::remove_image(&state.conn.lock().unwrap(), image_id)
}

#[tauri::command]
async fn place_image_as_photo(state: State<'_, AppState>, image_id: i64) -> CmdResult<()> {
    places::image_as_photo(&mut state.conn.lock().unwrap(), image_id)
}

#[tauri::command]
async fn rename_place_image(state: State<'_, AppState>, image_id: i64, name: String) -> CmdResult<()> {
    places::rename_image(&state.conn.lock().unwrap(), image_id, &name)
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
    let folder = library::folder_of(&state.conn.lock().unwrap(), id)?;
    let Some(f) = folder else { return Ok(LibraryView { folder: None, entries: vec![], indexed: 0, missing: false }) };
    match library::scan(&f) {
        Ok(entries) => Ok(LibraryView { indexed: library::indexed(&state.db_path, &f), folder: Some(f), entries, missing: false }),
        Err(_) => Ok(LibraryView { folder: Some(f), entries: vec![], indexed: 0, missing: true }),
    }
}

#[tauri::command]
async fn set_library_folder(state: State<'_, AppState>, id: i64, folder: Option<String>) -> CmdResult<()> {
    library::set_folder(&state.conn.lock().unwrap(), id, folder.as_deref())
}

/// The records that have a library (for the button on their ficha).
#[tauri::command]
async fn library_ids(state: State<'_, AppState>) -> CmdResult<Vec<i64>> {
    Ok(library::all_folders(&state.conn.lock().unwrap())?.into_iter().map(|(id, _)| id).collect())
}

#[tauri::command]
async fn library_index(state: State<'_, AppState>, id: i64) -> CmdResult<library::IndexState> {
    let f = library::folder_of(&state.conn.lock().unwrap(), id)?.ok_or("Sin carpeta")?;
    library::update_index(&state.db_path, &f)
}

/// How long each recording of a library lasts, in seconds (Audios, 18-11-2026; kept in «biodata-duraciones.json»).
#[tauri::command]
async fn audio_durations(state: State<'_, AppState>, id: i64) -> CmdResult<std::collections::HashMap<String, f64>> {
    let f = library::folder_of(&state.conn.lock().unwrap(), id)?.ok_or("Sin carpeta")?;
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
        Ok(duration::durations(&db, &f, &rels))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn library_search(state: State<'_, AppState>, id: i64, query: String) -> CmdResult<Vec<library::Hit>> {
    let f = library::folder_of(&state.conn.lock().unwrap(), id)?.ok_or("Sin carpeta")?;
    library::search(&state.db_path, &f, &query, 200)
}

/// The pictures a Markdown note of the library embeds, found in its folder or «_resources» (names → paths; null: none).
#[tauri::command]
async fn library_attachments(state: State<'_, AppState>, id: i64, rel: String, names: Vec<String>) -> CmdResult<Vec<Option<String>>> {
    let f = library::folder_of(&state.conn.lock().unwrap(), id)?.ok_or("Sin carpeta")?;
    tauri::async_runtime::spawn_blocking(move || names.iter().map(|n| library::attachment(&f, &rel, n)).collect())
        .await
        .map_err(err)
}

/// Opens a file of the library with its own program, or shows the folder (rel empty).
#[tauri::command]
async fn library_open(app: AppHandle, state: State<'_, AppState>, id: i64, rel: String) -> CmdResult<()> {
    let f = library::folder_of(&state.conn.lock().unwrap(), id)?.ok_or("Sin carpeta")?;
    let p = if rel.is_empty() { PathBuf::from(&f) } else { library::resolve(&f, &rel).ok_or("No se encuentra el archivo")? };
    app.opener().open_path(p.to_string_lossy().to_string(), None::<&str>).map_err(err)
}

// ---------------------------------------------------------------- earlier versions

#[tauri::command]
async fn list_versions(state: State<'_, AppState>, kind: String, target: i64) -> CmdResult<Vec<store::Version>> {
    store::list_versions(&state.conn.lock().unwrap(), &kind, target)
}

#[tauri::command]
async fn restore_version(state: State<'_, AppState>, id: i64) -> CmdResult<()> {
    store::restore_version(&mut state.conn.lock().unwrap(), id)
}

#[tauri::command]
async fn open_external(app: AppHandle, target: String) -> CmdResult<()> {
    if ["http://", "https://", "mailto:"].iter().any(|p| target.starts_with(p)) {
        app.opener().open_url(target, None::<&str>).map_err(err)
    } else {
        app.opener().open_path(target, None::<&str>).map_err(err)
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

/// Write a UTF-8 text file to disk (used by the PDF Convertor «Export» button).
#[tauri::command]
async fn write_text_file(path: String, text: String) -> CmdResult<()> {
    std::fs::write(&path, text.as_bytes()).map_err(|e| format!("No se pudo escribir {path}: {e}").into())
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
            let state = app.state::<AppState>();
            let Ok(conn) = state.conn.lock() else { return not_found() };
            library::folder_of(&conn, id).ok().flatten()
        };
        return match folder.and_then(|f| library::resolve(&f, &library::percent_decode(rel))) {
            Some(p) => library::respond(&p, range),
            None => not_found(),
        };
    }
    // src/<text>: the PDF on the PC a text of the app came from (its Calibre book), read with byte ranges
    if let Some(rest) = path.strip_prefix("src/") {
        let Ok(id) = rest.split(['?', '#', '/']).next().unwrap_or("").parse::<i64>() else { return not_found() };
        let (source, calibre) = {
            let state = app.state::<AppState>();
            let Ok(conn) = state.conn.lock() else { return not_found() };
            (search::get_doc(&conn, id).map(|d| d.source).ok(), library::calibre_library(&conn))
        };
        return match source.and_then(|s| library::source_pdf(&calibre, &s)) {
            Some(p) => library::respond(&p, range),
            None => not_found(),
        };
    }
    let mut parts = path.split(['/', '?']);
    // tile/z/x/y: a satellite picture of the map, kept on the disk once seen
    if path.starts_with("tile/") {
        let n: Vec<u32> = path.split(['/', '?']).skip(1).take(3).filter_map(|s| s.parse().ok()).collect();
        let db_path = app.state::<AppState>().db_path.clone();
        return match (n.len() == 3).then(|| tiles::tile(&db_path, n[0], n[1], n[2])).flatten() {
            Some(data) => tauri::http::Response::builder()
                .header("Content-Type", tiles::mime_of(&data))
                .header("Cache-Control", "max-age=31536000, immutable")
                .body(data)
                .unwrap(),
            None => tauri::http::Response::builder().status(404).header("Cache-Control", "no-store").body(Vec::new()).unwrap(),
        };
    }
    let (Some(role), Some(id)) = (parts.next(), parts.next().and_then(|s| s.parse::<i64>().ok())) else {
        return not_found();
    };
    if !["cover", "original", "photo", "image", "placephoto", "placeimage"].contains(&role) {
        return not_found();
    }
    let state = app.state::<AppState>();
    let Ok(conn) = state.conn.lock() else { return not_found() };
    if role == "photo" || role == "image" || role == "placephoto" || role == "placeimage" {
        // can change at any time: never cached
        let found = match role {
            "photo" => search::get_photo(&conn, id),
            "placephoto" => places::get_photo(&conn, id),
            "placeimage" => places::get_image(&conn, id),
            _ => search::get_image(&conn, id),
        };
        return match found {
            Ok(Some((mime, data))) => tauri::http::Response::builder()
                .header("Content-Type", mime)
                .header("Cache-Control", "no-store")
                .body(data)
                .unwrap(),
            _ => not_found(),
        };
    }
    match search::get_file(&conn, id, role) {
        Ok(Some((mime, _, data))) => tauri::http::Response::builder()
            .header("Content-Type", mime)
            .header("Cache-Control", "max-age=3600")
            .body(data)
            .unwrap(),
        _ => not_found(),
    }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        // each request on its own thread: a satellite picture coming from the
        // internet does not hold up the others (nor the window)
        .register_asynchronous_uri_scheme_protocol("bio", |ctx, req, responder| {
            let app = ctx.app_handle().clone();
            let uri = req.uri().to_string();
            let range = req.headers().get("range").and_then(|v| v.to_str().ok()).map(str::to_string);
            std::thread::spawn(move || responder.respond(serve_file(&app, &uri, range.as_deref())));
        })
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            // BIO_DB (only in development builds) points at a test copy instead
            let test_db = cfg!(debug_assertions).then(|| std::env::var_os("BIO_DB")).flatten();
            let testing = test_db.is_some();
            let db_path = test_db.map(PathBuf::from).unwrap_or_else(|| dir.join("biodata.db"));
            // the copies live in Documents, outside the program's data folder:
            // uninstalling with "delete the application data" must not take them
            if !testing {
                if let Ok(docs) = app.path().document_dir() {
                    backup::set_copies_dir(docs.join("Gaudiya Vaisnavas DB").join("Copias de seguridad"));
                }
            }
            let conn = db::open(&db_path)?;
            // A database problem is shown in the window instead of closing silently.
            let init = db::init(&conn);
            let (startup_error, stale_fts) = match init {
                Ok(stale) => (None, stale),
                Err(e) => (Some(e), false),
            };
            let first_run = startup_error.is_none() && db::get_meta(&conn, "initial_import")?.is_none();
            if first_run {
                db::set_meta(&conn, "initial_import", "1")?;
                db::set_meta(&conn, "callouts_cleaned", "1")?; // the import cleans them
                db::set_meta(&conn, "titles_tidied", "1")?; // and tidies the titles
                db::set_meta(&conn, "keys_v2", "1")?;
            }
            let mut conn = conn;
            if startup_error.is_none() && db::get_meta(&conn, "callouts_cleaned")?.is_none() {
                // One-time cleanup of the notes imported before; a copy of the
                // database is kept next to it first.
                let copy = dir.join("biodata antes de limpiar notas.db");
                if !copy.exists() {
                    conn.execute("VACUUM INTO ?1", [copy.to_string_lossy()])?;
                }
                store::clean_callouts(&mut conn)?;
                db::set_meta(&conn, "callouts_cleaned", "1")?;
            }
            if startup_error.is_none() && db::get_meta(&conn, "titles_tidied")?.is_none() {
                // one-time: titles of old Word files imported before (a few rows)
                store::tidy_doc_titles(&mut conn)?;
                db::set_meta(&conn, "titles_tidied", "1")?;
            }
            if startup_error.is_none() && db::get_meta(&conn, "keys_v2")?.is_none() {
                // "Srimad …" names: their keys now leave the honorific out
                store::refresh_person_keys(&mut conn)?;
                db::set_meta(&conn, "keys_v2", "1")?;
            }
            if startup_error.is_none() {
                let _ = seed_parampara_once(&mut conn);
            }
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
                        }
                    }
                });
            }
            app.manage(AppState {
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
            import_sources,
            rebuild_search,
            default_sources,
            search,
            list_docs,
            get_doc,
            doc_source_pdf,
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
            rename_folder,
            trash_folder,
            trash_doc,
            restore_doc,
            list_trash,
            purge_docs,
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
            library_index,
            library_search,
            audio_durations,
            build_verse_index,
            verse_index_status,
            search_verse_index,
            library_open,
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
            write_text_file
        ])
        .run(tauri::generate_context!())
        .expect("error while running Gaudiya Vaisnavas DB");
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
