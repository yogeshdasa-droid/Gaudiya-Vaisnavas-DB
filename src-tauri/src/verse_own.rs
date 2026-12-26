//! The translations of verses that the user writes (Whisper, 25-12-2026: «si hay un edit la puedo poner yo cuando la encuentre»).
//! The index of verses is made again from the texts of the library: they are kept apart from it (table `verse_own`), and a verse
//! finds its own by its letters, in any of the spellings that the books have of it.

use crate::verse_index::{letters, same_verse};
use rusqlite::{params, Connection, OptionalExtension, Row};
use serde::Serialize;

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Own {
    pub text: String,
    /// where it was taken from, if it was said
    pub source: String,
}

/// The row of a verse: `id`, in the index; `verse` and `reference`, as they are shown.
fn row_of(conn: &Connection, id: Option<i64>, verse: &str, reference: Option<&str>) -> rusqlite::Result<Option<(i64, Own)>> {
    // (almost always there is none)
    if !conn.prepare_cached("SELECT 1 FROM verse_own LIMIT 1")?.exists([])? {
        return Ok(None);
    }
    let read = |r: &Row| Ok((r.get(0)?, Own { text: r.get(1)?, source: r.get(2)? }));
    let f = letters(verse);
    if let Some(own) = conn.prepare_cached("SELECT id, translation, source FROM verse_own WHERE letters = ?1")?.query_row([&f], read).optional()? {
        return Ok(Some(own));
    }
    // (the index was made again, and shows it as another text writes it)
    if let Some(id) = id.filter(|i| *i > 0) {
        let own = conn
            .prepare_cached("SELECT o.id, o.translation, o.source FROM verse_index v JOIN verse_own o ON instr('|' || v.keys || '|', '|' || o.letters || '|') > 0 WHERE v.id = ?1 ORDER BY o.id")?
            .query_row([id], read)
            .optional()?;
        if own.is_some() {
            return Ok(own);
        }
    }
    let Some(reference) = reference else { return Ok(None) };
    let mut st = conn.prepare_cached("SELECT id, translation, source, letters FROM verse_own WHERE reference = ?1 ORDER BY id")?;
    let mut rows = st.query([reference])?;
    while let Some(r) = rows.next()? {
        if same_verse(&r.get::<_, String>(3)?, &f) {
            return Ok(Some(read(r)?));
        }
    }
    Ok(None)
}

pub fn of(conn: &Connection, id: Option<i64>, verse: &str, reference: Option<&str>) -> rusqlite::Result<Option<Own>> {
    Ok(row_of(conn, id, verse, reference)?.map(|x| x.1))
}

/// Writes it, in the place of the one it had. Empty: it is taken away.
pub fn set(conn: &Connection, id: Option<i64>, verse: &str, reference: Option<&str>, text: &str, source: &str) -> rusqlite::Result<()> {
    let (text, source) = (text.trim(), source.trim());
    let there = row_of(conn, id, verse, reference)?.map(|x| x.0);
    match there {
        Some(row) if text.is_empty() => conn.execute("DELETE FROM verse_own WHERE id = ?1", [row])?,
        Some(row) => conn.execute("UPDATE verse_own SET translation = ?2, source = ?3, modified = datetime('now', 'localtime') WHERE id = ?1", params![row, text, source])?,
        None if text.is_empty() => 0,
        None => conn.execute("INSERT INTO verse_own(verse, letters, reference, translation, source) VALUES (?1, ?2, ?3, ?4, ?5)", params![verse.trim(), letters(verse), reference, text, source])?,
    };
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    const VERSE: &str = "aṣṭau prokṣya dig-aṅganā ghana-rasaiḥ patrāṅkurāṇāṁ śriyā\nkurvan mañju latā-bharasya ca sadā rāmāvalī-maṇḍanam";

    /// It is written, changed and taken away; the verse with its words cut in another way is the same one, and another verse is not.
    #[test]
    fn written_changed_and_taken_away() {
        let conn = Connection::open_in_memory().unwrap();
        crate::db::init(&conn).unwrap();
        let read = |v: &str, r: Option<&str>| of(&conn, None, v, r).unwrap();
        assert_eq!(read(VERSE, None), None);
        set(&conn, None, VERSE, Some("Lalita-mādhava 1.2"), "  We offer our obeisances. ", "").unwrap();
        assert_eq!(read(&VERSE.replace("mañju latā", "mañjulatā"), None), Some(Own { text: "We offer our obeisances.".into(), source: String::new() }));
        // (with some letters changed, by its reference; and another verse with that reference has none)
        let other = VERSE.replace("sadā", "tadā");
        assert_eq!((read(&other, None), read(&other, Some("Lalita-mādhava 1.2")).is_some()), (None, true));
        assert_eq!(read("yaḥ pīne hṛdi bhānujām atula-bhāṁ candrākṛtiṁ cojjvalāṁ", Some("Lalita-mādhava 1.2")), None);
        set(&conn, None, &other, Some("Lalita-mādhava 1.2"), "Reverencias.", "Un libro").unwrap();
        assert_eq!(read(VERSE, None), Some(Own { text: "Reverencias.".into(), source: "Un libro".into() }));
        assert_eq!(conn.query_row("SELECT count(*) FROM verse_own", [], |r| r.get::<_, i64>(0)).unwrap(), 1);
        set(&conn, None, VERSE, None, " ", "").unwrap();
        assert_eq!(read(VERSE, None), None);
    }

    /// The index, made again, shows the verse as another text writes it: it is still its own.
    #[test]
    fn it_goes_with_the_verse_in_the_index() {
        let conn = Connection::open_in_memory().unwrap();
        crate::db::init(&conn).unwrap();
        conn.execute_batch("CREATE TABLE verse_index(id INTEGER PRIMARY KEY, keys TEXT NOT NULL)").unwrap();
        set(&conn, None, VERSE, None, "Traducción", "").unwrap();
        conn.execute("INSERT INTO verse_index VALUES (7, ?1), (8, 'otroverso')", [format!("otramanera|{}", letters(VERSE))]).unwrap();
        assert!(of(&conn, Some(7), "otra manera", None).unwrap().is_some() && of(&conn, Some(8), "otro verso", None).unwrap().is_none());
    }
}
