//! Changes to the whole library: old notes tidied, find and replace, taking up less space, one text per record.

use super::*;

pub(super) fn join_list(a: &str, b: &str) -> String {
    let mut items: Vec<String> = a.split(',').map(|s| s.trim().to_string()).filter(|s| !s.is_empty()).collect();
    for s in b.split(',').map(str::trim).filter(|s| !s.is_empty()) {
        if !items.iter().any(|x| x.eq_ignore_ascii_case(s)) {
            items.push(s.to_string());
        }
    }
    items.join(", ")
}

pub(super) fn join_text(a: &str, b: &str) -> String {
    match (a.trim().is_empty(), b.trim().is_empty()) {
        (_, true) => a.to_string(),
        (true, false) => b.to_string(),
        _ if a.contains(b.trim()) => a.to_string(),
        _ => format!("{a}\n\n{b}"),
    }
}

/// Joins `from` into `into`: documents move over, empty fields are filled
/// and the other name is kept as an alternative name.
/// Removes the Obsidian callout marks ("> [!example] NAME", "> ") from the
/// imported notes (once; new imports are cleaned while importing).
/// Returns how many texts changed.
pub fn clean_callouts(conn: &mut Connection) -> Res<usize> {
    let tx = conn.transaction().map_err(e)?;
    let ids: Vec<i64> = tx
        .prepare("SELECT id FROM docs WHERE kind = 'md'")
        .map_err(e)?
        .query_map([], |r| r.get(0))
        .map_err(e)?
        .collect::<Result<_, _>>()
        .map_err(e)?;
    let mut changed = 0;
    for id in ids {
        let old: Vec<Section> = tx
            .prepare_cached("SELECT heading, text FROM sections WHERE doc_id = ?1 ORDER BY ordinal")
            .map_err(e)?
            .query_map([id], |r| Ok(Section { heading: r.get(0)?, text: r.get(1)? }))
            .map_err(e)?
            .collect::<Result<_, _>>()
            .map_err(e)?;
        if !old.iter().any(|s| s.text.contains('>')) {
            continue;
        }
        let new: Vec<Section> =
            old.iter().map(|s| Section { heading: s.heading.clone(), text: text::strip_callouts(&s.text) }).collect();
        if new.iter().zip(&old).all(|(n, o)| n.text == o.text) {
            continue;
        }
        write_sections(&tx, id, &new).map_err(e)?;
        changed += 1;
    }
    tx.commit().map_err(e)?;
    Ok(changed)
}

#[derive(Serialize, Default, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Replaced {
    pub total: usize,
    pub texts: usize,
    pub titles: usize,
    pub persons: usize,
    /// the copy of the database made first
    pub backup: String,
}

/// `text` after the replacement; `n` counts the changes.
pub(super) fn replaced(r: &crate::replace::Replacer, text: &str, n: &mut usize) -> String {
    match r.apply(text) {
        Some((t, k)) => {
            *n += k;
            t
        }
        None => text.to_string(),
    }
}

