//! Joining several records of the same person in one, and undoing it.

use super::*;

/// What a merge changes, kept before it (history kind "merge", target = the
/// record that stays) so that it can be undone: the records that go away
/// with everything of theirs, and the tree and links around them.
#[derive(Serialize, Deserialize)]
struct MergeUndo {
    into: i64,
    into_fields: PersonFields,
    into_photo: bool,
    removed: Vec<MergedAway>,
    /// person_tree rows around the records: (person, parent, pos, kind)
    tree: Vec<(i64, Option<i64>, i64, String)>,
    /// person_links rows of the records: (person, guru, kind)
    links: Vec<(i64, i64, String)>,
    /// the places of each record (format 7): (person, place, role)
    #[serde(default)]
    places: Vec<(i64, i64, String)>,
    /// what is written on the lines of the records themselves in `tree` (format 9): (person, group, note, disputed)
    #[serde(default)]
    tree_notes: Vec<(i64, String, String, bool)>,
    /// …and on those of `links` («son», a date, disputed): (person, guru, note, disputed)
    #[serde(default)]
    link_notes: Vec<(i64, i64, String, bool)>,
    /// the library folder of each record that has one
    #[serde(default)]
    folders: Vec<(i64, String)>,
}

#[derive(Serialize, Deserialize)]
struct MergedAway {
    id: i64,
    fields: PersonFields,
    docs: Vec<i64>,
    images: Vec<i64>,
    /// its picture (mime, bytes as hex): kept by the other one or deleted
    photo: Option<(String, String)>,
    distinct: Vec<i64>,
}

pub(super) fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

pub(super) fn unhex(s: &str) -> Vec<u8> {
    (0..s.len() / 2).filter_map(|i| u8::from_str_radix(&s[2 * i..2 * i + 2], 16).ok()).collect()
}

pub(super) fn ids_of(tx: &Connection, sql: &str, id: i64) -> rusqlite::Result<Vec<i64>> {
    let mut st = tx.prepare(sql)?;
    let rows = st.query_map([id], |r| r.get(0))?;
    rows.collect()
}

