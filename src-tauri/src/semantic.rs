//! Search by meaning: every text is cut into pieces of a paragraph or two and
//! each piece gets a vector from EmbeddingGemma (run by Ollama on this
//! computer). A question gets a vector the same way, and the pieces whose
//! vectors are closest are the results, even without a word in common.
//!
//! The vectors are derived data: they live in their own file next to the
//! database ("biodata-significado.db"), are not part of the backups and can
//! be made again at any time. A piece is known by a hash of what was sent to
//! the model, so after a change only new or changed pieces are sent again.
//!
//! Each number of a vector is kept in one byte instead of four (23-12-2026):
//! the closeness of two texts changes by less than a thousandth, and the
//! 380,000 pieces of the library take 300 MB of memory instead of 1.2 GB.

use crate::search::{self, SearchParams, SearchResult};
use rayon::prelude::*;
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::{Duration, Instant};

type Res<T> = Result<T, String>;

fn e(x: impl std::fmt::Display) -> String {
    x.to_string()
}

pub(crate) const OLLAMA: &str = "http://127.0.0.1:11434";
pub const MODEL: &str = "embeddinggemma";
/// pieces sent to the model at once
const BATCH: usize = 32;
/// a piece is cut after this many bytes, at the end of a paragraph or sentence…
const PIECE_MIN: usize = 900;
/// …and at the latest here
const PIECE_MAX: usize = 1600;
/// the vectors leave the memory after this long without a search
const IDLE: Duration = Duration::from_secs(600);

/// State shared by the indexing thread and the commands.
#[derive(Default)]
pub struct Shared {
    pub busy: AtomicBool,
    pub stop: AtomicBool,
    pub progress: Mutex<(usize, usize)>,
    /// the vectors in memory and when they were last used
    cache: Mutex<Option<(Arc<Index>, Instant)>>,
}

impl Shared {
    fn cache(&self) -> MutexGuard<'_, Option<(Arc<Index>, Instant)>> {
        self.cache.lock().unwrap_or_else(|p| p.into_inner())
    }

    /// Lets the vectors go if they have not been used for `idle`. Returns whether there are any left.
    fn rest(&self, idle: Duration) -> bool {
        let mut c = self.cache();
        if c.as_ref().is_some_and(|(_, used)| used.elapsed() >= idle) {
            *c = None;
        }
        c.is_some()
    }
}

pub fn vectors_path(db_path: &Path) -> PathBuf {
    let stem = db_path.file_stem().and_then(|s| s.to_str()).unwrap_or("biodata");
    db_path.with_file_name(format!("{stem}-significado.db"))
}

fn open(db_path: &Path) -> Res<Connection> {
    let conn = Connection::open(vectors_path(db_path)).map_err(e)?;
    conn.pragma_update(None, "journal_mode", "WAL").map_err(e)?;
    conn.pragma_update(None, "synchronous", "NORMAL").map_err(e)?;
    conn.busy_timeout(Duration::from_secs(30)).map_err(e)?;
    // a first test version kept section ids, which change when a text is saved
    let old: bool = conn
        .query_row("SELECT COUNT(*) FROM pragma_table_info('chunks') WHERE name = 'section_id'", [], |r| r.get(0))
        .map_err(e)?;
    if old {
        conn.execute_batch("DROP TABLE chunks;").map_err(e)?;
    }
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT NOT NULL);
         CREATE TABLE IF NOT EXISTS vectors(hash TEXT PRIMARY KEY, vec BLOB NOT NULL);
         CREATE TABLE IF NOT EXISTS chunks(
             id INTEGER PRIMARY KEY,
             ordinal INTEGER NOT NULL,    -- section of the text
             doc_id INTEGER NOT NULL,
             start INTEGER NOT NULL,      -- byte range in the section's text
             len INTEGER NOT NULL,
             hash TEXT NOT NULL
         );",
    )
    .map_err(e)?;
    // vectors of another model do not mix
    let model: Option<String> =
        conn.query_row("SELECT value FROM meta WHERE key = 'model'", [], |r| r.get(0)).optional().map_err(e)?;
    if model.as_deref() != Some(MODEL) {
        conn.execute_batch("DELETE FROM vectors; DELETE FROM chunks;").map_err(e)?;
        conn.execute("INSERT OR REPLACE INTO meta(key, value) VALUES('model', ?1)", [MODEL]).map_err(e)?;
    }
    Ok(conn)
}

// ---------------------------------------------------------------- Ollama

