//! Write-side operations on the database: documents, their text, persons
//! (biographical records), the recycle bin and the search tables.

use crate::fold::fold_text;
use crate::text::{self, Section};
use rusqlite::{params, Connection, OptionalExtension};
use std::collections::HashMap;
use serde::{Deserialize, Serialize};

mod gone;
mod marks;
mod merge;
mod tidy;
mod tree;
mod versions;
pub use gone::*;
pub use merge::*;
pub use tidy::*;
pub use tree::*;
pub use versions::*;

type Res<T> = Result<T, String>;

fn e(x: impl std::fmt::Display) -> String {
    x.to_string()
}

/// The number of a new record or text: never one already used, even if the
/// last one was deleted. Notes, links and the undo of a merge name them by
/// their number («#1139»).
pub(crate) fn new_id(tx: &Connection, table: &str) -> rusqlite::Result<i64> {
    tx.query_row(
        &format!(
            "SELECT 1 + max(COALESCE((SELECT MAX(id) FROM {table}), 0),
                            COALESCE((SELECT CAST(value AS INTEGER) FROM meta WHERE key = 'last:{table}'), 0))"
        ),
        [],
        |r| r.get(0),
    )
}

/// Before deleting from `table`: remembers the last number given.
pub(crate) fn keep_last_id(tx: &Connection, table: &str) -> rusqlite::Result<()> {
    let last = new_id(tx, table)? - 1;
    crate::db::set_meta(tx, &format!("last:{table}"), &last.to_string())
}

// ---------------------------------------------------------------- person keys

/// Honorifics that come and go in front of a name.
const HONORIFICS: &[&str] = &["sri", "srila", "srimati", "srimad", "sripad", "sripada", "om", "visnupada", "jagad", "guru"];

/// Matching key of a name: folded, without leading honorifics, and with the
/// final "a" dropped from each word (Thakur = Thakura, das = dasa).
pub fn person_key(name: &str) -> String {
    let folded = fold_text(name);
    let mut words: Vec<&str> = folded.split(' ').filter(|w| !w.is_empty()).collect();
    // folded like the name ("srimad" → "srmad")
    while words.len() > 1 && HONORIFICS.iter().any(|h| *h == words[0] || crate::fold::fold_word(h) == words[0]) {
        words.remove(0);
    }
    words
        .iter()
        .map(|w| if w.len() > 3 { w.strip_suffix('a').unwrap_or(w) } else { w })
        .collect::<Vec<_>>()
        .join(" ")
}

// ---------------------------------------------------------------- search tables

fn doc_fts_text(tx: &Connection, id: i64) -> rusqlite::Result<Option<String>> {
    tx.query_row(
        "SELECT d.title, d.dir, COALESCE(p.name, ''), COALESCE(p.aka, '')
         FROM docs d LEFT JOIN persons p ON p.id = d.person_id WHERE d.id = ?1 AND d.deleted IS NULL",
        [id],
        |r| {
            let (t, dir, p, aka): (String, String, String, String) = (r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?);
            Ok(fold_text(&format!("{t} {} {p} {aka}", dir.replace('/', " "))))
        },
    )
    .optional()
}

/// Re-writes the title entry of a document (title, folder and person names).
pub fn fts_doc(tx: &Connection, id: i64) -> rusqlite::Result<()> {
    tx.execute("DELETE FROM docs_fts WHERE rowid = ?1", [id])?;
    if let Some(s) = doc_fts_text(tx, id)? {
        tx.prepare_cached("INSERT INTO docs_fts(rowid, title) VALUES(?1, ?2)")?.execute(params![id, s])?;
    }
    Ok(())
}

fn section_fold(title_fold: &str, ordinal: i64, heading: Option<&str>, text: &str) -> (String, String) {
    let mut h = heading.map(fold_text).unwrap_or_default();
    if ordinal == 0 {
        h = format!("{title_fold} {h}");
    }
    (h, fold_text(text))
}

fn fts_sections_remove(tx: &Connection, doc_id: i64) -> rusqlite::Result<()> {
    let ids: Vec<i64> = tx
        .prepare_cached("SELECT id FROM sections WHERE doc_id = ?1")?
        .query_map([doc_id], |r| r.get(0))?
        .collect::<Result<_, _>>()?;
    let mut del = tx.prepare_cached("DELETE FROM sections_fts WHERE rowid = ?1")?;
    for id in ids {
        del.execute([id])?;
    }
    Ok(())
}

fn fts_sections_add(tx: &Connection, doc_id: i64) -> rusqlite::Result<()> {
    let title: String = tx.query_row("SELECT title FROM docs WHERE id = ?1", [doc_id], |r| r.get(0))?;
    let title_fold = fold_text(&title);
    let rows: Vec<(i64, i64, Option<String>, String)> = tx
        .prepare_cached("SELECT id, ordinal, heading, text FROM sections WHERE doc_id = ?1")?
        .query_map([doc_id], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)))?
        .collect::<Result<_, _>>()?;
    let mut ins = tx.prepare_cached("INSERT INTO sections_fts(rowid, heading, body) VALUES(?1, ?2, ?3)")?;
    for (id, ord, heading, body) in rows {
        let (h, b) = section_fold(&title_fold, ord, heading.as_deref(), &body);
        ins.execute(params![id, h, b])?;
    }
    Ok(())
}

