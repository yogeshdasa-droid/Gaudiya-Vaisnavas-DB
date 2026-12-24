//! The Guru Paramparā: the tree, the other gurus, the family, and what the records say of them.

use super::*;

/// Where a record goes in the Guru Paramparā: under `parent` (None = first
/// level), before the disciple `before` (None = last).
#[derive(Deserialize, Debug, Clone, Copy)]
pub struct TreePlace {
    pub parent: Option<i64>,
    pub before: Option<i64>,
}

/// How a record in the Guru Paramparā is related to the guru above it.
/// `vani`: śikṣā por vāṇī, from an ācārya never met in life (his words,
/// his books, a vision);
/// `sannyasa` / `vesa`: the renounced order or the bābājī cloth received from him.
/// They are only values of `kind`: no change of DATA_VERSION.
/// `disciple`: the source says «disciple» without saying whether dīkṣā or śikṣā.
pub const TREE_KINDS: &[&str] = &["diksa", "siksa", "disciple", "vani", "sannyasa", "vesa", "associate"];
/// The kinds of the other lines (person_links): the same, and `family`
/// (format 9): `guru_id` is then the relative (father, uncle…) and the note
/// says how («son», «niece»). A family line never writes guru / disciples;
/// it is kept with `set_family`, apart from the gurus of `set_links`.
pub const LINK_KINDS: &[&str] = &["diksa", "siksa", "disciple", "vani", "sannyasa", "vesa", "associate", "family"];

/// The relatives of a record drawn in the tree (format 9): (relative, how:
/// «son», «niece»…). The list replaces the one there was; its other gurus
/// are not touched.
pub fn set_family(conn: &mut Connection, id: i64, relatives: &[(i64, String)]) -> Res<()> {
    let tx = conn.transaction().map_err(e)?;
    let kept: std::collections::HashMap<i64, bool> = {
        let mut st = tx.prepare("SELECT guru_id, disputed FROM person_links WHERE person_id = ?1 AND kind = 'family'").map_err(e)?;
        let rows = st.query_map([id], |r| Ok((r.get(0)?, r.get(1)?))).map_err(e)?;
        rows.collect::<rusqlite::Result<_>>().map_err(e)?
    };
    tx.execute("DELETE FROM person_links WHERE person_id = ?1 AND kind = 'family'", [id]).map_err(e)?;
    for (rel, note) in relatives {
        if *rel == id {
            continue;
        }
        // a relative who is also a guru stays a guru: that line is drawn already
        tx.execute(
            "INSERT OR IGNORE INTO person_links(person_id, guru_id, kind, note, disputed) VALUES(?1, ?2, 'family', ?3, ?4)",
            params![id, rel, note.trim(), kept.get(rel).copied().unwrap_or(false)],
        )
        .map_err(e)?;
    }
    tx.commit().map_err(e)
}

/// The group a record is drawn in (format 9): «Pañca-tattva», «Los seis
/// Gosvāmīs»… ("" = none). Only records in the tree have one.
pub fn set_tree_group(conn: &Connection, ids: &[i64], group: &str) -> Res<usize> {
    let mut n = 0;
    for id in ids {
        n += conn.execute("UPDATE person_tree SET grp = ?2 WHERE person_id = ?1", params![id, group.trim()]).map_err(e)?;
    }
    Ok(n)
}

/// A word on a line and whether the sources disagree (format 9): the line
/// of `id` to its guru in the tree (`guru` None), or to one of its other
/// gurus / relatives (`guru` Some).
pub fn set_line_info(conn: &Connection, id: i64, guru: Option<i64>, note: &str, disputed: bool) -> Res<usize> {
    let n = match guru {
        None => conn.execute("UPDATE person_tree SET note = ?2, disputed = ?3 WHERE person_id = ?1", params![id, note.trim(), disputed]),
        Some(g) => conn.execute(
            "UPDATE person_links SET note = ?3, disputed = ?4 WHERE person_id = ?1 AND guru_id = ?2",
            params![id, g, note.trim(), disputed],
        ),
    }
    .map_err(e)?;
    Ok(n)
}