/// Find and replace over the library (see `replace.rs`). The state before is
/// kept as a version of each text and record changed, so each one can also
/// be undone on its own.
pub fn replace_all(
    conn: &mut Connection,
    r: &crate::replace::Replacer,
    scope: crate::replace::Scope,
    progress: impl Fn(usize, usize),
) -> Res<Replaced> {
    let tx = conn.transaction().map_err(e)?;
    let mut done = Replaced::default();
    let ids: Vec<i64> = tx
        .prepare("SELECT id FROM docs WHERE deleted IS NULL ORDER BY id")
        .map_err(e)?
        .query_map([], |r| r.get(0))
        .map_err(e)?
        .collect::<Result<_, _>>()
        .map_err(e)?;
    let pids: Vec<i64> = if scope.persons {
        tx.prepare("SELECT id FROM persons").map_err(e)?.query_map([], |r| r.get(0)).map_err(e)?.collect::<Result<_, _>>().map_err(e)?
    } else {
        vec![]
    };
    let total = ids.len() + pids.len();
    for (i, &id) in ids.iter().enumerate() {
        if i % 50 == 0 {
            progress(i, total);
        }
        if scope.titles {
            let title: String = tx.query_row("SELECT title FROM docs WHERE id = ?1", [id], |r| r.get(0)).map_err(e)?;
            if let Some((t, n)) = r.apply(&title).filter(|(t, _)| !t.trim().is_empty()) {
                keep_doc_version(&tx, id, true).map_err(e)?;
                tx.execute("UPDATE docs SET title = ?1, stem = ?2 WHERE id = ?3", params![t, t.to_lowercase(), id])
                    .map_err(e)?;
                fts_doc(&tx, id).map_err(e)?;
                fts_sections_remove(&tx, id).map_err(e)?;
                fts_sections_add(&tx, id).map_err(e)?;
                done.titles += 1;
                done.total += n;
            }
        }
        if scope.texts {
            let old: Vec<Section> = tx
                .prepare_cached("SELECT heading, text FROM sections WHERE doc_id = ?1 ORDER BY ordinal")
                .map_err(e)?
                .query_map([id], |r| Ok(Section { heading: r.get(0)?, text: r.get(1)? }))
                .map_err(e)?
                .collect::<Result<_, _>>()
                .map_err(e)?;
            let mut n = 0;
            let new: Vec<Section> = old
                .iter()
                .map(|s| Section {
                    heading: s.heading.as_ref().map(|h| replaced(r, h, &mut n)),
                    text: replaced(r, &s.text, &mut n),
                })
                .collect();
            if n > 0 {
                keep_doc_version(&tx, id, true).map_err(e)?;
                write_sections(&tx, id, &new).map_err(e)?;
                tx.execute("UPDATE docs SET modified = datetime('now', 'localtime') WHERE id = ?1", [id]).map_err(e)?;
                done.texts += 1;
                done.total += n;
            }
        }
    }
    for (i, &id) in pids.iter().enumerate() {
        if i % 50 == 0 {
            progress(ids.len() + i, total);
        }
        let f = get_fields(&tx, id).map_err(e)?;
        let mut n = 0;
        let mut ch = |s: &String| replaced(r, s, &mut n);
        let new = PersonFields {
            name: ch(&f.name),
            aka: ch(&f.aka),
            appearance: ch(&f.appearance),
            disappearance: ch(&f.disappearance),
            place: ch(&f.place),
            guru: ch(&f.guru),
            disciples: ch(&f.disciples),
            works: ch(&f.works),
            notes: ch(&f.notes),
            tags: f.tags.clone(),
        };
        if n > 0 && !new.name.trim().is_empty() {
            keep_person_version(&tx, id, true).map_err(e)?;
            write_person(&tx, id, &new)?;
            done.persons += 1;
            done.total += n;
        }
    }
    tx.commit().map_err(e)?;
    progress(total, total);
    Ok(done)
}

/// What "take less space" does (Ajustes › Copias de seguridad).
#[derive(Deserialize, Clone, Copy)]
#[serde(rename_all = "camelCase")]
pub struct Slim {
    /// cover images made small
    pub covers: bool,
    /// the text of the PDFs as plain notes (Markdown)
    pub pdf_text: bool,
    /// the original PDFs taken out (not those without text: scanned)
    pub originals: bool,
}

#[derive(Serialize, Default, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Slimmed {
    pub covers: usize,
    pub converted: usize,
    pub originals: usize,
    /// size of the database before and after, bytes
    pub before: u64,
    pub after: u64,
    pub backup: String,
}

/// Largest side of a cover after `slim_library`.
const COVER_SIDE: u32 = 480;

pub(super) fn small_cover(data: &[u8]) -> Option<Vec<u8>> {
    let img = image::load_from_memory(data).ok()?;
    let small = img.thumbnail(COVER_SIDE, COVER_SIDE).to_rgb8();
    let mut out = Vec::new();
    image::codecs::jpeg::JpegEncoder::new_with_quality(&mut out, 82).encode_image(&small).ok()?;
    (out.len() < data.len()).then_some(out)
}

