//! The records in the bin (24-12-2026): a record deleted by mistake comes back with its number, its texts, pictures,
//! gurus, disciples, places and earlier versions. What has to be put back around it is kept in `history` (kind "gone",
//! target = its number); its pictures and versions stay where they are, under its number, which is never given to
//! another record. Emptying the bin deletes all of it for good.

use super::*;

/// A line of the tree: the guru (None: first level), its place among his disciples, and what is written on it.
#[derive(Serialize, Deserialize)]
struct TreeRow {
    guru: Option<i64>,
    pos: i64,
    kind: String,
    group: String,
    note: String,
    disputed: bool,
}

/// A line to another guru or relative.
#[derive(Serialize, Deserialize)]
struct LinkRow {
    person: i64,
    guru: i64,
    kind: String,
    note: String,
    disputed: bool,
}

#[derive(Serialize, Deserialize)]
struct Gone {
    fields: PersonFields,
    created: String,
    docs: Vec<i64>,
    tree: Option<TreeRow>,
    /// its disciples in the tree: they went up to its guru
    disciples: Vec<i64>,
    links: Vec<LinkRow>,
    /// (place, role)
    places: Vec<(i64, String)>,
    distinct: Vec<i64>,
    folder: Option<String>,
}

fn snapshot(tx: &Connection, id: i64) -> Res<Gone> {
    let fields = get_fields(tx, id).optional().map_err(e)?.ok_or("La ficha ya no existe")?;
    let tree = tx
        .query_row("SELECT parent_id, pos, kind, grp, note, disputed FROM person_tree WHERE person_id = ?1", [id], |r| {
            Ok(TreeRow { guru: r.get(0)?, pos: r.get(1)?, kind: r.get(2)?, group: r.get(3)?, note: r.get(4)?, disputed: r.get(5)? })
        })
        .optional()
        .map_err(e)?;
    let links = tx
        .prepare("SELECT person_id, guru_id, kind, note, disputed FROM person_links WHERE person_id = ?1 OR guru_id = ?1")
        .map_err(e)?
        .query_map([id], |r| Ok(LinkRow { person: r.get(0)?, guru: r.get(1)?, kind: r.get(2)?, note: r.get(3)?, disputed: r.get(4)? }))
        .map_err(e)?
        .collect::<Result<_, _>>()
        .map_err(e)?;
    Ok(Gone {
        fields,
        created: tx.query_row("SELECT created FROM persons WHERE id = ?1", [id], |r| r.get(0)).map_err(e)?,
        docs: ids_of(tx, "SELECT id FROM docs WHERE person_id = ?1", id).map_err(e)?,
        tree,
        disciples: tree_children(tx, Some(id)).map_err(e)?,
        links,
        places: crate::places::links_of(tx, id).map_err(e)?,
        distinct: ids_of(tx, "SELECT CASE WHEN a = ?1 THEN b ELSE a END FROM person_distinct WHERE a = ?1 OR b = ?1", id).map_err(e)?,
        folder: crate::library::folder_of(tx, id)?,
    })
}

/// Puts a record in the bin. Its texts stay in the library, without a person.
pub fn delete_person(conn: &mut Connection, id: i64) -> Res<()> {
    let tx = conn.transaction().map_err(e)?;
    let gone = snapshot(&tx, id)?;
    tx.execute("DELETE FROM history WHERE kind = 'gone' AND target = ?1", [id]).map_err(e)?;
    tx.execute(
        "INSERT INTO history(kind, target, label, data) VALUES('gone', ?1, ?2, ?3)",
        params![id, gone.fields.name, serde_json::to_string(&gone).map_err(e)?],
    )
    .map_err(e)?;
    tx.execute("UPDATE docs SET person_id = NULL WHERE person_id = ?1", [id]).map_err(e)?;
    tree_remove(&tx, id).map_err(e)?;
    tx.execute("DELETE FROM person_tags WHERE person_id = ?1", [id]).map_err(e)?;
    tx.execute("DELETE FROM person_distinct WHERE a = ?1 OR b = ?1", [id]).map_err(e)?;
    tx.execute("DELETE FROM person_links WHERE person_id = ?1 OR guru_id = ?1", [id]).map_err(e)?;
    crate::places::forget_person(&tx, id).map_err(e)?;
    crate::library::put_folder(&tx, id, None).map_err(e)?;
    keep_last_id(&tx, "persons").map_err(e)?;
    tx.execute("DELETE FROM persons WHERE id = ?1", [id]).map_err(e)?;
    tx.execute("DELETE FROM persons_fts WHERE rowid = ?1", [id]).map_err(e)?;
    for d in gone.docs {
        fts_doc(&tx, d).map_err(e)?;
    }
    tx.commit().map_err(e)
}

fn read_gone(tx: &Connection, id: i64) -> Res<Option<Gone>> {
    let data: Option<String> = tx
        .query_row("SELECT data FROM history WHERE kind = 'gone' AND target = ?1 ORDER BY id DESC LIMIT 1", [id], |r| r.get(0))
        .optional()
        .map_err(e)?;
    data.map(|d| serde_json::from_str(&d).map_err(e)).transpose()
}