/// Sets whether a record is the dīkṣā or śikṣā disciple of the guru above
/// it in the tree, or an associate (pārṣada) placed beside him.
pub fn set_tree_kind(conn: &Connection, id: i64, kind: &str) -> Res<()> {
    if !TREE_KINDS.contains(&kind) {
        return Err(format!("Tipo de relación desconocido: {kind}"));
    }
    conn.execute("UPDATE person_tree SET kind = ?2 WHERE person_id = ?1", params![id, kind]).map_err(e)?;
    Ok(())
}

/// The other gurus of a record besides its place in the tree (its śikṣā
/// gurus): the list replaces the one there was. Its own guru in the tree is
/// left out (that line is already drawn).
pub fn set_links(conn: &mut Connection, id: i64, links: &[(i64, String)]) -> Res<()> {
    let tx = conn.transaction().map_err(e)?;
    let parent = tree_parent(&tx, id).map_err(e)?.flatten();
    // the note and «disputed» of a line that stays are kept (format 9)
    let kept: std::collections::HashMap<i64, (String, bool)> = {
        let mut st = tx.prepare("SELECT guru_id, note, disputed FROM person_links WHERE person_id = ?1 AND kind <> 'family'").map_err(e)?;
        let rows = st.query_map([id], |r| Ok((r.get(0)?, (r.get(1)?, r.get(2)?)))).map_err(e)?;
        rows.collect::<rusqlite::Result<_>>().map_err(e)?
    };
    // its relatives (set_family) stay
    tx.execute("DELETE FROM person_links WHERE person_id = ?1 AND kind <> 'family'", [id]).map_err(e)?;
    for (guru, kind) in links {
        if !TREE_KINDS.contains(&kind.as_str()) {
            return Err(format!("Tipo de relación desconocido: {kind}"));
        }
        if *guru == id || Some(*guru) == parent {
            continue;
        }
        let (note, disputed) = kept.get(guru).cloned().unwrap_or_default();
        tx.execute(
            "INSERT OR REPLACE INTO person_links(person_id, guru_id, kind, note, disputed) VALUES(?1, ?2, ?3, ?4, ?5)",
            params![id, guru, kind, note, disputed],
        )
        .map_err(e)?;
    }
    tx.commit().map_err(e)?;
    // a guru not in the tree (Bipin Bihārī for Bhaktivinoda) goes in at the
    // first level, so that his line can be drawn
    for (guru, _) in links {
        if *guru != id && tree_parent(conn, *guru).map_err(e)?.is_none() {
            move_person(conn, *guru, Some(TreePlace { parent: None, before: None }))?;
        }
    }
    Ok(())
}

pub(super) fn tree_parent(tx: &Connection, id: i64) -> rusqlite::Result<Option<Option<i64>>> {
    tx.query_row("SELECT parent_id FROM person_tree WHERE person_id = ?1", [id], |r| r.get(0))
        .optional()
}

pub(super) fn tree_children(tx: &Connection, parent: Option<i64>) -> rusqlite::Result<Vec<i64>> {
    let mut st = tx.prepare_cached("SELECT person_id FROM person_tree WHERE parent_id IS ?1 ORDER BY pos, person_id")?;
    let rows = st.query_map([parent], |r| r.get(0))?;
    rows.collect()
}

pub(super) fn tree_write(tx: &Connection, parent: Option<i64>, ids: &[i64]) -> rusqlite::Result<()> {
    for (pos, id) in ids.iter().enumerate() {
        tx.execute(
            "INSERT INTO person_tree(person_id, parent_id, pos) VALUES(?1, ?2, ?3)
             ON CONFLICT(person_id) DO UPDATE SET parent_id = excluded.parent_id, pos = excluded.pos",
            params![id, parent, pos as i64],
        )?;
    }
    Ok(())
}

/// Takes a record out of the tree; its disciples take its place under its guru.
pub(super) fn tree_remove(tx: &Connection, id: i64) -> rusqlite::Result<()> {
    let Some(parent) = tree_parent(tx, id)? else { return Ok(()) };
    let kids = tree_children(tx, Some(id))?;
    let siblings: Vec<i64> = tree_children(tx, parent)?
        .into_iter()
        .flat_map(|s| if s == id { kids.clone() } else { vec![s] })
        .collect();
    tx.execute("DELETE FROM person_tree WHERE person_id = ?1", [id])?;
    tree_write(tx, parent, &siblings)
}