/// Is this picture a page of writing (the first page of a PDF, a scan) and not a portrait? White paper, hardly any
/// colour, and line after line of dark marks with white between them (24-12-2026: 112 of the 251 photos were one, taken
/// from the cover of a text when the versions of a record were joined). A page with a coloured picture in it is left.
pub(super) fn looks_like_page(data: &[u8]) -> bool {
    let Ok(img) = image::load_from_memory(data) else { return false };
    let img = img.to_rgb8();
    let (w, h) = img.dimensions();
    if w < 200 || h < 200 {
        return false;
    }
    let (across, down) = ((w / 300).max(1) as usize, (h / 700).max(1) as usize);
    let (mut seen, mut white, mut coloured) = (0u32, 0u32, 0u32);
    let (mut lines, mut in_line) = (0, false);
    for y in (0..h).step_by(down) {
        let (mut n, mut dark) = (0u32, 0u32);
        for x in (0..w).step_by(across) {
            let p = img.get_pixel(x, y).0;
            let (lo, hi) = (p.iter().min().copied().unwrap_or(0), p.iter().max().copied().unwrap_or(0));
            n += 1;
            white += u32::from(lo > 215);
            coloured += u32::from(hi - lo > 60);
            dark += u32::from(hi < 140);
        }
        seen += n;
        let inked = dark * 50 > n; // more than 2 %
        lines += i32::from(inked && !in_line);
        in_line = inked;
    }
    let upright = h * 10 >= w * 11;
    let written = if upright { lines >= 8 || (lines >= 2 && white * 100 > seen * 94) } else { lines >= 14 };
    written && white * 100 > seen * 70 && coloured * 100 < seen * 2
}

/// The records whose photo is a page of writing: it goes to their pictures, and they show their initials again.
pub fn pages_to_gallery(conn: &mut Connection) -> Res<usize> {
    let tx = conn.transaction().map_err(e)?;
    let ids = ids_of(&tx, "SELECT person_id FROM person_photos WHERE length(data) > ?1", 0).map_err(e)?;
    let mut moved = 0;
    for id in ids {
        let data: Vec<u8> = tx.query_row("SELECT data FROM person_photos WHERE person_id = ?1", [id], |r| r.get(0)).map_err(e)?;
        if !looks_like_page(&data) {
            continue;
        }
        tx.execute(
            "INSERT INTO person_images(person_id, name, mime, data) SELECT person_id, 'página', mime, data FROM person_photos WHERE person_id = ?1",
            [id],
        )
        .map_err(e)?;
        tx.execute("DELETE FROM person_photos WHERE person_id = ?1", [id]).map_err(e)?;
        moved += 1;
    }
    tx.commit().map_err(e)?;
    Ok(moved)
}

/// A record's or a place's photo bigger than this (bytes) is made smaller: a scanned PNG of 18 MB had to be
/// read whole each time its record was seen, even for its small picture in the list.
pub(super) const BIG_PHOTO: usize = 1536 * 1024;
/// …to this side: more than the window shows.
const PHOTO_SIDE: u32 = 1800;

/// A photo of a reasonable size, and its type. As it is if it is not big, or if it cannot be made smaller
/// (a format that is not read here, a GIF that moves, a drawing with see-through parts).
pub(super) fn fit_photo(mime: &str, data: Vec<u8>) -> (String, Vec<u8>) {
    let small = (data.len() > BIG_PHOTO && mime != "image/gif")
        .then(|| image::load_from_memory(&data).ok())
        .flatten()
        .filter(|img| !img.color().has_alpha() || img.to_rgba8().pixels().all(|p| p.0[3] == 255))
        .and_then(|img| {
            let img = if img.width().max(img.height()) > PHOTO_SIDE {
                img.resize(PHOTO_SIDE, PHOTO_SIDE, image::imageops::FilterType::CatmullRom)
            } else {
                img
            };
            let mut out = Vec::new();
            image::codecs::jpeg::JpegEncoder::new_with_quality(&mut out, 90).encode_image(&img.to_rgb8()).ok()?;
            (out.len() < data.len()).then_some(out)
        });
    match small {
        Some(x) => ("image/jpeg".into(), x),
        None => (mime.into(), data),
    }
}