fn merge_snapshot(tx: &Connection, into: i64, from: &[i64]) -> Res<MergeUndo> {
    let all: Vec<i64> = std::iter::once(into).chain(from.iter().copied().filter(|&o| o != into)).collect();
    let mut removed = Vec::new();
    for &id in &all[1..] {
        let photo: Option<(String, Vec<u8>)> = tx
            .query_row("SELECT mime, data FROM person_photos WHERE person_id = ?1", [id], |r| Ok((r.get(0)?, r.get(1)?)))
            .optional()
            .map_err(e)?;
        removed.push(MergedAway {
            id,
            fields: get_fields(tx, id).map_err(e)?,
            docs: ids_of(tx, "SELECT id FROM docs WHERE person_id = ?1", id).map_err(e)?,
            images: ids_of(tx, "SELECT id FROM person_images WHERE person_id = ?1", id).map_err(e)?,
            photo: photo.map(|(m, d)| (m, hex(&d))),
            distinct: ids_of(tx, "SELECT CASE WHEN a = ?1 THEN b ELSE a END FROM person_distinct WHERE a = ?1 OR b = ?1", id)
                .map_err(e)?,
        });
    }
    // the tree rows of the records, of their disciples and of those beside them
    let (mut tree, mut tree_notes) = (Vec::new(), Vec::new());
    let mut seen = std::collections::HashSet::new();
    for &id in &all {
        let parent = tree_parent(tx, id).map_err(e)?;
        let mut st = tx
            .prepare(
                "SELECT person_id, parent_id, pos, kind, grp, note, disputed FROM person_tree
                 WHERE person_id = ?1 OR parent_id = ?1 OR (?2 AND parent_id IS ?3)",
            )
            .map_err(e)?;
        let rows = st
            .query_map(params![id, parent.is_some(), parent.flatten()], |r| {
                Ok(((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?), (r.get(0)?, r.get(4)?, r.get(5)?, r.get(6)?)))
            })
            .map_err(e)?;
        for row in rows {
            let (row, notes): ((i64, Option<i64>, i64, String), _) = row.map_err(e)?;
            if seen.insert(row.0) {
                // (the others keep their line, with what is written on it)
                if all.contains(&row.0) {
                    tree_notes.push(notes);
                }
                tree.push(row);
            }
        }
    }
    let (mut links, mut link_notes) = (Vec::new(), Vec::new());
    for &id in &all {
        let mut st = tx
            .prepare("SELECT person_id, guru_id, kind, note, disputed FROM person_links WHERE person_id = ?1 OR guru_id = ?1")
            .map_err(e)?;
        let rows = st
            .query_map([id], |r| Ok(((r.get(0)?, r.get(1)?, r.get(2)?), (r.get(0)?, r.get(1)?, r.get(3)?, r.get(4)?))))
            .map_err(e)?;
        for row in rows {
            let (row, notes): ((i64, i64, String), _) = row.map_err(e)?;
            if !links.contains(&row) {
                links.push(row);
                link_notes.push(notes);
            }
        }
    }
    let mut folders = Vec::new();
    for &id in &all {
        folders.extend(crate::library::folder_of(tx, id)?.map(|f| (id, f)));
    }
    let mut places = Vec::new();
    for &id in &all {
        for (place, role) in crate::places::links_of(tx, id).map_err(e)? {
            places.push((id, place, role));
        }
    }
    let into_photo = tx.query_row("SELECT 1 FROM person_photos WHERE person_id = ?1", [into], |_| Ok(())).optional().map_err(e)?.is_some();
    let into_fields = get_fields(tx, into).map_err(e)?;
    Ok(MergeUndo { into, into_fields, into_photo, removed, tree, links, places, tree_notes, link_notes, folders })
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MergeInfo {
    pub id: i64,
    pub saved: String,
    /// the names of the records that went away
    pub names: Vec<String>,
}

/// The merges into a record that can still be undone, newest first.
pub fn list_merges(conn: &Connection, person: i64) -> Res<Vec<MergeInfo>> {
    let mut st = conn
        .prepare("SELECT id, saved, data FROM history WHERE kind = 'merge' AND target = ?1 ORDER BY id DESC")
        .map_err(e)?;
    let rows = st.query_map([person], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?))).map_err(e)?;
    let mut out = Vec::new();
    for row in rows {
        let (id, saved, data) = row.map_err(e)?;
        if let Ok(m) = serde_json::from_str::<MergeUndo>(&data) {
            out.push(MergeInfo { id, saved, names: m.removed.iter().map(|r| r.fields.name.clone()).collect() });
        }
    }
    Ok(out)
}