/// Brings a record back from the bin. What has been changed meanwhile is respected: a text given to somebody else stays
/// with him, and so does a disciple moved to another place.
pub fn restore_person(conn: &mut Connection, id: i64) -> Res<()> {
    let tx = conn.transaction().map_err(e)?;
    let gone = read_gone(&tx, id)?.ok_or("Esa ficha ya no está en la papelera")?;
    if get_fields(&tx, id).optional().map_err(e)?.is_some() {
        return Err(format!("Ya hay otra ficha con el número {id}"));
    }
    let name = gone.fields.name.trim();
    tx.execute("INSERT INTO persons(id, name, key, created) VALUES(?1, ?2, ?3, ?4)", params![id, name, person_key(name), gone.created])
        .map_err(e)?;
    for d in &gone.docs {
        tx.execute("UPDATE docs SET person_id = ?1 WHERE id = ?2 AND person_id IS NULL", params![id, d]).map_err(e)?;
    }
    if let Some(t) = &gone.tree {
        // under its guru; if he has been deleted too, under the guru above him
        let mut guru = t.guru;
        for _ in 0..200 {
            let Some(g) = guru else { break };
            if tree_parent(&tx, g).map_err(e)?.is_some() {
                break;
            }
            guru = read_gone(&tx, g)?.and_then(|x| x.tree).and_then(|x| x.guru);
        }
        let mut row = tree_children(&tx, guru).map_err(e)?;
        // its disciples come back under it, if they are still where they were left
        let mine: Vec<i64> = gone.disciples.iter().copied().filter(|d| row.contains(d)).collect();
        let at = mine.iter().filter_map(|d| row.iter().position(|x| x == d)).min().unwrap_or(t.pos.max(0) as usize);
        row.retain(|x| !mine.contains(x));
        row.insert(at.min(row.len()), id);
        tree_write(&tx, guru, &row).map_err(e)?;
        tree_write(&tx, Some(id), &mine).map_err(e)?;
        tx.execute(
            "UPDATE person_tree SET kind = ?2, grp = ?3, note = ?4, disputed = ?5 WHERE person_id = ?1",
            params![id, t.kind, t.group, t.note, t.disputed],
        )
        .map_err(e)?;
    }
    for l in &gone.links {
        tx.execute(
            "INSERT OR IGNORE INTO person_links(person_id, guru_id, kind, note, disputed)
             SELECT ?1, ?2, ?3, ?4, ?5 WHERE EXISTS(SELECT 1 FROM persons WHERE id = ?1) AND EXISTS(SELECT 1 FROM persons WHERE id = ?2)",
            params![l.person, l.guru, l.kind, l.note, l.disputed],
        )
        .map_err(e)?;
    }
    for &o in &gone.distinct {
        tx.execute(
            "INSERT OR IGNORE INTO person_distinct(a, b) SELECT ?1, ?2 WHERE EXISTS(SELECT 1 FROM persons WHERE id = ?3)",
            params![id.min(o), id.max(o), o],
        )
        .map_err(e)?;
    }
    crate::places::restore_links(&tx, id, &gone.places).map_err(e)?;
    crate::library::put_folder(&tx, id, gone.folder.as_deref()).map_err(e)?;
    write_person(&tx, id, &gone.fields)?;
    tx.execute("DELETE FROM history WHERE kind = 'gone' AND target = ?1", [id]).map_err(e)?;
    tx.commit().map_err(e)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GonePerson {
    /// the record's number
    pub id: i64,
    pub name: String,
    pub deleted: String,
}

/// The records in the bin, the last one deleted first.
pub fn list_gone(conn: &Connection) -> Res<Vec<GonePerson>> {
    let mut st = conn.prepare("SELECT target, label, saved FROM history WHERE kind = 'gone' ORDER BY id DESC").map_err(e)?;
    let rows = st.query_map([], |r| Ok(GonePerson { id: r.get(0)?, name: r.get(1)?, deleted: r.get(2)? })).map_err(e)?;
    rows.collect::<Result<_, _>>().map_err(e)
}

/// Deletes records for good (only those in the bin), with their pictures and earlier versions.
pub fn purge_persons(conn: &mut Connection, ids: &[i64]) -> Res<()> {
    let tx = conn.transaction().map_err(e)?;
    for id in ids {
        let there: bool = tx.query_row("SELECT EXISTS(SELECT 1 FROM persons WHERE id = ?1)", [id], |r| r.get(0)).map_err(e)?;
        if there || read_gone(&tx, *id)?.is_none() {
            continue;
        }
        for t in [
            "person_photos WHERE person_id",
            "person_images WHERE person_id",
            "history WHERE kind IN ('person', 'merge', 'gone') AND target",
        ] {
            tx.execute(&format!("DELETE FROM {t} = ?1"), [id]).map_err(e)?;
        }
    }
    tx.commit().map_err(e)?;
    let _ = conn.execute_batch("PRAGMA incremental_vacuum;");
    Ok(())
}