/// Puts a record (with its disciples) in the Guru Paramparā at `place`, or
/// takes it out (`None`: it goes back to "Other Vaiṣṇavas").
pub fn move_person(conn: &mut Connection, id: i64, place: Option<TreePlace>) -> Res<()> {
    let tx = conn.transaction().map_err(e)?;
    match place {
        None => tree_remove(&tx, id).map_err(e)?,
        Some(TreePlace { parent, before }) => {
            // a guru cannot become the disciple of his own disciple
            let mut up = parent;
            while let Some(p) = up {
                if p == id {
                    return Err("No se puede poner una ficha dentro de sus propios discípulos.".into());
                }
                up = tree_parent(&tx, p).map_err(e)?.flatten();
            }
            if let Some(p) = parent {
                if tree_parent(&tx, p).map_err(e)?.is_none() {
                    return Err("El guru no está en la Guru Paramparā.".into());
                }
            }
            let old = tree_parent(&tx, id).map_err(e)?;
            let mut siblings: Vec<i64> = tree_children(&tx, parent).map_err(e)?.into_iter().filter(|&s| s != id).collect();
            let at = before.and_then(|b| siblings.iter().position(|&s| s == b)).unwrap_or(siblings.len());
            siblings.insert(at, id);
            tree_write(&tx, parent, &siblings).map_err(e)?;
            // under another guru: the word on the old line does not belong to the new one
            if old.is_some() && old != Some(parent) {
                tx.execute("UPDATE person_tree SET note = '', disputed = 0 WHERE person_id = ?1", [id]).map_err(e)?;
            }
        }
    }
    tx.commit().map_err(e)
}

// ---------------------------------------------------------------- guru ↔ disciple in the records

/// The entries of a «guru» / «disciples» field: "A (dīkṣā); B, C".
pub(crate) fn list_entries(field: &str) -> Vec<&str> {
    field.split([';', ',', '\n']).map(str::trim).filter(|s| !s.is_empty()).collect()
}

/// An entry of a list without the relation written after it: "Rūpa
/// Gosvāmī (śikṣā)" → "Rūpa Gosvāmī"; "Govinda (disciple of Śyāmānanda)"
/// stays as it is (those brackets are part of the record's name).
pub(crate) fn without_kind(entry: &str) -> &str {
    let e = entry.trim();
    if let Some((head, last)) = e.strip_suffix(')').and_then(|s| s.rsplit_once('(')) {
        let l = fold_text(last);
        let kinds = ["siksa", "diksa", "vani", "sannyasa", "vesa", "associate", "disciple", "mantra", "instruction"];
        // every word a relation word (or a year): «(Vāṇī Kṛṣṇadāsa)» is part of a name (12-11-2026)
        let filler = ["guru", "gurus", "and", "y", "also", "first", "second", "harinama", "nama", "initiation", "by", "in", "from", "babaji", "bheka"];
        let words: Vec<&str> = l.split([' ', ',', ';']).filter(|w| !w.is_empty()).collect();
        let fits = |w: &&str| kinds.contains(w) || filler.contains(w) || w.chars().any(|c| c.is_ascii_digit());
        if words.len() <= 4 && kinds.iter().any(|k| words.contains(k)) && words.iter().all(fits) && !l.contains(" of ") {
            return head.trim();
        }
    }
    e
}

/// An entry names this record: the whole name (brackets and all) when only
/// that record has it, the same name (notes in brackets apart), or the name
/// the calendar would take for it.
pub(super) fn names_record(entry: &str, id: i64, name: &str, index: &crate::calendar::PersonIndex) -> bool {
    let whole = without_kind(entry);
    if fold_text(whole) == fold_text(name) || fold_text(whole) == fold_text(&in_list(name)) || index.find_whole(whole) == Some(id) {
        return true;
    }
    // another record has exactly this whole name: then it is not this one
    if index.find_whole(whole).is_some() {
        return false;
    }
    let plain: String = entry.split('(').next().unwrap_or(entry).trim().to_string();
    fold_text(&plain) == fold_text(name) || fold_text(&plain) == fold_text(&in_list(name)) || index.find(&plain) == Some(id)
}

