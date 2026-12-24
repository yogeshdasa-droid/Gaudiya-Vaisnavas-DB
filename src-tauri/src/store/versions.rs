//! Earlier versions of texts, records and places (table `history`).

use super::*;

/// A new version is kept only when the last one is older than this (minutes):
/// several saves in one sitting leave one version, the state before them.
const VERSION_GAP_MIN: f64 = 10.0;
/// Versions kept per text / record (the oldest go first).
const VERSIONS_KEPT: i64 = 30;

#[derive(Serialize, Deserialize)]
struct VersionSection {
    heading: Option<String>,
    text: String,
}

/// Keeps the current state of a text or record as a version, before it changes.
pub(crate) fn keep_version(tx: &Connection, kind: &str, target: i64, label: &str, data: &str, always: bool) -> rusqlite::Result<()> {
    let last: Option<(String, f64)> = tx
        .query_row(
            "SELECT data, (julianday('now', 'localtime') - julianday(saved)) * 1440 FROM history
             WHERE kind = ?1 AND target = ?2 ORDER BY id DESC LIMIT 1",
            params![kind, target],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()?;
    if let Some((d, minutes)) = last {
        if d == data || (!always && minutes < VERSION_GAP_MIN) {
            return Ok(());
        }
    }
    tx.execute("INSERT INTO history(kind, target, label, data) VALUES(?1, ?2, ?3, ?4)", params![kind, target, label, data])?;
    tx.execute(
        "DELETE FROM history WHERE kind = ?1 AND target = ?2 AND id NOT IN
           (SELECT id FROM history WHERE kind = ?1 AND target = ?2 ORDER BY id DESC LIMIT ?3)",
        params![kind, target, VERSIONS_KEPT],
    )?;
    Ok(())
}

pub(super) fn keep_doc_version(tx: &Connection, doc_id: i64, always: bool) -> rusqlite::Result<()> {
    let Some(title) = tx.query_row("SELECT title FROM docs WHERE id = ?1", [doc_id], |r| r.get::<_, String>(0)).optional()? else {
        return Ok(());
    };
    let secs: Vec<VersionSection> = tx
        .prepare_cached("SELECT heading, text FROM sections WHERE doc_id = ?1 ORDER BY ordinal")?
        .query_map([doc_id], |r| Ok(VersionSection { heading: r.get(0)?, text: r.get(1)? }))?
        .collect::<Result<_, _>>()?;
    let data = serde_json::to_string(&secs).unwrap_or_default();
    keep_version(tx, "doc", doc_id, &title, &data, always)
}

pub(super) fn keep_person_version(tx: &Connection, id: i64, always: bool) -> rusqlite::Result<()> {
    let Some(f) = get_fields(tx, id).optional()? else { return Ok(()) };
    let data = serde_json::to_string(&f).unwrap_or_default();
    keep_version(tx, "person", id, &f.name, &data, always)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Version {
    pub id: i64,
    pub label: String,
    pub saved: String,
    /// doc: JSON list of {heading, text}; person: JSON of the record's fields
    pub data: String,
}

/// Earlier versions of a text (`kind` = "doc") or a record ("person"), newest first.
pub fn list_versions(conn: &Connection, kind: &str, target: i64) -> Res<Vec<Version>> {
    let mut st = conn
        .prepare("SELECT id, label, saved, data FROM history WHERE kind = ?1 AND target = ?2 ORDER BY id DESC")
        .map_err(e)?;
    let rows = st
        .query_map(params![kind, target], |r| Ok(Version { id: r.get(0)?, label: r.get(1)?, saved: r.get(2)?, data: r.get(3)? }))
        .map_err(e)?;
    rows.collect::<Result<_, _>>().map_err(e)
}

/// Puts an earlier version back. What there is now is kept as a version
/// first, so going back can be undone too.
pub fn restore_version(conn: &mut Connection, id: i64) -> Res<()> {
    let tx = conn.transaction().map_err(e)?;
    let (kind, target, data): (String, i64, String) = tx
        .query_row("SELECT kind, target, data FROM history WHERE id = ?1", [id], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))
        .optional()
        .map_err(e)?
        .ok_or("Esa versión ya no existe")?;
    match kind.as_str() {
        "doc" => {
            let secs: Vec<VersionSection> = serde_json::from_str(&data).map_err(e)?;
            let live: Option<bool> =
                tx.query_row("SELECT deleted IS NULL FROM docs WHERE id = ?1", [target], |r| r.get(0)).optional().map_err(e)?;
            match live {
                None => return Err("El texto ya no existe".into()),
                Some(false) => return Err("El texto está en la papelera: recupéralo primero".into()),
                Some(true) => {}
            }
            keep_doc_version(&tx, target, true).map_err(e)?;
            let sections: Vec<Section> = secs.into_iter().map(|s| Section { heading: s.heading, text: s.text }).collect();
            write_sections(&tx, target, &sections).map_err(e)?;
            tx.execute("UPDATE docs SET modified = datetime('now', 'localtime') WHERE id = ?1", [target]).map_err(e)?;
        }
        "place" => crate::places::restore(&tx, target, &data)?,
        "person" => {
            let f: PersonFields = serde_json::from_str(&data).map_err(e)?;
            if get_fields(&tx, target).optional().map_err(e)?.is_none() {
                return Err("La ficha ya no existe".into());
            }
            keep_person_version(&tx, target, true).map_err(e)?;
            write_person(&tx, target, &f)?;
        }
        _ => return Err("Esa versión no se puede recuperar desde aquí".into()),
    }
    tx.commit().map_err(e)
}

/// How many earlier versions there are and how much they take (bytes).
pub fn versions_size(conn: &Connection) -> Res<(i64, i64)> {
    conn.query_row("SELECT count(*), COALESCE(sum(octet_length(data) + octet_length(label)), 0) FROM history WHERE kind <> 'gone'", [], |r| {
        Ok((r.get(0)?, r.get(1)?))
    })
    .map_err(e)
}

/// Gives the freed space back to the disk. The last step runs inside `alone`
/// (nobody else reading the file: see Readers::alone), or Windows would leave
/// the file as long as it was.
pub fn shrink(conn: &Connection, alone: impl FnOnce(&dyn Fn() -> Res<()>) -> Res<()>) -> Res<()> {
    conn.execute_batch("PRAGMA wal_checkpoint(TRUNCATE); VACUUM;").map_err(e)?;
    // (the file is only cut when something is written in it, and writing what there was already does not count)
    alone(&|| {
        conn.execute_batch(
            "INSERT OR REPLACE INTO meta(key, value) VALUES('shrink', '1'); DELETE FROM meta WHERE key = 'shrink';
             PRAGMA wal_checkpoint(TRUNCATE);",
        )
        .map_err(e)
    })
}

/// Deletes all the earlier versions of texts and records (not the records in the bin); `shrink` then
/// gives the space back. Returns how many were deleted.
pub fn clear_versions(conn: &Connection) -> Res<usize> {
    conn.execute("DELETE FROM history WHERE kind <> 'gone'", []).map_err(e)
}