/// The photo for a record or a place from a file.
pub(crate) fn read_photo(path: &std::path::Path) -> Res<(String, Vec<u8>)> {
    let (_, mime, data) = read_image(path)?;
    Ok(fit_photo(mime, data))
}

/// Makes the library take less space. The PDF texts keep their earlier
/// version (undo); covers and originals are only in the backup made before.
/// `shrink` then gives the space back.
pub fn slim_library(conn: &mut Connection, what: Slim, progress: impl Fn(usize, usize)) -> Res<Slimmed> {
    let mut done = Slimmed::default();
    let tx = conn.transaction().map_err(e)?;
    if what.covers {
        let ids: Vec<i64> = tx
            .prepare("SELECT id FROM files WHERE role = 'cover'")
            .map_err(e)?
            .query_map([], |r| r.get(0))
            .map_err(e)?
            .collect::<Result<_, _>>()
            .map_err(e)?;
        for (i, id) in ids.iter().enumerate() {
            if i % 20 == 0 {
                progress(i, ids.len());
            }
            let data: Vec<u8> = tx.query_row("SELECT data FROM files WHERE id = ?1", [id], |r| r.get(0)).map_err(e)?;
            if let Some(small) = small_cover(&data) {
                tx.execute("UPDATE files SET data = ?1, mime = 'image/jpeg', name = 'cover.jpg' WHERE id = ?2", params![small, id])
                    .map_err(e)?;
                done.covers += 1;
            }
        }
        // and the very big photos of records and places
        for (table, key) in [("person_photos", "person_id"), ("place_photos", "place_id")] {
            let ids = ids_of(&tx, &format!("SELECT {key} FROM {table} WHERE length(data) > ?1"), BIG_PHOTO as i64).map_err(e)?;
            for id in ids {
                let (mime, data): (String, Vec<u8>) = tx
                    .query_row(&format!("SELECT mime, data FROM {table} WHERE {key} = ?1"), [id], |r| Ok((r.get(0)?, r.get(1)?)))
                    .map_err(e)?;
                let before = data.len();
                let (mime, data) = fit_photo(&mime, data);
                if data.len() < before {
                    tx.execute(&format!("UPDATE {table} SET mime = ?2, data = ?3 WHERE {key} = ?1"), params![id, mime, data]).map_err(e)?;
                    done.covers += 1;
                }
            }
        }
    }
    // texts of PDFs that have one (the scanned ones keep everything)
    let pdfs: Vec<i64> = tx
        .prepare("SELECT id FROM docs WHERE kind = 'pdf' AND deleted IS NULL AND size >= 200")
        .map_err(e)?
        .query_map([], |r| r.get(0))
        .map_err(e)?
        .collect::<Result<_, _>>()
        .map_err(e)?;
    if what.pdf_text {
        for (i, &id) in pdfs.iter().enumerate() {
            if i % 20 == 0 {
                progress(i, pdfs.len());
            }
            let text: String = tx
                .query_row("SELECT group_concat(text, char(10) || char(10)) FROM (SELECT text FROM sections WHERE doc_id = ?1 ORDER BY ordinal)", [id], |r| {
                    r.get::<_, Option<String>>(0)
                })
                .map_err(e)?
                .unwrap_or_default();
            let md = crate::extract::pdf_markdown(&text);
            if md.trim().is_empty() {
                continue;
            }
            keep_doc_version(&tx, id, true).map_err(e)?;
            write_sections(&tx, id, &text::split_sections(&md)).map_err(e)?;
            tx.execute("UPDATE docs SET kind = 'md', modified = datetime('now', 'localtime') WHERE id = ?1", [id]).map_err(e)?;
            done.converted += 1;
        }
    }
    if what.originals {
        // texts in the recycle bin keep theirs, as do PDFs without text
        done.originals = tx
            .execute(
                "DELETE FROM files WHERE role = 'original' AND lower(name) LIKE '%.pdf'
                   AND doc_id IN (SELECT id FROM docs WHERE deleted IS NULL AND size >= 200)",
                [],
            )
            .map_err(e)?;
    }
    tx.commit().map_err(e)?;
    Ok(done)
}

