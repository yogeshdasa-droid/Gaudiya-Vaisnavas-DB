//! The bookmarks point at a part of a text by its number. When the text is written again (a part added, cut in two or
//! deleted) each one goes with the part it was on.

use super::*;

/// Moves the bookmarks of a text to where their part is in `new` (called before the parts are written again).
pub(super) fn follow(tx: &Connection, doc_id: i64, new: &[Section]) -> rusqlite::Result<()> {
    let marks: Vec<(i64, i64)> = tx
        .prepare_cached("SELECT id, ordinal FROM bookmarks WHERE doc_id = ?1")?
        .query_map([doc_id], |r| Ok((r.get(0)?, r.get(1)?)))?
        .collect::<Result<_, _>>()?;
    if marks.is_empty() || new.is_empty() {
        return Ok(());
    }
    let old: Vec<Section> = tx
        .prepare_cached("SELECT heading, text FROM sections WHERE doc_id = ?1 ORDER BY ordinal")?
        .query_map([doc_id], |r| Ok(Section { heading: r.get(0)?, text: r.get(1)? }))?
        .collect::<Result<_, _>>()?;
    for (id, ordinal) in marks {
        let to = where_now(&old, new, ordinal.max(0) as usize);
        if to as i64 != ordinal {
            tx.execute("UPDATE bookmarks SET ordinal = ?2, heading = ?3 WHERE id = ?1", params![id, to as i64, new[to].heading])?;
        }
    }
    Ok(())
}

/// Where the part `i` of `old` is in `new`.
fn where_now(old: &[Section], new: &[Section], i: usize) -> usize {
    let last = new.len() - 1;
    if i >= old.len() {
        return i.min(last);
    }
    let same = |a: &Section, b: &Section| a.heading == b.heading && a.text == b.text;
    let start = old.iter().zip(new).take_while(|(a, b)| same(a, b)).count();
    if i < start {
        return i;
    }
    let room = old.len().min(new.len()) - start;
    let end = old.iter().rev().zip(new.iter().rev()).take(room).take_while(|(a, b)| same(a, b)).count();
    if i >= old.len() - end {
        return i + new.len() - old.len();
    }
    // among the parts that changed: the same text, the same heading, the same first line; or else the same place
    let changed = start..new.len() - end;
    if changed.is_empty() {
        return start.min(last);
    }
    let near = |found: &dyn Fn(&Section) -> bool| changed.clone().filter(|&k| found(&new[k])).min_by_key(|&k| k.abs_diff(i));
    let was = &old[i];
    let line = was.text.lines().map(str::trim).find(|l| !l.is_empty()).unwrap_or("");
    near(&|s| s.text == was.text)
        .or_else(|| near(&|s| s.heading.is_some() && s.heading == was.heading))
        .or_else(|| near(&|s| !line.is_empty() && s.text.contains(line)))
        .unwrap_or_else(|| i.min(changed.end - 1))
}