/// Undoes a merge: the records that went away come back with their ids,
/// texts, pictures, place in the tree and links; the one that stayed goes
/// back to what it was (what it is now is kept as a version).
pub fn undo_merge(conn: &mut Connection, history_id: i64) -> Res<()> {
    let tx = conn.transaction().map_err(e)?;
    let data: String = tx
        .query_row("SELECT data FROM history WHERE id = ?1 AND kind = 'merge'", [history_id], |r| r.get(0))
        .optional()
        .map_err(e)?
        .ok_or("Esa unión ya no se puede deshacer")?;
    let m: MergeUndo = serde_json::from_str(&data).map_err(e)?;
    if get_fields(&tx, m.into).optional().map_err(e)?.is_none() {
        return Err("La ficha que se quedó ya no existe".into());
    }
    for r in &m.removed {
        let taken: bool = tx.query_row("SELECT 1 FROM persons WHERE id = ?1", [r.id], |_| Ok(())).optional().map_err(e)?.is_some();
        if taken {
            return Err(format!("Ya hay otra ficha con el número {}: no se puede deshacer", r.id));
        }
    }
    keep_person_version(&tx, m.into, true).map_err(e)?;
    for r in &m.removed {
        tx.execute("INSERT INTO persons(id, name, key) VALUES(?1, ?2, ?3)", params![r.id, r.fields.name, person_key(&r.fields.name)])
            .map_err(e)?;
        for &d in &r.docs {
            tx.execute("UPDATE docs SET person_id = ?1 WHERE id = ?2 AND person_id = ?3", params![r.id, d, m.into]).map_err(e)?;
        }
        for &i in &r.images {
            tx.execute("UPDATE person_images SET person_id = ?1 WHERE id = ?2", params![r.id, i]).map_err(e)?;
        }
        if let Some((mime, data)) = &r.photo {
            tx.execute("INSERT OR REPLACE INTO person_photos(person_id, mime, data) VALUES(?1, ?2, ?3)", params![r.id, mime, unhex(data)])
                .map_err(e)?;
        }
        for &o in &r.distinct {
            tx.execute("INSERT OR IGNORE INTO person_distinct(a, b) VALUES(?1, ?2)", params![r.id.min(o), r.id.max(o)]).map_err(e)?;
        }
        write_person(&tx, r.id, &r.fields)?;
    }
    // the picture the record that stayed took from another one goes back
    if !m.into_photo && m.removed.iter().any(|r| r.photo.is_some()) {
        tx.execute("DELETE FROM person_photos WHERE person_id = ?1", [m.into]).map_err(e)?;
    }
    // the tree and the links around them, as they were
    let mut ids: Vec<i64> = m.removed.iter().map(|r| r.id).collect();
    ids.push(m.into);
    for &id in &ids {
        if !m.tree.iter().any(|t| t.0 == id) {
            tx.execute("DELETE FROM person_tree WHERE person_id = ?1", [id]).map_err(e)?;
        }
        tx.execute("DELETE FROM person_links WHERE person_id = ?1 OR guru_id = ?1", [id]).map_err(e)?;
    }
    for (person, parent, pos, kind) in &m.tree {
        tx.execute(
            "INSERT INTO person_tree(person_id, parent_id, pos, kind) VALUES(?1, ?2, ?3, ?4)
             ON CONFLICT(person_id) DO UPDATE SET parent_id = excluded.parent_id, pos = excluded.pos, kind = excluded.kind",
            params![person, parent, pos, kind],
        )
        .map_err(e)?;
    }
    for (person, guru, kind) in &m.links {
        tx.execute("INSERT OR IGNORE INTO person_links(person_id, guru_id, kind) VALUES(?1, ?2, ?3)", params![person, guru, kind])
            .map_err(e)?;
    }
    // (a merge saved before 23-12-2026 has none of what follows: what there is stays)
    for (person, group, note, disputed) in &m.tree_notes {
        tx.execute("UPDATE person_tree SET grp = ?2, note = ?3, disputed = ?4 WHERE person_id = ?1", params![person, group, note, disputed])
            .map_err(e)?;
    }
    for (person, guru, note, disputed) in &m.link_notes {
        tx.execute(
            "UPDATE person_links SET note = ?3, disputed = ?4 WHERE person_id = ?1 AND guru_id = ?2",
            params![person, guru, note, disputed],
        )
        .map_err(e)?;
    }
    if !m.folders.is_empty() {
        for &id in &ids {
            crate::library::put_folder(&tx, id, m.folders.iter().find(|x| x.0 == id).map(|x| x.1.as_str())).map_err(e)?;
        }
    }
    // and the places of each one (a merge saved before format 7 has none: left as they are)
    if !m.places.is_empty() {
        for &id in &ids {
            let mine: Vec<(i64, String)> = m.places.iter().filter(|p| p.0 == id).map(|p| (p.1, p.2.clone())).collect();
            crate::places::restore_links(&tx, id, &mine).map_err(e)?;
        }
    }
    write_person(&tx, m.into, &m.into_fields)?;
    tx.execute("DELETE FROM history WHERE id = ?1", [history_id]).map_err(e)?;
    tx.commit().map_err(e)
}