/// A name as written in a list field, where a comma would cut it in two:
/// "Nityānanda Prabhu, Śrīla" → "Śrīla Nityānanda Prabhu". A comma inside
/// brackets becomes «·»: "Nābhājī (Nābhādāsa, Nārāyaṇadāsa)" → "Nābhājī
/// (Nābhādāsa · Nārāyaṇadāsa)" (it used to come out turned round).
pub(super) fn in_list(name: &str) -> String {
    if let Some(open) = name.find('(') {
        if name[open..].contains(',') {
            let (a, b) = name.split_at(open);
            return format!("{a}{}", b.replace([',', ';'], " ·")).split_whitespace().collect::<Vec<_>>().join(" ");
        }
    }
    match name.rsplit_once(',') {
        Some((a, b)) => format!("{} {}", b.trim(), a.trim()).replace([',', ';'], " ").split_whitespace().collect::<Vec<_>>().join(" "),
        None => name.to_string(),
    }
}

/// Adds a name to a list field (nothing if it is there already).
pub(super) fn add_entry(field: &str, entry: &str, id: i64, name: &str, index: &crate::calendar::PersonIndex) -> String {
    if list_entries(field).iter().any(|x| names_record(x, id, name, index)) {
        return field.to_string();
    }
    let field = field.trim().trim_end_matches([',', ';']).trim_end();
    if field.is_empty() {
        entry.to_string()
    } else if field.contains(';') {
        format!("{field}; {entry}")
    } else {
        format!("{field}, {entry}")
    }
}

/// Takes a name out of a list field.
pub(super) fn remove_entry(field: &str, id: i64, name: &str, index: &crate::calendar::PersonIndex) -> String {
    let sep = if field.contains(';') { "; " } else { ", " };
    let kept: Vec<&str> = list_entries(field).into_iter().filter(|x| !names_record(x, id, name, index)).collect();
    if kept.len() == list_entries(field).len() {
        return field.to_string();
    }
    kept.join(sep)
}

/// Records whose guru / disciples fields are being changed: each one is read
/// once, changed in memory and written at the end (if it changed).
struct Pending {
    index: crate::calendar::PersonIndex,
    now: HashMap<i64, PersonFields>,
    was: HashMap<i64, (String, String)>,
}

impl Pending {
    fn new(conn: &Connection) -> Res<Self> {
        Ok(Pending { index: crate::calendar::PersonIndex::load(conn).map_err(e)?, now: HashMap::new(), was: HashMap::new() })
    }
    fn take(&mut self, conn: &Connection, id: i64) -> Res<PersonFields> {
        if let Some(f) = self.now.remove(&id) {
            return Ok(f);
        }
        let f = get_fields(conn, id).map_err(e)?;
        self.was.insert(id, (f.guru.clone(), f.disciples.clone()));
        Ok(f)
    }
    fn put(&mut self, id: i64, f: PersonFields) {
        self.now.insert(id, f);
    }
    /// The records that changed, by id.
    fn changed(&self) -> Vec<i64> {
        let mut ids: Vec<i64> = self.now.iter().filter(|(id, f)| self.was[id] != (f.guru.clone(), f.disciples.clone())).map(|(&id, _)| id).collect();
        ids.sort();
        ids
    }
    fn write(&self, conn: &mut Connection) -> Res<usize> {
        let ids = self.changed();
        for id in &ids {
            update_person(conn, *id, &self.now[id])?;
        }
        Ok(ids.len())
    }

    /// `disciple` is the `kind` disciple of `guru` (see `relate`).
    fn relate(&mut self, conn: &Connection, disciple: i64, guru: i64, kind: &str, old_guru: Option<i64>) -> Res<()> {
        if !LINK_KINDS.contains(&kind) {
            return Err(format!("Tipo de relación desconocido: {kind}"));
        }
        if let Some(o) = old_guru.filter(|&o| o != guru && o != disciple) {
            self.unrelate(conn, disciple, o)?;
        }
        if kind == "associate" || kind == "family" || disciple == guru {
            return Ok(());
        }
        let mut d = self.take(conn, disciple)?;
        let mut g = self.take(conn, guru)?;
        let tag = match kind {
            "siksa" => " (śikṣā)",
            "vani" => " (śikṣā through vāṇī)",
            "sannyasa" => " (sannyāsa)",
            "vesa" => " (bābājī veśa)",
            _ => "",
        };
        let label = match kind {
            "diksa" if !d.guru.trim().is_empty() => " (dīkṣā)",
            _ => tag,
        };
        d.guru = add_entry(&d.guru, &format!("{}{label}", in_list(&g.name)), guru, &g.name, &self.index);
        g.disciples = add_entry(&g.disciples, &format!("{}{tag}", in_list(&d.name)), disciple, &d.name, &self.index);
        self.put(disciple, d);
        self.put(guru, g);
        Ok(())
    }