pub(crate) fn agent(read_secs: u64) -> ureq::Agent {
    ureq::AgentBuilder::new().timeout_connect(Duration::from_secs(2)).timeout_read(Duration::from_secs(read_secs)).build()
}

#[derive(Deserialize)]
struct Tags {
    models: Vec<TagModel>,
}
#[derive(Deserialize)]
struct TagModel {
    name: String,
}

/// (Ollama answers, the model is downloaded)
pub fn ollama_state() -> (bool, bool) {
    ollama_has(MODEL)
}

/// The models downloaded in Ollama (None: Ollama does not answer).
pub fn ollama_models() -> Option<Vec<String>> {
    let r = agent(5).get(&format!("{OLLAMA}/api/tags")).call().ok()?;
    Some(r.into_json::<Tags>().map(|t| t.models.into_iter().map(|m| m.name).collect()).unwrap_or_default())
}

/// (Ollama answers, this model is downloaded)
pub fn ollama_has(model_name: &str) -> (bool, bool) {
    match agent(5).get(&format!("{OLLAMA}/api/tags")).call() {
        Ok(r) => {
            let model = r
                .into_json::<Tags>()
                .map(|t| t.models.iter().any(|m| m.name == model_name || (!model_name.contains(':') && m.name.starts_with(&format!("{model_name}:")))))
                .unwrap_or(false);
            (true, model)
        }
        Err(_) => (false, false),
    }
}

#[derive(Deserialize)]
struct Embeddings {
    embeddings: Vec<Vec<f32>>,
}