pub fn fts_person(tx: &Connection, id: i64) -> rusqlite::Result<()> {
    tx.execute("DELETE FROM persons_fts WHERE rowid = ?1", [id])?;
    let row: Option<(String, String)> = tx
        .query_row(
            "SELECT name || ' ' || aka, appearance || ' ' || disappearance || ' ' || place || ' ' || guru || ' ' ||
                    disciples || ' ' || works || ' ' || notes || ' ' ||
                    COALESCE((SELECT group_concat(tag, ' ') FROM person_tags WHERE person_id = ?1), '')
             FROM persons WHERE id = ?1",
            [id],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()?;
    if let Some((name, fields)) = row {
        tx.prepare_cached("INSERT INTO persons_fts(rowid, name, fields) VALUES(?1, ?2, ?3)")?
            .execute(params![id, fold_text(&name), fold_text(&fields)])?;
    }
    Ok(())
}

/// Fills the search tables again from the stored data.
pub fn rebuild_fts(conn: &mut Connection, progress: impl Fn(usize, usize)) -> Res<()> {
    let tx = conn.transaction().map_err(e)?;
    tx.execute_batch(
        "INSERT INTO sections_fts(sections_fts) VALUES('delete-all');
         INSERT INTO docs_fts(docs_fts) VALUES('delete-all');
         INSERT INTO persons_fts(persons_fts) VALUES('delete-all');",
    )
    .map_err(e)?;
    let ids: Vec<i64> = tx
        .prepare("SELECT id FROM docs WHERE deleted IS NULL")
        .map_err(e)?
        .query_map([], |r| r.get(0))
        .map_err(e)?
        .collect::<Result<_, _>>()
        .map_err(e)?;
    let total = ids.len();
    for (i, id) in ids.iter().enumerate() {
        fts_doc(&tx, *id).map_err(e)?;
        fts_sections_add(&tx, *id).map_err(e)?;
        if i % 200 == 0 {
            progress(i, total);
        }
    }
    let pids: Vec<i64> = tx
        .prepare("SELECT id FROM persons")
        .map_err(e)?
        .query_map([], |r| r.get(0))
        .map_err(e)?
        .collect::<Result<_, _>>()
        .map_err(e)?;
    for id in pids {
        fts_person(&tx, id).map_err(e)?;
    }
    crate::db::set_meta(&tx, "fts", crate::db::FTS_VERSION).map_err(e)?;
    tx.commit().map_err(e)?;
    let _ = conn.execute_batch(
        "INSERT INTO sections_fts(sections_fts) VALUES('optimize');
         INSERT INTO docs_fts(docs_fts) VALUES('optimize');",
    );
    progress(total, total);
    Ok(())
}

// ---------------------------------------------------------------- documents

pub struct NewDoc {
    pub person_id: Option<i64>,
    pub collection: String,
    pub dir: String,
    pub title: String,
    pub date: Option<String>,
    pub tags: String,
    pub kind: String,
    pub source: String,
    pub hash: String,
    pub sections: Vec<Section>,
    /// (role, name, mime, bytes)
    pub files: Vec<(String, String, String, Vec<u8>)>,
}

fn write_sections(tx: &Connection, doc_id: i64, sections: &[Section]) -> rusqlite::Result<()> {
    marks::follow(tx, doc_id, sections)?;
    fts_sections_remove(tx, doc_id)?;
    tx.execute("DELETE FROM sections WHERE doc_id = ?1", [doc_id])?;
    let mut ins = tx.prepare_cached("INSERT INTO sections(doc_id, ordinal, heading, text) VALUES(?1, ?2, ?3, ?4)")?;
    let mut size = 0;
    for (i, s) in sections.iter().enumerate() {
        ins.execute(params![doc_id, i as i64, s.heading, s.text])?;
        size += s.text.len();
    }
    tx.execute(
        "UPDATE docs SET sections = ?1, size = ?2 WHERE id = ?3",
        params![sections.len() as i64, size as i64, doc_id],
    )?;
    fts_sections_add(tx, doc_id)
}

pub fn insert_doc(tx: &Connection, d: &NewDoc) -> rusqlite::Result<i64> {
    let id = new_id(tx, "docs")?;
    tx.prepare_cached(
        "INSERT INTO docs(person_id, collection, dir, title, stem, date, tags, kind, source, hash, id)
         VALUES(?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
    )?
    .execute(params![
        d.person_id, d.collection, d.dir, d.title, d.title.to_lowercase(), d.date, d.tags, d.kind, d.source, d.hash, id
    ])?;
    let mut ins = tx.prepare_cached("INSERT INTO files(doc_id, role, name, mime, data) VALUES(?1, ?2, ?3, ?4, ?5)")?;
    for (role, name, mime, data) in &d.files {
        ins.execute(params![id, role, name, mime, data])?;
    }
    write_sections(tx, id, &d.sections)?;
    fts_doc(tx, id)?;
    Ok(id)
}

/// A new, empty document (optionally the biography of `person_id`).
pub fn create_doc(conn: &mut Connection, person_id: Option<i64>, title: &str, collection: &str) -> Res<i64> {
    let title = title.trim();
    if title.is_empty() {
        return Err("El título no puede estar vacío".into());
    }
    let collection = collection.trim();
    let collection = if collection.is_empty() { "Mis textos" } else { collection };
    let tx = conn.transaction().map_err(e)?;
    let id = insert_doc(
        &tx,
        &NewDoc {
            person_id,
            collection: collection.into(),
            dir: collection.into(),
            title: title.into(),
            date: None,
            tags: String::new(),
            kind: "new".into(),
            source: String::new(),
            hash: String::new(),
            sections: vec![Section { heading: None, text: String::new() }],
            files: vec![],
        },
    )
    .map_err(e)?;
    tx.commit().map_err(e)?;
    Ok(id)
}

/// A whole book written at once, one section per chapter, with its cover (Whisper, 17-11-2026: the
/// Bhakta Bandhav Anthology — only the text: the big PDF stays in its folder, `source`). The same `source`
/// again replaces that book's title, date, chapters and cover, so doing it twice changes nothing.
#[allow(clippy::too_many_arguments)]
pub fn put_book(
    conn: &mut Connection,
    collection: &str,
    dir: &str,
    title: &str,
    date: Option<&str>,
    source: &str,
    sections: Vec<Section>,
    cover: Option<&str>,
) -> Res<i64> {
    if title.trim().is_empty() || source.trim().is_empty() || sections.is_empty() {
        return Err("Faltan el título, el origen o los capítulos".into());
    }
    let cover = match cover {
        Some(p) if !p.is_empty() => {
            let b = std::fs::read(p).map_err(|x| format!("{p}: {x}"))?;
            let name = std::path::Path::new(p).file_name().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default();
            Some((name.clone(), crate::extract::mime_of(&name).to_string(), b))
        }
        _ => None,
    };
    let tx = conn.transaction().map_err(e)?;
    let old: Option<i64> = tx
        .query_row("SELECT id FROM docs WHERE source = ?1 AND deleted IS NULL ORDER BY id LIMIT 1", [source], |r| r.get(0))
        .optional()
        .map_err(e)?;
    let id = match old {
        Some(id) => {
            tx.execute(
                "UPDATE docs SET collection = ?1, dir = ?2, title = ?3, stem = ?4, date = ?5 WHERE id = ?6",
                params![collection, dir, title, title.to_lowercase(), date, id],
            )
            .map_err(e)?;
            write_sections(&tx, id, &sections).map_err(e)?;
            if let Some((name, mime, data)) = &cover {
                tx.execute("DELETE FROM files WHERE doc_id = ?1 AND role = 'cover'", [id]).map_err(e)?;
                tx.execute(
                    "INSERT INTO files(doc_id, role, name, mime, data) VALUES(?1, 'cover', ?2, ?3, ?4)",
                    params![id, name, mime, data],
                )
                .map_err(e)?;
            }
            fts_doc(&tx, id).map_err(e)?;
            id
        }
        None => insert_doc(
            &tx,
            &NewDoc {
                person_id: None,
                collection: collection.into(),
                dir: dir.into(),
                title: title.into(),
                date: date.map(|s| s.to_string()),
                tags: String::new(),
                kind: "md".into(),
                source: source.into(),
                hash: String::new(),
                sections,
                files: cover.map(|(n, m, d)| vec![("cover".to_string(), n, m, d)]).unwrap_or_default(),
            },
        )
        .map_err(e)?,
    };
    tx.commit().map_err(e)?;
    Ok(id)
}

/// Replaces the text of one section. Large new text is split again so the
/// reader and the results keep pointing at small pieces.
pub fn save_section(conn: &mut Connection, doc_id: i64, ordinal: i64, new_text: &str) -> Res<()> {
    let tx = conn.transaction().map_err(e)?;
    put_section(&tx, doc_id, ordinal, new_text, &Base::Any)?;
    tx.commit().map_err(e)
}

/// What the user had in front when he started to edit, to know whether it has changed meanwhile (another window, a
/// script, the AI filling records in…).
pub enum Base<T> {
    /// the caller does not look at it
    Any,
    /// it must still be this
    Was(T),
    /// the user has been told, and wants his own: what there is stays as an earlier version
    Over,
}

impl<T> Base<T> {
    pub fn of(was: Option<T>, over: Option<bool>) -> Self {
        match (was, over) {
            (_, Some(true)) => Base::Over,
            (Some(x), _) => Base::Was(x),
            _ => Base::Any,
        }
    }

    pub(crate) fn over(&self) -> bool {
        matches!(self, Base::Over)
    }
}

/// The answer when what was being edited is not what there is now (the window asks what to do).
pub const STALE: &str = "stale";

/// The text and the title, date… of a document at once: all of it is saved, or nothing.
pub fn save_text(conn: &mut Connection, doc_id: i64, section: Option<(i64, &str)>, base: &Base<String>, meta: Option<&DocMeta>) -> Res<()> {
    let tx = conn.transaction().map_err(e)?;
    if let Some((ordinal, text)) = section {
        put_section(&tx, doc_id, ordinal, text, base)?;
    }
    if let Some(m) = meta {
        put_meta(&tx, doc_id, m)?;
    }
    tx.commit().map_err(e)
}

fn put_section(tx: &Connection, doc_id: i64, ordinal: i64, new_text: &str, base: &Base<String>) -> Res<()> {
    let new_t = new_text.replace("\r\n", "\n");
    keep_doc_version(tx, doc_id, base.over()).map_err(e)?;
    let mut all: Vec<Section> = tx
        .prepare("SELECT heading, text FROM sections WHERE doc_id = ?1 ORDER BY ordinal")
        .map_err(e)?
        .query_map([doc_id], |r| Ok(Section { heading: r.get(0)?, text: r.get(1)? }))
        .map_err(e)?
        .collect::<Result<_, _>>()
        .map_err(e)?;
    let mut i = ordinal as usize;
    if let Base::Was(was) = base {
        let same = |s: &Section| s.text.replace("\r\n", "\n") == was.replace("\r\n", "\n");
        if !all.get(i).is_some_and(same) {
            // the parts before it may have changed: it is looked for by its text, if there is only one like it
            let mut like = all.iter().enumerate().filter(|(_, s)| !s.text.trim().is_empty() && same(s)).map(|(k, _)| k);
            i = match (like.next(), like.next()) {
                (Some(k), None) => k,
                _ => return Err(STALE.into()),
            };
        }
    }
    if i >= all.len() {
        return Err("Sección no encontrada".into());
    }
    if all.len() == 1 {
        all = text::split_sections(&new_t);
    } else if new_t.trim().is_empty() {
        // a part left empty (an entry deleted from it) goes away
        all.remove(i);
    } else {
        let mut pieces = text::split_sections(&new_t);
        if pieces.len() == 1 {
            // keep the heading the contents list shows for this section
            pieces[0].heading = all[i].heading.take();
        }
        all.splice(i..=i, pieces);
    }
    write_sections(tx, doc_id, &all).map_err(e)?;
    tx.execute("UPDATE docs SET modified = datetime('now', 'localtime') WHERE id = ?1", [doc_id]).map_err(e)?;
    Ok(())
}

/// Replaces the text of one section exactly as given: unlike `save_section` it does not cut it again at its
/// headings, so the sections of the text (and their numbers) stay the same. The earlier version is kept.
pub fn set_section_text(conn: &mut Connection, doc_id: i64, ordinal: i64, new_text: &str) -> Res<()> {
    let tx = conn.transaction().map_err(e)?;
    keep_doc_version(&tx, doc_id, false).map_err(e)?;
    let mut all: Vec<Section> = tx
        .prepare("SELECT heading, text FROM sections WHERE doc_id = ?1 ORDER BY ordinal")
        .map_err(e)?
        .query_map([doc_id], |r| Ok(Section { heading: r.get(0)?, text: r.get(1)? }))
        .map_err(e)?
        .collect::<Result<_, _>>()
        .map_err(e)?;
    let Some(sec) = all.get_mut(ordinal as usize) else { return Err("Sección no encontrada".into()) };
    sec.text = new_text.replace("\r\n", "\n");
    write_sections(&tx, doc_id, &all).map_err(e)?;
    tx.execute("UPDATE docs SET modified = datetime('now', 'localtime') WHERE id = ?1", [doc_id]).map_err(e)?;
    tx.commit().map_err(e)
}

/// Where `fragment` (text selected on screen, so without the Markdown marks)
/// is in `full`: from the start of the line of its first word to the end of
/// the line of its last one. Long pieces are found by their first and last
/// words, so that a link or a mark inside does not matter.
fn find_fragment(full: &str, fragment: &str) -> Option<(usize, usize)> {
    let words = |s: &str| -> Vec<(usize, usize, String)> {
        let mut out = Vec::new();
        let mut start = None;
        for (i, c) in s.char_indices().chain(std::iter::once((s.len(), ' '))) {
            match (c.is_alphanumeric(), start) {
                (true, None) => start = Some(i),
                (false, Some(st)) => {
                    out.push((st, i, fold_text(&s[st..i])));
                    start = None;
                }
                _ => {}
            }
        }
        out
    };
    let src = words(full);
    let sel: Vec<String> = words(fragment).into_iter().map(|w| w.2).collect();
    if sel.is_empty() {
        return None;
    }
    let same = |i: usize, part: &[String]| i + part.len() <= src.len() && src[i..i + part.len()].iter().map(|w| &w.2).eq(part.iter());
    // the whole piece, word by word: entries that begin alike ("GOVINDA He was a disciple
    // of…") are not mistaken for one another
    let (first, last) = if let Some(i) = (0..src.len()).find(|&i| same(i, &sel)) {
        (i, i + sel.len() - 1)
    } else {
        // not word for word (a link or a mark inside): by its first and last words, the
        // stretch whose length is closest to the piece's
        let (kh, kt) = (sel.len().min(6), sel.len().min(3));
        let (head, tail) = (&sel[..kh], &sel[sel.len() - kt..]);
        let mut best: Option<(usize, usize, usize)> = None;
        for i in (0..src.len()).filter(|&i| same(i, head)) {
            let from = i + (sel.len() / 2).max(kh).saturating_sub(kt);
            let Some(j) = (from..src.len()).find(|&j| same(j, tail)) else { continue };
            let off = (j + kt - i).abs_diff(sel.len());
            if best.is_none_or(|b| off < b.2) {
                best = Some((i, j + kt - 1, off));
            }
        }
        let (i, j, _) = best?;
        (i, j)
    };
    let start = full[..src[first].0].rfind('\n').map_or(0, |i| i + 1);
    let end = full[src[last].1..].find('\n').map_or(full.len(), |i| src[last].1 + i + 1);
    Some((start, end))
}

/// Takes a piece out of a text and makes it a text of its own for the record
/// `to_person` (a text that tells of several people of the same name). The
/// text keeps its earlier version. Returns the id of the new text.
pub fn move_text(conn: &mut Connection, doc_id: i64, fragment: &str, to_person: i64, title: &str) -> Res<i64> {
    let tx = conn.transaction().map_err(e)?;
    let (collection, dir): (String, String) =
        tx.query_row("SELECT collection, dir FROM docs WHERE id = ?1", [doc_id], |r| Ok((r.get(0)?, r.get(1)?))).map_err(e)?;
    let piece = take_fragment(&tx, doc_id, fragment)?;
    let title = title.trim();
    let id = insert_doc(
        &tx,
        &NewDoc {
            person_id: Some(to_person),
            collection,
            dir,
            title: if title.is_empty() { "Texto".into() } else { title.into() },
            date: None,
            tags: String::new(),
            kind: "new".into(),
            source: String::new(),
            hash: String::new(),
            sections: text::split_sections(&piece),
            files: vec![],
        },
    )
    .map_err(e)?;
    tx.commit().map_err(e)?;
    Ok(id)
}

/// Takes a piece out of a text (its whole lines; the text keeps its earlier
/// version) and gives it back as written: «Crear ficha con este texto», where
/// the piece goes to the notes of a new record.
pub fn cut_text(conn: &mut Connection, doc_id: i64, fragment: &str) -> Res<String> {
    let tx = conn.transaction().map_err(e)?;
    let piece = take_fragment(&tx, doc_id, fragment)?;
    tx.commit().map_err(e)?;
    Ok(piece)
}

fn take_fragment(tx: &rusqlite::Transaction, doc_id: i64, fragment: &str) -> Res<String> {
    let full: String = tx
        .prepare("SELECT text FROM sections WHERE doc_id = ?1 ORDER BY ordinal")
        .map_err(e)?
        .query_map([doc_id], |r| r.get::<_, String>(0))
        .map_err(e)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(e)?
        .iter()
        .map(|t| if t.ends_with('\n') { t.clone() } else { format!("{t}\n") })
        .collect();
    let (a, b) = find_fragment(&full, fragment).ok_or("No se encuentra el trozo seleccionado en el texto")?;
    let piece = full[a..b].trim().to_string();
    let rest = format!("{}{}", &full[..a], &full[b..]);
    if piece.is_empty() {
        return Err("El trozo seleccionado está vacío".into());
    }
    keep_doc_version(tx, doc_id, true).map_err(e)?;
    write_sections(tx, doc_id, &text::split_sections(rest.trim())).map_err(e)?;
    tx.execute("UPDATE docs SET modified = datetime('now', 'localtime') WHERE id = ?1", [doc_id]).map_err(e)?;
    Ok(piece)
}

fn valid_date(d: &str) -> bool {
    let parts: Vec<&str> = d.split('-').collect();
    let num = |s: &str, len: usize| s.len() == len && s.chars().all(|c| c.is_ascii_digit());
    match parts.as_slice() {
        [y] => num(y, 4),
        [y, m] => num(y, 4) && num(m, 2),
        [y, m, dd] => num(y, 4) && num(m, 2) && num(dd, 2),
        _ => false,
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DocMeta {
    pub title: String,
    pub date: String,
    pub collection: String,
    pub person_id: Option<i64>,
}

/// Adds or removes one label of a text (docs.tags, comma separated), e.g. "original" = always open on the PDF.
pub fn set_doc_tag(conn: &Connection, doc_id: i64, tag: &str, on: bool) -> Res<()> {
    let tag = tag.trim();
    if tag.is_empty() || tag.contains(',') {
        return Err("Etiqueta no válida".into());
    }
    let tags: String = conn.query_row("SELECT tags FROM docs WHERE id = ?1", [doc_id], |r| r.get(0)).map_err(e)?;
    let mut list: Vec<&str> = tags.split(',').map(str::trim).filter(|t| !t.is_empty() && !t.eq_ignore_ascii_case(tag)).collect();
    if on {
        list.push(tag);
    }
    conn.execute("UPDATE docs SET tags = ?1 WHERE id = ?2", params![list.join(","), doc_id]).map_err(e)?;
    Ok(())
}

/// The labels of a book that the user has put among the song books, or taken out of them (Whisper, 31-12-2026).
const SONG_BOOK: &str = "cancionero";
const NO_SONG_BOOK: &str = "no-cancionero";
/// What the labels of a text say of that, if they say anything.
pub fn said_songs(tags: &str) -> Option<bool> {
    tags.split(',').find_map(|t| match t.trim() {
        SONG_BOOK => Some(true),
        NO_SONG_BOOK => Some(false),
        _ => None,
    })
}

/// The books are in «Libros/<library>».
const BOOKS: &str = "Libros/";
/// Takes a book to another library, and says whether it is among the song books (`None`: as its folder and its title say).
pub fn place_book(conn: &mut Connection, doc_id: i64, dir: &str, songs: Option<bool>) -> Res<()> {
    let dir = dir.trim();
    if dir.strip_prefix(BOOKS).is_none_or(|name| name.trim().is_empty()) {
        return Err("Librería no válida".into());
    }
    let tx = conn.transaction().map_err(e)?;
    let was: String = tx.query_row("SELECT dir FROM docs WHERE id = ?1", [doc_id], |r| r.get(0)).map_err(e)?;
    if !was.starts_with(BOOKS) {
        return Err("Este texto no es un libro".into());
    }
    set_doc_tag(&tx, doc_id, SONG_BOOK, songs == Some(true))?;
    set_doc_tag(&tx, doc_id, NO_SONG_BOOK, songs == Some(false))?;
    if was != dir {
        tx.execute("UPDATE docs SET dir = ?1 WHERE id = ?2", params![dir, doc_id]).map_err(e)?;
        fts_doc(&tx, doc_id).map_err(e)?;
    }
    tx.commit().map_err(e)
}

pub fn update_doc(conn: &mut Connection, doc_id: i64, m: &DocMeta) -> Res<()> {
    save_text(conn, doc_id, None, &Base::Any, Some(m))
}

fn put_meta(tx: &Connection, doc_id: i64, m: &DocMeta) -> Res<()> {
    let title = m.title.trim();
    let date = m.date.trim();
    if title.is_empty() {
        return Err("El título no puede estar vacío".into());
    }
    if !date.is_empty() && !valid_date(date) {
        return Err("Fecha no válida: usa AAAA, AAAA-MM o AAAA-MM-DD".into());
    }
    let (old_col, old_dir): (String, String) = tx
        .query_row("SELECT collection, dir FROM docs WHERE id = ?1", [doc_id], |r| Ok((r.get(0)?, r.get(1)?)))
        .map_err(e)?;
    let col = m.collection.trim();
    let (col, dir) = if col.is_empty() || col == old_col {
        (old_col, old_dir)
    } else {
        (col.to_string(), col.to_string())
    };
    tx.execute(
        "UPDATE docs SET title = ?1, stem = ?2, date = ?3, person_id = ?4, collection = ?5, dir = ?6,
                modified = datetime('now', 'localtime') WHERE id = ?7",
        params![title, title.to_lowercase(), (!date.is_empty()).then_some(date), m.person_id, col, dir, doc_id],
    )
    .map_err(e)?;
    fts_doc(tx, doc_id).map_err(e)?;
    // the first section is found by the title too
    fts_sections_remove(tx, doc_id).map_err(e)?;
    fts_sections_add(tx, doc_id).map_err(e)
}

/// Renames a collection (or a folder inside it) for all its documents.
pub fn rename_folder(conn: &mut Connection, dir: &str, new_name: &str) -> Res<()> {
    let new_name = new_name.trim().replace('/', "-");
    if new_name.is_empty() {
        return Err("El nombre no puede estar vacío".into());
    }
    let new_dir = match dir.rsplit_once('/') {
        Some((parent, _)) => format!("{parent}/{new_name}"),
        None => new_name.clone(),
    };
    let tx = conn.transaction().map_err(e)?;
    let rows: Vec<(i64, String)> = tx
        .prepare("SELECT id, dir FROM docs WHERE dir = ?1 OR substr(dir, 1, length(?1) + 1) = ?1 || '/'")
        .map_err(e)?
        .query_map([dir], |r| Ok((r.get(0)?, r.get(1)?)))
        .map_err(e)?
        .collect::<Result<_, _>>()
        .map_err(e)?;
    for (id, d) in rows {
        let nd = format!("{new_dir}{}", &d[dir.len()..]);
        let col = nd.split('/').next().unwrap_or(&nd).to_string();
        tx.execute("UPDATE docs SET dir = ?1, collection = ?2 WHERE id = ?3", params![nd, col, id]).map_err(e)?;
        fts_doc(&tx, id).map_err(e)?;
    }
    tx.commit().map_err(e)
}

// ---------------------------------------------------------------- recycle bin

/// Sends every text of a collection (or of a folder inside it) to the
/// recycle bin; returns how many.
pub fn trash_folder(conn: &mut Connection, dir: &str) -> Res<usize> {
    if dir.is_empty() {
        return Err("Carpeta vacía".into());
    }
    let ids: Vec<i64> = conn
        .prepare("SELECT id FROM docs WHERE deleted IS NULL AND (dir = ?1 OR substr(dir, 1, length(?1) + 1) = ?1 || '/')")
        .map_err(e)?
        .query_map([dir], |r| r.get(0))
        .map_err(e)?
        .collect::<Result<_, _>>()
        .map_err(e)?;
    let tx = conn.transaction().map_err(e)?;
    for id in &ids {
        fts_sections_remove(&tx, *id).map_err(e)?;
        tx.execute("DELETE FROM docs_fts WHERE rowid = ?1", [id]).map_err(e)?;
        tx.execute("UPDATE docs SET deleted = datetime('now', 'localtime') WHERE id = ?1", [id]).map_err(e)?;
    }
    tx.commit().map_err(e)?;
    Ok(ids.len())
}

pub fn trash_doc(conn: &mut Connection, doc_id: i64) -> Res<()> {
    let tx = conn.transaction().map_err(e)?;
    fts_sections_remove(&tx, doc_id).map_err(e)?;
    tx.execute("DELETE FROM docs_fts WHERE rowid = ?1", [doc_id]).map_err(e)?;
    tx.execute("UPDATE docs SET deleted = datetime('now', 'localtime') WHERE id = ?1", [doc_id]).map_err(e)?;
    tx.commit().map_err(e)
}

pub fn restore_doc(conn: &mut Connection, doc_id: i64) -> Res<()> {
    let tx = conn.transaction().map_err(e)?;
    tx.execute("UPDATE docs SET deleted = NULL WHERE id = ?1", [doc_id]).map_err(e)?;
    // its person may have been deleted meanwhile
    tx.execute(
        "UPDATE docs SET person_id = NULL WHERE id = ?1 AND person_id NOT IN (SELECT id FROM persons)",
        [doc_id],
    )
    .map_err(e)?;
    fts_doc(&tx, doc_id).map_err(e)?;
    fts_sections_add(&tx, doc_id).map_err(e)?;
    tx.commit().map_err(e)
}

/// Deletes for good (only from the recycle bin).
pub fn purge_docs(conn: &mut Connection, ids: &[i64]) -> Res<()> {
    let tx = conn.transaction().map_err(e)?;
    keep_last_id(&tx, "docs").map_err(e)?;
    for id in ids {
        for t in [
            "sections WHERE doc_id",
            "files WHERE doc_id",
            "bookmarks WHERE doc_id",
            "doc_chapters WHERE doc_id",
            "history WHERE kind = 'doc' AND target",
            "docs WHERE id",
        ] {
            tx.execute(&format!("DELETE FROM {t} = ?1 AND (SELECT deleted FROM docs WHERE id = ?1) IS NOT NULL"), [id])
                .map_err(e)?;
        }
    }
    tx.commit().map_err(e)?;
    let _ = conn.execute_batch("PRAGMA incremental_vacuum;");
    Ok(())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Trashed {
    pub id: i64,
    pub title: String,
    pub collection: String,
    pub person: Option<String>,
    pub deleted: String,
}

pub fn list_trash(conn: &Connection) -> Res<Vec<Trashed>> {
    let mut st = conn
        .prepare(
            "SELECT d.id, d.title, d.collection, p.name, d.deleted FROM docs d
             LEFT JOIN persons p ON p.id = d.person_id WHERE d.deleted IS NOT NULL ORDER BY d.deleted DESC",
        )
        .map_err(e)?;
    let rows = st
        .query_map([], |r| {
            Ok(Trashed { id: r.get(0)?, title: r.get(1)?, collection: r.get(2)?, person: r.get(3)?, deleted: r.get(4)? })
        })
        .map_err(e)?;
    rows.collect::<Result<_, _>>().map_err(e)
}

// ---------------------------------------------------------------- tidying up

/// Titles of old Word files with a stray first byte or in a Balaram font
/// ("ÃTHE ACCEPTANCE…", "Çréla Raghunätha…") are put right (once; new
/// imports are tidied while importing). Returns how many changed.
pub fn tidy_doc_titles(conn: &mut Connection) -> Res<usize> {
    let tx = conn.transaction().map_err(e)?;
    let rows: Vec<(i64, String)> = tx
        .prepare("SELECT id, title FROM docs WHERE kind = 'doc'")
        .map_err(e)?
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?)))
        .map_err(e)?
        .collect::<Result<_, _>>()
        .map_err(e)?;
    let mut changed = 0;
    for (id, title) in rows {
        let new = text::tidy_doc_title(&title);
        if new.is_empty() || new == title {
            continue;
        }
        tx.execute("UPDATE docs SET title = ?1, stem = ?2 WHERE id = ?3", params![new, new.to_lowercase(), id]).map_err(e)?;
        let live: bool = tx.query_row("SELECT deleted IS NULL FROM docs WHERE id = ?1", [id], |r| r.get(0)).map_err(e)?;
        if live {
            fts_doc(&tx, id).map_err(e)?;
            fts_sections_remove(&tx, id).map_err(e)?;
            fts_sections_add(&tx, id).map_err(e)?;
        }
        changed += 1;
    }
    tx.commit().map_err(e)?;
    Ok(changed)
}

/// Works the matching keys of all records out again (after a change in `person_key`).
pub fn refresh_person_keys(conn: &mut Connection) -> Res<()> {
    let tx = conn.transaction().map_err(e)?;
    let rows: Vec<(i64, String)> = tx
        .prepare("SELECT id, name FROM persons")
        .map_err(e)?
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?)))
        .map_err(e)?
        .collect::<Result<_, _>>()
        .map_err(e)?;
    for (id, name) in rows {
        tx.execute("UPDATE persons SET key = ?1 WHERE id = ?2", params![person_key(&name), id]).map_err(e)?;
    }
    tx.commit().map_err(e)
}