pub fn merge_persons(conn: &mut Connection, into: i64, from: &[i64]) -> Res<()> {
    let tx = conn.transaction().map_err(e)?;
    keep_person_version(&tx, into, true).map_err(e)?;
    // everything needed to undo it
    let undo = merge_snapshot(&tx, into, from)?;
    let names: Vec<&str> = undo.removed.iter().map(|r| r.fields.name.as_str()).collect();
    tx.execute(
        "INSERT INTO history(kind, target, label, data) VALUES('merge', ?1, ?2, ?3)",
        params![into, names.join(", "), serde_json::to_string(&undo).map_err(e)?],
    )
    .map_err(e)?;
    let mut f = get_fields(&tx, into).map_err(e)?;
    for &other in from.iter().filter(|&&o| o != into) {
        let o = get_fields(&tx, other).map_err(e)?;
        if person_key(&o.name) != person_key(&f.name) {
            f.aka = join_list(&f.aka, &o.name);
        }
        f.aka = join_list(&f.aka, &o.aka);
        f.guru = join_list(&f.guru, &o.guru);
        f.disciples = join_list(&f.disciples, &o.disciples);
        f.works = join_list(&f.works, &o.works);
        f.tags = join_list(&f.tags, &o.tags);
        for (mine, theirs) in [
            (&mut f.appearance, &o.appearance),
            (&mut f.disappearance, &o.disappearance),
            (&mut f.place, &o.place),
        ] {
            if mine.trim().is_empty() {
                *mine = theirs.clone();
            }
        }
        f.notes = join_text(&f.notes, &o.notes);
        tx.execute("UPDATE docs SET person_id = ?1 WHERE person_id = ?2", params![into, other]).map_err(e)?;
        // the picture of a merged record is kept only if this one has none
        tx.execute("UPDATE OR IGNORE person_photos SET person_id = ?1 WHERE person_id = ?2", params![into, other])
            .map_err(e)?;
        tx.execute("DELETE FROM person_photos WHERE person_id = ?1", [other]).map_err(e)?;
        // in the Guru Paramparā the record that stays takes the place of the
        // merged one if it has none; otherwise the merged one just leaves it
        if tree_parent(&tx, into).map_err(e)?.is_none() {
            tx.execute("UPDATE person_tree SET person_id = ?1 WHERE person_id = ?2", params![into, other]).map_err(e)?;
            tx.execute("UPDATE person_tree SET parent_id = ?1 WHERE parent_id = ?2", params![into, other]).map_err(e)?;
        } else {
            tree_remove(&tx, other).map_err(e)?;
        }
        tx.execute("UPDATE person_images SET person_id = ?1 WHERE person_id = ?2", params![into, other]).map_err(e)?;
        tx.execute("DELETE FROM person_tags WHERE person_id = ?1", [other]).map_err(e)?;
        tx.execute("DELETE FROM person_distinct WHERE a = ?1 OR b = ?1", [other]).map_err(e)?;
        // the other gurus of the merged record (and its disciples' links to it) pass to this one
        tx.execute("UPDATE OR IGNORE person_links SET person_id = ?1 WHERE person_id = ?2", params![into, other]).map_err(e)?;
        tx.execute("UPDATE OR IGNORE person_links SET guru_id = ?1 WHERE guru_id = ?2", params![into, other]).map_err(e)?;
        tx.execute("DELETE FROM person_links WHERE person_id = ?1 OR guru_id = ?1 OR person_id = guru_id", [other]).map_err(e)?;
        crate::places::merge(&tx, into, other).map_err(e)?;
        // and its library folder, if this one has none
        if let (Some(folder), None) = (crate::library::folder_of(&tx, other)?, crate::library::folder_of(&tx, into)?) {
            crate::library::put_folder(&tx, into, Some(&folder)).map_err(e)?;
        }
        crate::library::put_folder(&tx, other, None).map_err(e)?;
        tx.execute("DELETE FROM history WHERE kind = 'person' AND target = ?1", [other]).map_err(e)?;
        keep_last_id(&tx, "persons").map_err(e)?;
        tx.execute("DELETE FROM persons WHERE id = ?1", [other]).map_err(e)?;
        tx.execute("DELETE FROM persons_fts WHERE rowid = ?1", [other]).map_err(e)?;
    }
    write_person(&tx, into, &f)?;
    tx.commit().map_err(e)
}