#[derive(Serialize, Default, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Joined {
    /// records that now have one text
    pub persons: usize,
    /// texts joined (now in the recycle bin)
    pub docs: usize,
    /// texts left out because another one already says the same
    pub repeated: usize,
    pub backup: String,
}

/// Collection of the texts made by `join_person_texts`.
pub const JOINED_COLLECTION: &str = "Fichas";

/// Words only, for telling whether two texts say the same.
pub(super) fn bare(text: &str) -> String {
    crate::fold::fold_text(text)
}

/// One text per record: the texts of each record with two or more (all
/// records, or only `only`) become one Markdown text named after the record,
/// each former text a part with its title as heading (the contents list goes
/// from one to the next). PDFs become plain text; a text whose words are
/// already in another part is left out. The former texts go to the recycle
/// bin (they can be restored); their bookmarks follow; a cover becomes the
/// record's picture if it has none. `order`: doc ids in the order the
/// person put them (dragged in the record): those go first, in that order.
/// The texts of the «Gaṇoddeśa» and «Vraja-Nitya-līlā» collections are never joined: they have their own
/// button in the record.
pub fn join_person_texts(conn: &mut Connection, only: Option<i64>, order: &[i64], progress: impl Fn(usize, usize)) -> Res<Joined> {
    let mut done = Joined::default();
    let tx = conn.transaction().map_err(e)?;
    let persons: Vec<(i64, String)> = tx
        .prepare(
            "SELECT p.id, p.name FROM persons p
             WHERE (?1 IS NULL OR p.id = ?1)
               AND (SELECT COUNT(*) FROM docs d WHERE d.person_id = p.id AND d.deleted IS NULL AND d.collection NOT IN ('Gaṇoddeśa', 'Vraja-Nitya-līlā')) >= 2",
        )
        .map_err(e)?
        .query_map([only], |r| Ok((r.get(0)?, r.get(1)?)))
        .map_err(e)?
        .collect::<Result<_, _>>()
        .map_err(e)?;
    for (i, (pid, name)) in persons.iter().enumerate() {
        if i % 10 == 0 {
            progress(i, persons.len());
        }
        // the notes first (they were written as biographies), then Goswami
        // Grantha, then the books
        let docs: Vec<(i64, String, String, String, bool)> = tx
            .prepare(
                "SELECT id, title, kind, tags, collection = ?2 FROM docs WHERE person_id = ?1 AND deleted IS NULL AND collection NOT IN ('Gaṇoddeśa', 'Vraja-Nitya-līlā')
                 ORDER BY collection = ?2 DESC,
                          CASE WHEN kind IN ('md', 'new', 'txt') AND collection <> 'Calibre' THEN 0
                               WHEN kind IN ('doc', 'docx') THEN 1 ELSE 2 END,
                          title COLLATE NOCASE",
            )
            .map_err(e)?
            .query_map(params![pid, JOINED_COLLECTION], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?)))
            .map_err(e)?
            .collect::<Result<_, _>>()
            .map_err(e)?;
        let mut docs = docs;
        // the order chosen by hand wins (stable: the rest keep theirs, after)
        docs.sort_by_key(|d| order.iter().position(|&o| o == d.0).unwrap_or(usize::MAX));
        let mut sections: Vec<Section> = Vec::new();
        let mut kept: Vec<String> = Vec::new();
        // (former text, ordinal where its part starts)
        let mut starts: Vec<(i64, i64)> = Vec::new();
        let mut tags: Vec<String> = Vec::new();
        for (did, title, kind, dtags, joined) in &docs {
            let text: String = tx
                .query_row(
                    "SELECT group_concat(text, char(10) || char(10)) FROM (SELECT text FROM sections WHERE doc_id = ?1 ORDER BY ordinal)",
                    [did],
                    |r| r.get::<_, Option<String>>(0),
                )
                .map_err(e)?
                .unwrap_or_default();
            let text = if kind == "pdf" { crate::extract::pdf_markdown(&text) } else { text.trim().to_string() };
            let words = bare(&text);
            if words.is_empty() || kept.iter().any(|k| k.contains(&words)) {
                done.repeated += 1;
                starts.push((*did, sections.len().saturating_sub(1) as i64));
                continue;
            }
            kept.push(words);
            for t in dtags.split(',').map(str::trim).filter(|t| !t.is_empty()) {
                if !tags.iter().any(|x| x.eq_ignore_ascii_case(t)) {
                    tags.push(t.to_string());
                }
            }
            starts.push((*did, sections.len() as i64));
            if *joined {
                // joined before: its parts stay as they are
                let old: Vec<Section> = tx
                    .prepare("SELECT heading, text FROM sections WHERE doc_id = ?1 ORDER BY ordinal")
                    .map_err(e)?
                    .query_map([did], |r| Ok(Section { heading: r.get(0)?, text: r.get(1)? }))
                    .map_err(e)?
                    .collect::<Result<_, _>>()
                    .map_err(e)?;
                sections.extend(old);
                continue;
            }
            let mut part = text::split_sections(&format!("# {title}\n\n{text}"));
            // the contents list names each piece after its part ("v.1 · 2"),
            // unless the piece starts with a heading of its own
            for (k, s) in part.iter_mut().enumerate() {
                let own = s.text.trim_start().starts_with('#');
                if k == 0 || !own {
                    s.heading = Some(if k == 0 { title.clone() } else { format!("{title} · {}", k + 1) });
                }
            }
            sections.extend(part);
        }
        if sections.is_empty() {
            continue;
        }
        let new_id = insert_doc(
            &tx,
            &NewDoc {
                person_id: Some(*pid),
                collection: JOINED_COLLECTION.into(),
                dir: JOINED_COLLECTION.into(),
                title: name.clone(),
                date: None,
                tags: tags.join(","),
                kind: "md".into(),
                source: String::new(),
                hash: String::new(),
                sections,
                files: vec![],
            },
        )
        .map_err(e)?;
        // the record keeps a picture: the first cover, if it has none
        let has_photo: bool =
            tx.query_row("SELECT EXISTS(SELECT 1 FROM person_photos WHERE person_id = ?1)", [pid], |r| r.get(0)).map_err(e)?;
        if !has_photo {
            let covers = ids_of(
                &tx,
                "SELECT f.id FROM files f JOIN docs d ON d.id = f.doc_id
                 WHERE d.person_id = ?1 AND d.deleted IS NULL AND f.role = 'cover' ORDER BY d.title",
                *pid,
            )
            .map_err(e)?;
            for cover in covers {
                let (mime, data): (String, Vec<u8>) =
                    tx.query_row("SELECT mime, data FROM files WHERE id = ?1", [cover], |r| Ok((r.get(0)?, r.get(1)?))).map_err(e)?;
                if !looks_like_page(&data) {
                    tx.execute("INSERT OR IGNORE INTO person_photos(person_id, mime, data) VALUES(?1, ?2, ?3)", params![pid, mime, data])
                        .map_err(e)?;
                    break;
                }
            }
        }
        for (did, start) in starts {
            tx.execute("UPDATE bookmarks SET doc_id = ?1, ordinal = ?2 WHERE doc_id = ?3", params![new_id, start, did])
                .map_err(e)?;
            fts_sections_remove(&tx, did).map_err(e)?;
            tx.execute("DELETE FROM docs_fts WHERE rowid = ?1", [did]).map_err(e)?;
            tx.execute("UPDATE docs SET deleted = datetime('now', 'localtime') WHERE id = ?1", [did]).map_err(e)?;
            done.docs += 1;
        }
        done.persons += 1;
    }
    tx.commit().map_err(e)?;
    progress(persons.len(), persons.len());
    Ok(done)
}