/// Says that these records (similar names) are different people: the
/// assistant for repeated records stops proposing them together.
pub fn mark_distinct(conn: &mut Connection, ids: &[i64]) -> Res<()> {
    let tx = conn.transaction().map_err(e)?;
    for (i, &a) in ids.iter().enumerate() {
        for &b in &ids[i + 1..] {
            tx.execute("INSERT OR IGNORE INTO person_distinct(a, b) VALUES(?1, ?2)", params![a.min(b), a.max(b)]).map_err(e)?;
        }
    }
    tx.commit().map_err(e)
}

/// Forgets that two records were called different people (a mistake): they
/// can be proposed as the same person again.
pub fn unmark_distinct(conn: &Connection, a: i64, b: i64) -> Res<()> {
    conn.execute("DELETE FROM person_distinct WHERE a = ?1 AND b = ?2", params![a.min(b), a.max(b)]).map_err(e)?;
    Ok(())
}

pub fn list_distinct(conn: &Connection) -> Res<Vec<(i64, i64)>> {
    let mut st = conn.prepare("SELECT a, b FROM person_distinct").map_err(e)?;
    let rows = st.query_map([], |r| Ok((r.get(0)?, r.get(1)?))).map_err(e)?;
    rows.collect::<Result<_, _>>().map_err(e)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewDoc {
    pub id: i64,
    pub title: String,
    pub collection: String,
    pub kind: String,
    pub size: i64,
    pub person: Option<String>,
    pub has_original: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Review {
    /// texts with (almost) nothing in them
    pub empty: Vec<ReviewDoc>,
    /// titles that are an old file name ("HNC02") or start oddly
    pub odd_titles: Vec<ReviewDoc>,
}

/// What may need a look by hand.
pub fn review(conn: &Connection) -> Res<Review> {
    let mut st = conn
        .prepare(
            "SELECT d.id, d.title, d.collection, d.kind, d.size, p.name,
                    EXISTS(SELECT 1 FROM files f WHERE f.doc_id = d.id AND f.role = 'original')
             FROM docs d LEFT JOIN persons p ON p.id = d.person_id
             WHERE d.deleted IS NULL ORDER BY d.title COLLATE NOCASE",
        )
        .map_err(e)?;
    let all: Vec<ReviewDoc> = st
        .query_map([], |r| {
            Ok(ReviewDoc {
                id: r.get(0)?,
                title: r.get(1)?,
                collection: r.get(2)?,
                kind: r.get(3)?,
                size: r.get(4)?,
                person: r.get(5)?,
                has_original: r.get(6)?,
            })
        })
        .map_err(e)?
        .collect::<Result<_, _>>()
        .map_err(e)?;
    let odd = |t: &str| {
        let dos = t.chars().count() <= 12 && !t.chars().any(|c| c.is_lowercase()) && t.chars().any(|c| c.is_ascii_digit() || c == '~');
        let first = t.chars().next().unwrap_or(' ');
        dos || t.to_lowercase().starts_with("by ") || !(first.is_alphanumeric() || "\"'(¿¡[“«".contains(first))
    };
    let (mut empty, mut odd_titles) = (Vec::new(), Vec::new());
    for d in all {
        if d.size < 50 && d.kind != "new" {
            empty.push(d);
        } else if odd(&d.title) {
            odd_titles.push(d);
        }
    }
    Ok(Review { empty, odd_titles })
}

// ---------------------------------------------------------------- persons

#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(rename_all = "camelCase")]
pub struct PersonFields {
    pub name: String,
    pub aka: String,
    pub appearance: String,
    pub disappearance: String,
    pub place: String,
    pub guru: String,
    pub disciples: String,
    pub works: String,
    pub notes: String,
    /// labels, comma separated (kept in person_tags)
    #[serde(default)]
    pub tags: String,
}

impl PersonFields {
    /// The same record, whatever the spaces at the ends and the order of the labels.
    fn same_as(&self, o: &PersonFields) -> bool {
        let tags = |s: &str| {
            let mut t: Vec<String> = split_tags(s);
            t.sort();
            t
        };
        let all = |f: &PersonFields| {
            [&f.name, &f.aka, &f.appearance, &f.disappearance, &f.place, &f.guru, &f.disciples, &f.works, &f.notes].map(|x| x.trim().replace("\r\n", "\n"))
        };
        all(self) == all(o) && tags(&self.tags) == tags(&o.tags)
    }
}

/// Labels written as "a, b, c": trimmed, without repeats.
fn split_tags(s: &str) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    for t in s.split(',').map(|t| t.trim()).filter(|t| !t.is_empty()) {
        if !out.iter().any(|x| x.to_lowercase() == t.to_lowercase()) {
            out.push(t.to_string());
        }
    }
    out
}

pub fn create_person(tx: &Connection, name: &str) -> rusqlite::Result<i64> {
    let id = new_id(tx, "persons")?;
    tx.prepare_cached("INSERT INTO persons(id, name, key) VALUES(?1, ?2, ?3)")?.execute(params![id, name, person_key(name)])?;
    fts_person(tx, id)?;
    Ok(id)
}

pub fn new_person(conn: &mut Connection, f: &PersonFields) -> Res<i64> {
    let tx = conn.transaction().map_err(e)?;
    let id = create_person(&tx, f.name.trim()).map_err(e)?;
    write_person(&tx, id, f)?;
    tx.commit().map_err(e)?;
    Ok(id)
}

fn write_person(tx: &Connection, id: i64, f: &PersonFields) -> Res<()> {
    let name = f.name.trim();
    if name.is_empty() {
        return Err("El nombre no puede estar vacío".into());
    }
    tx.execute(
        "UPDATE persons SET name = ?1, key = ?2, aka = ?3, appearance = ?4, disappearance = ?5, place = ?6,
                guru = ?7, disciples = ?8, works = ?9, notes = ?10, modified = datetime('now', 'localtime')
         WHERE id = ?11",
        params![
            name, person_key(name), f.aka.trim(), f.appearance.trim(), f.disappearance.trim(), f.place.trim(),
            f.guru.trim(), f.disciples.trim(), f.works.trim(), f.notes.trim(), id
        ],
    )
    .map_err(e)?;
    tx.execute("DELETE FROM person_tags WHERE person_id = ?1", [id]).map_err(e)?;
    for tag in split_tags(&f.tags) {
        tx.execute("INSERT INTO person_tags(person_id, tag) VALUES(?1, ?2)", params![id, tag]).map_err(e)?;
    }
    fts_person(tx, id).map_err(e)?;
    // names are part of the documents' title entries
    let docs: Vec<i64> = tx
        .prepare("SELECT id FROM docs WHERE person_id = ?1")
        .map_err(e)?
        .query_map([id], |r| r.get(0))
        .map_err(e)?
        .collect::<Result<_, _>>()
        .map_err(e)?;
    for d in docs {
        fts_doc(tx, d).map_err(e)?;
    }
    Ok(())
}

pub fn update_person(conn: &mut Connection, id: i64, f: &PersonFields) -> Res<()> {
    edit_person(conn, id, f, &Base::Any)
}

/// Saves a record's fields, if it is still as it was when the user started to edit it (see `Base`).
pub fn edit_person(conn: &mut Connection, id: i64, f: &PersonFields, base: &Base<PersonFields>) -> Res<()> {
    let tx = conn.transaction().map_err(e)?;
    if let Base::Was(was) = base {
        let now = get_fields(&tx, id).optional().map_err(e)?.ok_or("La ficha ya no existe")?;
        if !now.same_as(was) {
            return Err(STALE.into());
        }
    }
    keep_person_version(&tx, id, base.over()).map_err(e)?;
    write_person(&tx, id, f)?;
    tx.commit().map_err(e)
}

pub fn get_fields(tx: &Connection, id: i64) -> rusqlite::Result<PersonFields> {
    tx.query_row(
        "SELECT name, aka, appearance, disappearance, place, guru, disciples, works, notes,
                COALESCE((SELECT group_concat(tag, ', ') FROM person_tags WHERE person_id = ?1), '')
         FROM persons WHERE id = ?1",
        [id],
        |r| {
            Ok(PersonFields {
                name: r.get(0)?,
                aka: r.get(1)?,
                appearance: r.get(2)?,
                disappearance: r.get(3)?,
                place: r.get(4)?,
                guru: r.get(5)?,
                disciples: r.get(6)?,
                works: r.get(7)?,
                notes: r.get(8)?,
                tags: r.get(9)?,
            })
        },
    )
}

/// Gives a label to some records, or takes it away (the "Namesakes" group is
/// a label: records with the same name as others who are other people).
pub fn set_tag(conn: &mut Connection, ids: &[i64], tag: &str, on: bool) -> Res<()> {
    let tag = tag.trim();
    if tag.is_empty() {
        return Ok(());
    }
    let tx = conn.transaction().map_err(e)?;
    for &id in ids {
        tx.execute("DELETE FROM person_tags WHERE person_id = ?1 AND tag = ?2 COLLATE NOCASE", params![id, tag]).map_err(e)?;
        if on {
            tx.execute("INSERT INTO person_tags(person_id, tag) VALUES(?1, ?2)", params![id, tag]).map_err(e)?;
        }
        fts_person(&tx, id).map_err(e)?;
    }
    tx.commit().map_err(e)
}

/// Labels in use, with how many records have each.
pub fn list_tags(conn: &Connection) -> Res<Vec<(String, i64)>> {
    let mut st = conn
        .prepare("SELECT tag, COUNT(*) FROM person_tags GROUP BY tag ORDER BY tag COLLATE NOCASE")
        .map_err(e)?;
    let rows = st.query_map([], |r| Ok((r.get(0)?, r.get(1)?))).map_err(e)?;
    rows.collect::<Result<_, _>>().map_err(e)
}

/// An image file: (file name, mime type, bytes).
pub(crate) fn read_image(path: &std::path::Path) -> Res<(String, &'static str, Vec<u8>)> {
    let ext = path.extension().and_then(|x| x.to_str()).unwrap_or("").to_lowercase();
    let mime = match ext.as_str() {
        "jpg" | "jpeg" => "image/jpeg",
        "png" => "image/png",
        "webp" => "image/webp",
        "gif" => "image/gif",
        "bmp" => "image/bmp",
        "avif" => "image/avif",
        _ => return Err(format!("Formato de imagen no admitido: .{ext}")),
    };
    let data = std::fs::read(path).map_err(e)?;
    if data.len() > 25 * 1024 * 1024 {
        return Err("La imagen es demasiado grande (máx. 25 MB).".into());
    }
    let name = path.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
    Ok((name, mime, data))
}

/// Adds pictures to a record's gallery. Returns how many were added.
pub fn add_person_images(conn: &mut Connection, id: i64, paths: &[String]) -> Res<usize> {
    let tx = conn.transaction().map_err(e)?;
    for p in paths {
        let (name, mime, data) = read_image(std::path::Path::new(p))?;
        tx.execute(
            "INSERT INTO person_images(person_id, name, mime, data) VALUES(?1, ?2, ?3, ?4)",
            params![id, name, mime, data],
        )
        .map_err(e)?;
    }
    tx.execute("UPDATE persons SET modified = datetime('now', 'localtime') WHERE id = ?1", [id]).map_err(e)?;
    tx.commit().map_err(e)?;
    Ok(paths.len())
}

pub fn remove_person_image(conn: &Connection, image_id: i64) -> Res<()> {
    conn.execute("DELETE FROM person_images WHERE id = ?1", [image_id]).map_err(e)?;
    let _ = conn.execute_batch("PRAGMA incremental_vacuum;");
    Ok(())
}

/// Changes the caption of a gallery picture of a record.
pub fn rename_person_image(conn: &Connection, image_id: i64, name: &str) -> Res<()> {
    conn.execute("UPDATE person_images SET name = ?2 WHERE id = ?1", params![image_id, name.trim()]).map_err(e)?;
    Ok(())
}

/// Makes a gallery picture the record's main one (the old main one goes to the gallery).
pub fn image_as_photo(conn: &mut Connection, image_id: i64) -> Res<()> {
    let tx = conn.transaction().map_err(e)?;
    let (pid, mime, data): (i64, String, Vec<u8>) = tx
        .query_row("SELECT person_id, mime, data FROM person_images WHERE id = ?1", [image_id], |r| {
            Ok((r.get(0)?, r.get(1)?, r.get(2)?))
        })
        .map_err(e)?;
    tx.execute(
        "INSERT INTO person_images(person_id, name, mime, data)
         SELECT person_id, 'anterior', mime, data FROM person_photos WHERE person_id = ?1",
        [pid],
    )
    .map_err(e)?;
    tx.execute("INSERT OR REPLACE INTO person_photos(person_id, mime, data) VALUES(?1, ?2, ?3)", params![pid, mime, data])
        .map_err(e)?;
    tx.execute("DELETE FROM person_images WHERE id = ?1", [image_id]).map_err(e)?;
    tx.execute("UPDATE persons SET modified = datetime('now', 'localtime') WHERE id = ?1", [pid]).map_err(e)?;
    tx.commit().map_err(e)
}

/// Picture of a record (see `read_photo`), kept in the database.
pub fn set_person_photo(conn: &Connection, id: i64, (mime, data): (String, Vec<u8>)) -> Res<()> {
    conn.execute(
        "INSERT OR REPLACE INTO person_photos(person_id, mime, data) VALUES (?1, ?2, ?3)",
        params![id, mime, data],
    )
    .map_err(e)?;
    conn.execute("UPDATE persons SET modified = datetime('now', 'localtime') WHERE id = ?1", [id]).map_err(e)?;
    Ok(())
}

/// A text's cover (a book without one shows a generic picture): the chosen image, replacing the one it had (23-11-2026).
pub fn set_doc_cover(conn: &mut Connection, doc_id: i64, path: &std::path::Path) -> Res<()> {
    let (name, mime, data) = read_image(path)?;
    let data = small_cover(&data).filter(|_| mime != "image/gif").unwrap_or(data);
    let tx = conn.transaction().map_err(e)?;
    let exists: Option<i64> = tx.query_row("SELECT id FROM docs WHERE id = ?1 AND deleted IS NULL", [doc_id], |r| r.get(0)).optional().map_err(e)?;
    if exists.is_none() {
        return Err("Texto no encontrado".into());
    }
    tx.execute("DELETE FROM files WHERE doc_id = ?1 AND role = 'cover'", [doc_id]).map_err(e)?;
    let name = std::path::Path::new(&name).file_name().map(|x| x.to_string_lossy().into_owned()).unwrap_or(name);
    tx.execute(
        "INSERT INTO files(doc_id, role, name, mime, data) VALUES(?1, 'cover', ?2, ?3, ?4)",
        params![doc_id, name, if data.starts_with(&[0xFF, 0xD8]) { "image/jpeg" } else { mime }, data],
    )
    .map_err(e)?;
    tx.commit().map_err(e)
}

pub fn remove_person_photo(conn: &Connection, id: i64) -> Res<()> {
    conn.execute("DELETE FROM person_photos WHERE person_id = ?1", [id]).map_err(e)?;
    conn.execute("UPDATE persons SET modified = datetime('now', 'localtime') WHERE id = ?1", [id]).map_err(e)?;
    let _ = conn.execute_batch("PRAGMA incremental_vacuum;");
    Ok(())
}

#[cfg(test)]
mod tests;