    /// Takes `disciple` out of the disciples of `guru`, and `guru` out of
    /// the gurus of `disciple`.
    fn unrelate(&mut self, conn: &Connection, disciple: i64, guru: i64) -> Res<()> {
        if disciple == guru {
            return Ok(());
        }
        let mut d = self.take(conn, disciple)?;
        let mut g = self.take(conn, guru)?;
        g.disciples = remove_entry(&g.disciples, disciple, &d.name, &self.index);
        d.guru = remove_entry(&d.guru, guru, &g.name, &self.index);
        self.put(disciple, d);
        self.put(guru, g);
        Ok(())
    }
}

/// Writes in both records that `disciple` is the dīkṣā / śikṣā… disciple of
/// `guru` (an associate is not written as disciple), and, with `old_guru`,
/// takes away the earlier guru from both sides. Only the names change; each
/// record keeps its earlier version. Returns how many records changed.
pub fn relate(conn: &mut Connection, disciple: i64, guru: i64, kind: &str, old_guru: Option<i64>) -> Res<usize> {
    let mut p = Pending::new(conn)?;
    p.relate(conn, disciple, guru, kind, old_guru)?;
    p.write(conn)
}

/// Takes the relation between `disciple` and `guru` out of both records
/// (when a record leaves its guru in the tree). Returns how many changed.
pub fn unrelate(conn: &mut Connection, disciple: i64, guru: i64) -> Res<usize> {
    let mut p = Pending::new(conn)?;
    p.unrelate(conn, disciple, guru)?;
    p.write(conn)
}

/// A record that `sync_tree` changes, with the names it adds.
#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct SyncChange {
    pub id: i64,
    pub name: String,
    pub gurus: Vec<String>,
    pub disciples: Vec<String>,
}

/// Writes in the records every relation of the Guru Paramparā (the place in
/// the tree and the other gurus) that is not there yet. Nothing is taken
/// away. With `write` false only tells what would change.
pub fn sync_tree(conn: &mut Connection, write: bool) -> Res<Vec<SyncChange>> {
    let mut pairs: Vec<(i64, i64, String)> = Vec::new();
    {
        let mut st = conn
            .prepare(
                "SELECT person_id, parent_id, kind FROM person_tree WHERE parent_id IS NOT NULL
                 UNION ALL SELECT person_id, guru_id, kind FROM person_links
                 ORDER BY 2, 1",
            )
            .map_err(e)?;
        let rows = st.query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?))).map_err(e)?;
        for row in rows {
            pairs.push(row.map_err(e)?);
        }
    }
    let mut p = Pending::new(conn)?;
    for (d, g, kind) in &pairs {
        p.relate(conn, *d, *g, kind, None)?;
    }
    let added = |before: &str, after: &str| -> Vec<String> {
        let old = list_entries(before);
        list_entries(after).into_iter().filter(|x| !old.contains(x)).map(String::from).collect()
    };
    let out = p
        .changed()
        .into_iter()
        .map(|id| {
            let f = &p.now[&id];
            let (g0, d0) = &p.was[&id];
            SyncChange { id, name: f.name.clone(), gurus: added(g0, &f.guru), disciples: added(d0, &f.disciples) }
        })
        .collect();
    if write {
        p.write(conn)?;
    }
    Ok(out)
}

/// The kind label written after a name in a list ("Rūpa Gosvāmī (śikṣā)"),
/// to be written the same way on the other side.
pub(super) fn kind_label(entry: &str) -> &'static str {
    let l = fold_text(entry.split_once('(').map_or("", |(_, r)| r));
    if l.contains("vani") {
        " (śikṣā through vāṇī)"
    } else if l.contains("siksa") {
        " (śikṣā)"
    } else if l.contains("sannyasa") {
        " (sannyāsa)"
    } else if l.contains("vesa") {
        " (bābājī veśa)"
    } else {
        ""
    }
}