fn embed(inputs: &[String]) -> Res<Vec<Vec<f32>>> {
    // the first call loads the model, which can take a minute
    let r = agent(600)
        .post(&format!("{OLLAMA}/api/embed"))
        .send_json(json!({ "model": MODEL, "input": inputs, "truncate": true }))
        .map_err(|x| match x {
            ureq::Error::Transport(_) => {
                "No se puede hablar con Ollama: comprueba que está instalado y abierto (icono junto al reloj).".to_string()
            }
            other => format!("Ollama: {other}"),
        })?;
    let mut v = r.into_json::<Embeddings>().map_err(e)?.embeddings;
    if v.len() != inputs.len() {
        return Err("Ollama devolvió una respuesta incompleta".into());
    }
    for x in &mut v {
        let norm = x.iter().map(|a| a * a).sum::<f32>().sqrt();
        if norm > 0.0 {
            x.iter_mut().for_each(|a| *a /= norm);
        }
    }
    Ok(v)
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct PullProgress {
    pub status: String,
    pub completed: u64,
    pub total: u64,
}

/// Downloads the model (≈ 620 MB) through Ollama, reporting progress.
pub fn pull(progress: impl Fn(PullProgress)) -> Res<()> {
    pull_model(MODEL, progress)
}

/// Downloads a model through Ollama, reporting progress.
pub fn pull_model(model_name: &str, progress: impl Fn(PullProgress)) -> Res<()> {
    let r = agent(3600)
        .post(&format!("{OLLAMA}/api/pull"))
        .send_json(json!({ "model": model_name, "stream": true }))
        .map_err(|x| format!("Ollama: {x}"))?;
    #[derive(Deserialize)]
    struct Line {
        #[serde(default)]
        status: String,
        #[serde(default)]
        completed: u64,
        #[serde(default)]
        total: u64,
        error: Option<String>,
    }
    use std::io::BufRead;
    for line in std::io::BufReader::new(r.into_reader()).lines() {
        let line = line.map_err(e)?;
        let Ok(l) = serde_json::from_str::<Line>(&line) else { continue };
        if let Some(err) = l.error {
            return Err(format!("Ollama: {err}"));
        }
        progress(PullProgress { status: l.status, completed: l.completed, total: l.total });
    }
    Ok(())
}

// ---------------------------------------------------------------- pieces

/// FNV-1a: a hash that stays the same from one version of the program to the next.
pub(crate) fn hash(s: &str) -> String {
    let mut h: u64 = 0xcbf29ce484222325;
    for b in s.bytes() {
        h ^= b as u64;
        h = h.wrapping_mul(0x100000001b3);
    }
    format!("{h:016x}")
}

/// Byte ranges of the pieces of a text: cut at a blank line, else at the end
/// of a sentence, else at a space.
fn pieces(text: &str) -> Vec<(usize, usize)> {
    let mut out = Vec::new();
    let mut start = 0;
    let b = text.as_bytes();
    while start < text.len() {
        // leading blank space is not part of a piece
        while start < text.len() && b[start].is_ascii_whitespace() {
            start += 1;
        }
        if start >= text.len() {
            break;
        }
        if text.len() - start <= PIECE_MAX {
            out.push((start, text.len()));
            break;
        }
        let window = |from: usize, to: usize| {
            let (mut f, mut t) = (from.min(text.len()), to.min(text.len()));
            while !text.is_char_boundary(f) {
                f += 1;
            }
            while !text.is_char_boundary(t) {
                t -= 1;
            }
            (f, t)
        };
        let (lo, hi) = window(start + PIECE_MIN, start + PIECE_MAX);
        let zone = &text[lo..hi];
        let cut = zone
            .find("\n\n")
            .map(|i| i + 2)
            .or_else(|| zone.rfind(". ").map(|i| i + 2))
            .or_else(|| zone.rfind('\n').map(|i| i + 1))
            .or_else(|| zone.rfind(' ').map(|i| i + 1))
            .map(|i| lo + i)
            .unwrap_or(hi);
        out.push((start, cut));
        start = cut;
    }
    out
}

struct Piece {
    ordinal: i64,
    doc_id: i64,
    start: usize,
    len: usize,
    hash: String,
}

/// What the texts are like now: the same as the last time, nothing has to be read.
fn signature(main: &Connection) -> Res<String> {
    let mut st = main.prepare("SELECT id, title, size, sections, modified FROM docs WHERE deleted IS NULL ORDER BY id").map_err(e)?;
    let mut rows = st.query([]).map_err(e)?;
    let (mut all, mut n) = (String::new(), 0);
    while let Some(r) = rows.next().map_err(e)? {
        let one = (r.get::<_, i64>(0), r.get::<_, String>(1), r.get::<_, i64>(2), r.get::<_, i64>(3), r.get::<_, String>(4));
        all.push_str(&format!("{one:?}"));
        n += 1;
    }
    Ok(format!("{n} {}", hash(&all)))
}

/// The hash of a text and the text itself.
type Hashed = (String, String);

/// All the pieces of the library, and the hash and text of those not in `have` (one of each).
fn all_pieces(main: &Connection, have: &HashSet<String>) -> Res<(Vec<Piece>, Vec<Hashed>)> {
    let mut st = main
        .prepare(
            "SELECT s.ordinal, s.doc_id, d.title, s.text FROM sections s JOIN docs d ON d.id = s.doc_id
             WHERE d.deleted IS NULL ORDER BY s.doc_id, s.ordinal",
        )
        .map_err(e)?;
    let mut rows = st.query([]).map_err(e)?;
    let (mut out, mut new, mut seen) = (Vec::new(), Vec::new(), HashSet::new());
    while let Some(r) = rows.next().map_err(e)? {
        let (ord, did, title, text): (i64, i64, String, String) =
            (r.get(0).map_err(e)?, r.get(1).map_err(e)?, r.get(2).map_err(e)?, r.get(3).map_err(e)?);
        for (s, end) in pieces(&text) {
            let body = text[s..end].trim();
            if body.chars().filter(|c| c.is_alphabetic()).count() < 20 {
                continue;
            }
            // the document prompt EmbeddingGemma was trained with
            let input = format!("title: {title} | text: {body}");
            let h = hash(&input);
            if !have.contains(&h) && seen.insert(h.clone()) {
                new.push((h.clone(), input));
            }
            out.push(Piece { ordinal: ord, doc_id: did, start: s, len: end - s, hash: h });
        }
    }
    Ok((out, new))
}

// ---------------------------------------------------------------- vectors in bytes

/// A vector as it is kept: what one step is worth (f32) and each number in steps (i8).
fn to_blob(v: &[f32]) -> Vec<u8> {
    let step = v.iter().fold(0f32, |m, x| m.max(x.abs())) / 127.0;
    let mut out = Vec::with_capacity(4 + v.len());
    out.extend(step.to_le_bytes());
    out.extend(v.iter().map(|x| if step > 0.0 { (x / step).round() as i8 as u8 } else { 0 }));
    out
}

fn f32_at(b: &[u8]) -> f32 {
    f32::from_le_bytes([b[0], b[1], b[2], b[3]])
}

/// A vector as the earlier versions kept it: one f32 after another.
fn floats(b: &[u8]) -> Vec<f32> {
    b.as_chunks::<4>().0.iter().map(|c| f32::from_le_bytes(*c)).collect()
}

/// The question's vector the same way, in finer steps (nothing to save there): (what a step is worth, steps).
fn fine(v: &[f32]) -> (f32, Vec<i16>) {
    let step = v.iter().fold(0f32, |m, x| m.max(x.abs())) / 2047.0;
    (step, v.iter().map(|x| if step > 0.0 { (x / step).round() as i16 } else { 0 }).collect())
}

fn dot(v: &[i8], q: &[i16]) -> i32 {
    v.iter().zip(q).map(|(&a, &b)| a as i32 * b as i32).sum()
}

/// Whether the file already has its vectors in bytes (until v0.20.33: four bytes each number).
fn in_bytes(conn: &Connection) -> Res<bool> {
    let kept: Option<String> = conn.query_row("SELECT value FROM meta WHERE key = 'vec'", [], |r| r.get(0)).optional().map_err(e)?;
    if kept.is_some() {
        return Ok(true);
    }
    let any: bool = conn.query_row("SELECT EXISTS(SELECT 1 FROM vectors)", [], |r| r.get(0)).map_err(e)?;
    if !any {
        conn.execute("INSERT OR REPLACE INTO meta(key, value) VALUES('vec', 'i8')", []).map_err(e)?;
    }
    Ok(!any)
}

/// Once: the vectors of the earlier versions in bytes (the file goes from 1.6 GB to 0.3).
fn make_bytes(conn: &mut Connection) -> Res<()> {
    if in_bytes(conn)? {
        return Ok(());
    }
    let tx = conn.transaction().map_err(e)?;
    tx.execute_batch("DROP TABLE IF EXISTS vectors8; CREATE TABLE vectors8(hash TEXT PRIMARY KEY, vec BLOB NOT NULL);").map_err(e)?;
    {
        let mut st = tx.prepare("SELECT hash, vec FROM vectors").map_err(e)?;
        let mut ins = tx.prepare("INSERT INTO vectors8(hash, vec) VALUES(?1, ?2)").map_err(e)?;
        let mut rows = st.query([]).map_err(e)?;
        while let Some(r) = rows.next().map_err(e)? {
            let v = floats(r.get_ref(1).map_err(e)?.as_blob().map_err(e)?);
            ins.execute(params![r.get_ref(0).map_err(e)?.as_str().map_err(e)?, to_blob(&v)]).map_err(e)?;
        }
    }
    tx.execute_batch("DROP TABLE vectors; ALTER TABLE vectors8 RENAME TO vectors; INSERT OR REPLACE INTO meta(key, value) VALUES('vec', 'i8');").map_err(e)?;
    tx.commit().map_err(e)?;
    // (only the space: if it cannot be now, the vectors are right all the same)
    let _ = conn.execute_batch("VACUUM; PRAGMA wal_checkpoint(TRUNCATE);");
    Ok(())
}

#[derive(Serialize, Clone, Default)]
#[serde(rename_all = "camelCase")]
pub struct IndexDone {
    /// pieces sent to the model this time
    pub added: usize,
    pub pieces: usize,
    pub millis: u128,
    pub stopped: bool,
}

/// Brings the vectors up to date with the texts: only new or changed pieces
/// go to the model. `progress(done, total)` counts those.
pub fn update_index(db_path: &Path, shared: &Shared, progress: impl Fn(usize, usize)) -> Res<IndexDone> {
    let started = Instant::now();
    let mut vdb = open(db_path)?;
    make_bytes(&mut vdb)?;
    let main = crate::db::open(db_path).map_err(e)?;
    let sig = signature(&main)?;
    let last: Option<String> = vdb.query_row("SELECT value FROM meta WHERE key = 'texts'", [], |r| r.get(0)).optional().map_err(e)?;
    if last.as_deref() == Some(sig.as_str()) {
        let pieces: i64 = vdb.query_row("SELECT COUNT(*) FROM chunks", [], |r| r.get(0)).map_err(e)?;
        return Ok(IndexDone { pieces: pieces as usize, millis: started.elapsed().as_millis(), ..Default::default() });
    }
    let have: HashSet<String> = vdb
        .prepare("SELECT hash FROM vectors")
        .map_err(e)?
        .query_map([], |r| r.get(0))
        .map_err(e)?
        .collect::<Result<_, _>>()
        .map_err(e)?;
    let (list, todo) = all_pieces(&main, &have)?;
    drop((main, have));
    let total = todo.len();
    progress(0, total);
    let mut done = 0;
    for batch in todo.chunks(BATCH) {
        if shared.stop.load(Ordering::SeqCst) {
            break;
        }
        let inputs: Vec<String> = batch.iter().map(|p| p.1.clone()).collect();
        let vecs = embed(&inputs)?;
        let tx = vdb.transaction().map_err(e)?;
        for (p, v) in batch.iter().zip(&vecs) {
            tx.execute("INSERT OR REPLACE INTO vectors(hash, vec) VALUES(?1, ?2)", params![p.0, to_blob(v)]).map_err(e)?;
        }
        tx.commit().map_err(e)?;
        done += batch.len();
        progress(done, total);
    }
    let stopped = done < total;
    if !stopped {
        // where each piece is now; vectors of pieces that no longer exist go
        let tx = vdb.transaction().map_err(e)?;
        tx.execute("DELETE FROM chunks", []).map_err(e)?;
        {
            let mut ins = tx
                .prepare("INSERT INTO chunks(ordinal, doc_id, start, len, hash) VALUES(?1, ?2, ?3, ?4, ?5)")
                .map_err(e)?;
            for p in &list {
                ins.execute(params![p.ordinal, p.doc_id, p.start as i64, p.len as i64, p.hash]).map_err(e)?;
            }
        }
        tx.execute("DELETE FROM vectors WHERE hash NOT IN (SELECT hash FROM chunks)", []).map_err(e)?;
        tx.execute(
            "INSERT OR REPLACE INTO meta(key, value) VALUES('indexed', datetime('now', 'localtime')), ('texts', ?1)",
            [&sig],
        )
        .map_err(e)?;
        tx.commit().map_err(e)?;
        *shared.cache() = None;
    }
    Ok(IndexDone { added: done, pieces: list.len(), millis: started.elapsed().as_millis(), stopped })
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    pub ollama: bool,
    pub model: bool,
    /// pieces with a vector, ready to be searched
    pub pieces: i64,
    /// when the index was last brought up to date ("" = never)
    pub indexed: String,
    pub busy: bool,
    pub done: usize,
    pub total: usize,
}

pub fn status(db_path: &Path, shared: &Shared) -> Status {
    let (ollama, model) = ollama_state();
    let (pieces, indexed) = if vectors_path(db_path).exists() {
        open(db_path)
            .map(|c| {
                let n = c.query_row("SELECT COUNT(*) FROM chunks", [], |r| r.get(0)).unwrap_or(0);
                let when = c.query_row("SELECT value FROM meta WHERE key = 'indexed'", [], |r| r.get(0)).unwrap_or_default();
                (n, when)
            })
            .unwrap_or((0, String::new()))
    } else {
        (0, String::new())
    };
    let (done, total) = *shared.progress.lock().unwrap();
    Status { ollama, model, pieces, indexed, busy: shared.busy.load(Ordering::SeqCst), done, total }
}

// ---------------------------------------------------------------- search

struct Index {
    /// (section ordinal, doc, start, len) of each piece
    rows: Vec<(i64, i64, u32, u32)>,
    /// their vectors one after another, in steps…
    vecs: Vec<i8>,
    /// …and what a step of each one is worth
    steps: Vec<f32>,
    dims: usize,
}

fn load(db_path: &Path, shared: &Arc<Shared>) -> Res<Arc<Index>> {
    if let Some((ix, used)) = shared.cache().as_mut() {
        *used = Instant::now();
        return Ok(ix.clone());
    }
    let conn = open(db_path)?;
    let bytes = in_bytes(&conn)?;
    let n: usize = conn.query_row("SELECT COUNT(*) FROM chunks", [], |r| r.get::<_, i64>(0)).map_err(e)? as usize;
    let mut st = conn
        .prepare("SELECT c.ordinal, c.doc_id, c.start, c.len, v.vec FROM chunks c JOIN vectors v ON v.hash = c.hash")
        .map_err(e)?;
    let mut rows = st.query([]).map_err(e)?;
    let mut ix = Index { rows: Vec::with_capacity(n), vecs: Vec::new(), steps: Vec::with_capacity(n), dims: 0 };
    let mut small = Vec::new();
    while let Some(r) = rows.next().map_err(e)? {
        let mut blob = r.get_ref(4).map_err(e)?.as_blob().map_err(e)?;
        if !bytes {
            // still as the earlier versions kept them
            small = to_blob(&floats(blob));
            blob = &small;
        }
        let dims = blob.len().saturating_sub(4);
        if ix.dims == 0 {
            ix.dims = dims;
            ix.vecs.reserve_exact(n * dims);
        }
        if dims != ix.dims || dims == 0 {
            continue;
        }
        ix.rows.push((r.get(0).map_err(e)?, r.get(1).map_err(e)?, r.get(2).map_err(e)?, r.get(3).map_err(e)?));
        ix.steps.push(f32_at(blob));
        ix.vecs.extend(blob[4..].iter().map(|&b| b as i8));
    }
    drop(small);
    let ix = Arc::new(ix);
    let first = shared.cache().replace((ix.clone(), Instant::now())).is_none();
    if first {
        // they go when they have not been used for a while
        let shared = shared.clone();
        std::thread::spawn(move || {
            while shared.rest(IDLE) {
                std::thread::sleep(Duration::from_secs(30));
            }
        });
    }
    Ok(ix)
}

/// The piece of each text closest to the question: text → (how close, piece).
fn closest(ix: &Index, qv: &[f32], allowed: &HashSet<i64>) -> HashMap<i64, (f32, usize)> {
    const PART: usize = 8192;
    let (step, q) = fine(qv);
    let keep = |best: &mut HashMap<i64, (f32, usize)>, doc: i64, x: (f32, usize)| {
        let b = best.entry(doc).or_insert(x);
        // (the first of two alike, however the work was shared out)
        if x.0 > b.0 || (x.0 == b.0 && x.1 < b.1) {
            *b = x;
        }
    };
    ix.rows
        .par_chunks(PART)
        .enumerate()
        .fold(HashMap::new, |mut best, (part, rows)| {
            for (j, row) in rows.iter().enumerate() {
                if allowed.contains(&row.1) {
                    let i = part * PART + j;
                    let near = dot(&ix.vecs[i * ix.dims..(i + 1) * ix.dims], &q) as f32 * ix.steps[i] * step;
                    keep(&mut best, row.1, (near, i));
                }
            }
            best
        })
        .reduce(HashMap::new, |mut a, b| {
            for (doc, x) in b {
                keep(&mut a, doc, x);
            }
            a
        })
}

fn escape(s: &str) -> String {
    s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;")
}

/// The texts closest in meaning to `p.query`, one result per text (its
/// closest piece), with the same filters as the normal search.
pub fn search(main: &Connection, db_path: &Path, shared: &Arc<Shared>, p: &SearchParams) -> Res<SearchResult> {
    let started = Instant::now();
    let q = p.query.trim();
    let empty = |error: Option<String>| SearchResult { total: 0, hits: vec![], persons: vec![], facets: vec![], terms: vec![], also: vec![], millis: 0, error };
    if q.is_empty() {
        return Ok(empty(None));
    }
    // the first time both take a moment: at once
    let (ix, qv) = std::thread::scope(|t| {
        let qv = t.spawn(|| embed(&[format!("task: search result | query: {q}")]));
        (load(db_path, shared), qv.join())
    });
    let ix = ix?;
    if ix.rows.is_empty() {
        return Ok(empty(Some(
            "La búsqueda por significado aún no está preparada: Ajustes › Significado › Preparar.".into(),
        )));
    }
    let qv = qv.map_err(|_| "Ollama: error".to_string())??.remove(0);
    if qv.len() != ix.dims {
        return Ok(empty(Some("El índice es de otro modelo: prepáralo de nuevo en Ajustes › Significado.".into())));
    }
    let allowed = search::allowed_docs(main, p).map_err(e)?;
    // best piece of each text
    let mut ranked: Vec<(f32, usize)> = closest(&ix, &qv, &allowed).into_values().collect();
    ranked.sort_by(|a, b| b.0.total_cmp(&a.0).then(a.1.cmp(&b.1)));
    // further down the list the texts have little to do with the question
    ranked.truncate(100);
    let total = ranked.len() as i64;
    let limit = p.limit.unwrap_or(50).clamp(1, 500) as usize;
    let mut hits = Vec::new();
    for &(_, i) in ranked.iter().skip(p.offset.max(0) as usize) {
        if hits.len() >= limit {
            break;
        }
        let (ord, doc, start, len) = ix.rows[i];
        // a text changed since the last update may have fewer sections
        let Some((mut h, text)) = search::hit_for_section(main, doc, ord).map_err(e)? else { continue };
        let piece = text.get(start as usize..(start + len) as usize).unwrap_or(&text);
        let mut snip: String = piece.split_whitespace().collect::<Vec<_>>().join(" ");
        if let Some((cut, _)) = snip.char_indices().nth(360) {
            snip.truncate(cut);
            snip.push('…');
        }
        h.snippet = escape(&snip);
        hits.push(h);
    }
    let mut counts: HashMap<String, i64> = HashMap::new();
    for h in &hits {
        *counts.entry(h.collection.clone()).or_default() += 1;
    }
    let mut facets: Vec<search::Facet> = counts.into_iter().map(|(name, count)| search::Facet { name, count }).collect();
    facets.sort_by_key(|f| std::cmp::Reverse(f.count));
    Ok(SearchResult { total, hits, persons: vec![], facets, terms: vec![], also: vec![], millis: started.elapsed().as_millis(), error: None })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cuts_pieces() {
        let para = "This is a sentence about Kṛṣṇa. ".repeat(40);
        let text = format!("{para}\n\n{para}\n\n{para}");
        let ps = pieces(&text);
        assert!(ps.len() >= 3);
        for (s, end) in &ps {
            assert!(end - s <= PIECE_MAX);
            assert!(text.is_char_boundary(*s) && text.is_char_boundary(*end));
        }
        assert_eq!(ps.last().unwrap().1, text.len());
        assert_eq!(pieces("short"), vec![(0, 5)]);
    }

    /// Vectors that look like the model's: each number different, length 1.
    fn some(n: usize, seed: u64) -> Vec<Vec<f32>> {
        let mut x = seed;
        (0..n)
            .map(|_| {
                let mut v: Vec<f32> = (0..768)
                    .map(|_| {
                        x = x.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
                        ((x >> 33) as f32 / (1u64 << 31) as f32) - 0.5
                    })
                    .collect();
                let norm = v.iter().map(|a| a * a).sum::<f32>().sqrt();
                v.iter_mut().for_each(|a| *a /= norm);
                v
            })
            .collect()
    }

    #[test]
    fn bytes_are_as_close_as_the_whole_numbers() {
        let vs = some(300, 7);
        let q = &some(1, 99)[0];
        let (step, fq) = fine(q);
        let mut ix = Index { rows: vec![], vecs: vec![], steps: vec![], dims: 768 };
        for (i, v) in vs.iter().enumerate() {
            let b = to_blob(v);
            assert_eq!(b.len(), 772);
            let bytes: Vec<i8> = b[4..].iter().map(|&x| x as i8).collect();
            let exact: f32 = v.iter().zip(q).map(|(a, b)| a * b).sum();
            assert!((dot(&bytes, &fq) as f32 * f32_at(&b) * step - exact).abs() < 0.001);
            // a hundred texts of three pieces
            ix.rows.push((i as i64, (i % 100) as i64, 0, 0));
            ix.steps.push(f32_at(&b));
            ix.vecs.extend(bytes);
        }
        let allowed: HashSet<i64> = (0..50).collect();
        let best = closest(&ix, q, &allowed);
        assert_eq!(best.len(), 50);
        for (doc, (near, i)) in best {
            let of = |i: usize| -> f32 { vs[i].iter().zip(q).map(|(a, b)| a * b).sum() };
            let exact = (0..3).map(|k| of(doc as usize + k * 100)).fold(f32::MIN, f32::max);
            assert!((near - exact).abs() < 0.001 && (of(i) - exact).abs() < 0.002);
        }
        assert!(to_blob(&[0.0; 4]).iter().all(|&b| b == 0));
    }

    #[test]
    fn old_vectors_become_bytes_and_leave_the_memory() {
        let dir = std::env::temp_dir().join(format!("bio-semantic-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let db = dir.join("biodata.db");
        // a file of the earlier versions: four bytes each number
        let mut c = open(&db).unwrap();
        for (i, v) in some(40, 3).iter().enumerate() {
            let old: Vec<u8> = v.iter().flat_map(|x| x.to_le_bytes()).collect();
            c.execute("INSERT INTO vectors(hash, vec) VALUES(?1, ?2)", params![i.to_string(), old]).unwrap();
            c.execute("INSERT INTO chunks(ordinal, doc_id, start, len, hash) VALUES(?1, 1, 0, 10, ?2)", params![i as i64, i.to_string()]).unwrap();
        }
        let shared = Arc::new(Shared::default());
        let before = load(&db, &shared).unwrap();
        assert_eq!((before.rows.len(), before.dims), (40, 768));
        assert!(shared.rest(Duration::from_secs(60)));
        assert!(!shared.rest(Duration::ZERO), "they leave the memory");

        make_bytes(&mut c).unwrap();
        make_bytes(&mut c).unwrap(); // a second time changes nothing
        assert!(in_bytes(&c).unwrap());
        let size: i64 = c.query_row("SELECT max(length(vec)) FROM vectors", [], |r| r.get(0)).unwrap();
        assert_eq!(size, 772);
        let after = load(&db, &shared).unwrap();
        assert!(after.vecs == before.vecs && after.steps == before.steps);
        drop(c);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn nothing_changed_nothing_read() {
        let mut conn = Connection::open_in_memory().unwrap();
        crate::db::init(&conn).unwrap();
        let id = crate::store::create_doc(&mut conn, None, "Uno", "Mis textos").unwrap();
        let sig = signature(&conn).unwrap();
        assert_eq!(signature(&conn).unwrap(), sig);
        crate::store::save_section(&mut conn, id, 0, "Un texto sobre Śrī Caitanya Mahāprabhu en Navadvīpa").unwrap();
        assert_ne!(signature(&conn).unwrap(), sig);
        let (list, new) = all_pieces(&conn, &HashSet::new()).unwrap();
        assert_eq!((list.len(), new.len()), (1, 1));
        let have = HashSet::from([list[0].hash.clone()]);
        assert!(all_pieces(&conn, &have).unwrap().1.is_empty());
    }

    /// The results with the vectors in bytes against the exact ones, on a copy of the real library
    /// (cargo test --release semantic_real -- --ignored --nocapture, BIO_DB=<copy> with its «-significado.db» next to it).
    #[test]
    #[ignore]
    fn semantic_real() {
        let db = std::path::PathBuf::from(std::env::var("BIO_DB").unwrap());
        let shared = Arc::new(Shared::default());
        let t = Instant::now();
        let ix = load(&db, &shared).unwrap();
        println!("load {:?}: {} pieces, {} MB", t.elapsed(), ix.rows.len(), ix.vecs.len() / 1048576);
        let all: HashSet<i64> = ix.rows.iter().map(|r| r.1).collect();
        let mut c = open(&db).unwrap();
        assert!(!in_bytes(&c).unwrap(), "the copy still has the exact vectors");
        // eight pieces of the library as questions
        for k in 0..8 {
            let i = ix.rows.len() / 9 * (k + 1);
            let v = |i: usize| -> Vec<f32> {
                let r = ix.rows[i];
                c.query_row(
                    "SELECT v.vec FROM chunks c JOIN vectors v ON v.hash = c.hash WHERE c.doc_id = ?1 AND c.ordinal = ?2 AND c.start = ?3",
                    params![r.1, r.0, r.2],
                    |r| r.get::<_, Vec<u8>>(0),
                )
                .map(|b| floats(&b))
                .unwrap()
            };
            let q = v(i);
            let t = Instant::now();
            let mut got: Vec<(i64, (f32, usize))> = closest(&ix, &q, &all).into_iter().collect();
            let took = t.elapsed();
            got.sort_by(|a, b| b.1 .0.total_cmp(&a.1 .0));
            got.truncate(50);
            let mut worst = 0f32;
            let mut exact: Vec<(f32, i64)> = got
                .iter()
                .map(|(doc, (near, i))| {
                    let x: f32 = v(*i).iter().zip(&q).map(|(a, b)| a * b).sum();
                    worst = worst.max((x - near).abs());
                    (x, *doc)
                })
                .collect();
            exact.sort_by(|a, b| b.0.total_cmp(&a.0));
            let same = exact.iter().zip(&got).filter(|(a, b)| a.1 == b.0).count();
            println!("question {k}: {took:?}, worst difference {worst:.5}, {same}/50 in the very same place");
            assert!(worst < 0.002);
        }
        // and the file itself (this changes the copy: a second time it no longer has the exact ones)
        let size = || std::fs::metadata(vectors_path(&db)).unwrap().len() / 1048576;
        let (before, t) = (size(), Instant::now());
        make_bytes(&mut c).unwrap();
        println!("the file: {before} MB → {} MB in {:?}", size(), t.elapsed());
        shared.rest(Duration::ZERO);
        let t = Instant::now();
        let again = load(&db, &shared).unwrap();
        println!("load again {:?}", t.elapsed());
        assert!(again.vecs == ix.vecs && again.rows == ix.rows);
    }
}