/// What one record says and the other does not ("Guru: Narottama" in
/// Viśvanātha's record, but Narottama does not list him), written in the
/// other one too: the guru gets the disciple, the disciple the guru. One
/// pair at a time (`id` the record that says it, `other` the one that does
/// not): the fields were often written by hand or by the AI and are not
/// always right, so Whisper decides each one. Only the name is added; the
/// record keeps its earlier version.
pub fn complete_back(conn: &mut Connection, id: i64, other: i64) -> Res<Vec<SyncChange>> {
    let issues = crate::check::check(conn).map_err(e)?;
    let mut p = Pending::new(conn)?;
    for i in issues
        .iter()
        .filter(|i| (i.kind == "notBackGuru" || i.kind == "notBackDisciple") && i.id == id && i.other == Some(other) && id != other)
    {
        let me = p.take(conn, i.id)?;
        let mut o = p.take(conn, other)?;
        if i.kind == "notBackGuru" {
            // my record names `other` as guru: `other` gets me as disciple
            let entry = list_entries(&me.guru).into_iter().find(|x| names_record(x, other, &o.name, &p.index)).unwrap_or("");
            o.disciples = add_entry(&o.disciples, &format!("{}{}", in_list(&me.name), kind_label(entry)), i.id, &me.name, &p.index);
        } else {
            let entry = list_entries(&me.disciples).into_iter().find(|x| names_record(x, other, &o.name, &p.index)).unwrap_or("");
            o.guru = add_entry(&o.guru, &format!("{}{}", in_list(&me.name), kind_label(entry)), i.id, &me.name, &p.index);
        }
        p.put(i.id, me);
        p.put(other, o);
    }
    let added = |before: &str, after: &str| -> Vec<String> {
        let old = list_entries(before);
        list_entries(after).into_iter().filter(|x| !old.contains(x)).map(String::from).collect()
    };
    let out = p
        .changed()
        .into_iter()
        .map(|id| {
            let f = &p.now[&id];
            let (g0, d0) = &p.was[&id];
            SyncChange { id, name: f.name.clone(), gurus: added(g0, &f.guru), disciples: added(d0, &f.disciples) }
        })
        .collect();
    p.write(conn)?;
    Ok(out)
}

/// The usual line of the Gauḍīya Guru Paramparā, starting from Śrī Caitanya
/// Mahāprabhu: (name, guru). Each name lists the spellings used in the
/// records; the first one found is taken. Names not found are skipped.
const PARAMPARA: &[(&[&str], &str)] = &[
    (&["Caitanya Mahaprabhu", "Lord Caitanya (Krsna Caitanya)"], ""),
    (&["Nityananda", "Lord Nityananda", "Nityananda Prabhu,Srila"], "Caitanya Mahaprabhu"),
    (&["Jahnava Mata", "Jahnava Devi"], "Nityananda"),
    (&["Virabhadra Gosvami", "Virabhadra"], "Nityananda"),
    (&["Advaita Acarya Prabhu", "Advaita Acarya, Sri"], "Caitanya Mahaprabhu"),
    (&["Gadadhara Pandit Gosvami"], "Caitanya Mahaprabhu"),
    (&["Srivasa Pandita"], "Caitanya Mahaprabhu"),
    (&["Svarupa Damodara", "Swarupa Damodara Goswami"], "Caitanya Mahaprabhu"),
    (&["Ramananda Raya", "Ramananda Rai"], "Caitanya Mahaprabhu"),
    (&["Haridasa Thakur"], "Caitanya Mahaprabhu"),
    (&["Rupa Gosvami", "Rupa Goswami,Srila", "Rupa"], "Caitanya Mahaprabhu"),
    (&["Sanatana Gosvami", "Sanatana"], "Caitanya Mahaprabhu"),
    (&["Raghunatha Bhatta Gosvami"], "Caitanya Mahaprabhu"),
    (&["Raghunatha Dasa Gosvami", "Raghunatha Dasa"], "Rupa Gosvami"),
    (&["Jiva Gosvami"], "Rupa Gosvami"),
    (&["Lokanatha Gosvami"], "Caitanya Mahaprabhu"),
    (&["Krsnadasa Kaviraj Gosvami"], "Raghunatha Dasa Gosvami"),
    (&["Srinivasa Acarya", "Srinivasa Acarya Thakur"], "Jiva Gosvami"),
    (&["Syamananda Prabhu"], "Jiva Gosvami"),
    (&["Narottama Dasa", "Narottama Thakur", "Narottama Dasa Adhikari"], "Krsnadasa Kaviraj Gosvami"),
    (&["Visvanatha Cakravarti", "Visvanatha Cakravarti Thakura"], "Narottama Dasa"),
    (&["Baladeva Vidyabhusana"], "Visvanatha Cakravarti"),
    (&["Jagannatha dasa babaji", "Jagannatha Dasa Babaji Maharaja"], "Baladeva Vidyabhusana"),
    (&["Bhaktivinoda Thakura", "Bhakti Vinod Thakur", "Kedarnath Datta (Bhaktivinoda Thakur)"], "Jagannatha dasa babaji"),
    (&["Gaura Kishora dasa babaji", "Gaurakisora Dasa Babaji", "Gaura Kishora babaji"], "Bhaktivinoda Thakura"),
    (&["Srila Bhakti Siddhanta Sarasvati Gosvami"], "Gaura Kishora dasa babaji"),
    (&["A.C. Bhaktivedanta Swami Prabhupada"], "Srila Bhakti Siddhanta Sarasvati Gosvami"),
    (&["Bhakti Rakshak Shridhar", "Rakshaka Sridhara Maharaja"], "Srila Bhakti Siddhanta Sarasvati Gosvami"),
    (&["Bhakti Pragyana Keshava", "Prajnana Kesava Maharaja"], "Srila Bhakti Siddhanta Sarasvati Gosvami"),
    (&["Bhakti Vedanta Narayana", "Narayana Gosvami Maharaja,Srila Bhaktivedanta"], "Bhakti Pragyana Keshava"),
    (&["Bhakti Vedanta Vamana"], "Bhakti Pragyana Keshava"),
    (&["Bhakti Pramod Puri"], "Srila Bhakti Siddhanta Sarasvati Gosvami"),
    (&["Bhakti Dayita Madhava"], "Srila Bhakti Siddhanta Sarasvati Gosvami"),
    (&["Bhakti Hridoy Bon"], "Srila Bhakti Siddhanta Sarasvati Gosvami"),
];

/// Fills the Guru Paramparā once with the usual line (only if it is empty).
pub fn seed_parampara(conn: &mut Connection) -> Res<usize> {
    let tx = conn.transaction().map_err(e)?;
    let used: i64 = tx.query_row("SELECT COUNT(*) FROM person_tree", [], |r| r.get(0)).map_err(e)?;
    if used > 0 {
        return Ok(0);
    }
    let mut found: Vec<(&str, i64)> = Vec::new();
    for (names, guru) in PARAMPARA {
        let id = names.iter().find_map(|n| {
            tx.query_row("SELECT id FROM persons WHERE name = ?1 COLLATE NOCASE ORDER BY id LIMIT 1", [n], |r| r.get::<_, i64>(0))
                .ok()
        });
        let Some(id) = id else { continue };
        if found.iter().any(|&(_, f)| f == id) {
            continue;
        }
        // the guru may be missing: then the line goes on from his own guru
        let mut g = *guru;
        let parent = loop {
            if g.is_empty() {
                break None;
            }
            if let Some(&(_, pid)) = found.iter().find(|(n, _)| *n == g) {
                break Some(pid);
            }
            g = PARAMPARA.iter().find(|(ns, _)| ns[0] == g).map(|(_, up)| *up).unwrap_or("");
        };
        let mut kids = tree_children(&tx, parent).map_err(e)?;
        kids.push(id);
        tree_write(&tx, parent, &kids).map_err(e)?;
        found.push((names[0], id));
    }
    tx.commit().map_err(e)?;
    Ok(found.len())
}

/// Finds the person whose name (or alternative name) has the same key.
pub fn find_person(tx: &Connection, key: &str) -> rusqlite::Result<Option<i64>> {
    if key.is_empty() {
        return Ok(None);
    }
    if let Some(id) = tx
        .prepare_cached("SELECT id FROM persons WHERE key = ?1 ORDER BY id LIMIT 1")?
        .query_row([key], |r| r.get(0))
        .optional()?
    {
        return Ok(Some(id));
    }
    // alternative names
    let mut st = tx.prepare_cached("SELECT id, aka FROM persons WHERE aka <> ''")?;
    let rows = st.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?)))?;
    for row in rows {
        let (id, aka) = row?;
        if aka.split(',').any(|a| person_key(a) == key) {
            return Ok(Some(id));
        }
    }
    Ok(None)
}
