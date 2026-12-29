//! The books that are made of verses and are not one work: the Śrī Ślokāmṛtam, by its chapters and topics, and the Śrī
//! Gauḍīya-gīti-guccha, by its songs (Whisper, 26-12-2026: «tienen muchos versos, también deberían estar en Versos»); and the
//! other song books of the library («sí, pon las canciones de esos cancioneros una a una», «haz lo mismo con los demás»). They
//! are texts of the library like any other (scripts/datos/versos/slokamrta.mjs, giti-guccha.mjs, cancioneros.mjs and
//! mas-cancioneros.mjs make them): «Versos» reads them as they are, in the order of the book, and each verse opens its page in
//! the index. The Gauḍīya Kaṇṭhahāra (kanthahara.mjs) goes by topics too, and «Temas» puts it and the Ślokāmṛtam together
//! (src/themes.ts): `topics` is what each section speaks of, and `quoting`, the texts of the library that quote its verses.

use crate::verse_index::{letters, part_in, same_verse};
use regex::Regex;
use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;
use std::sync::LazyLock;

/// Where each of them comes from (`docs.source`), how it is called, and whether it is of songs. In this order a song that
/// several have is that of the first one («Canciones»: src/songs.ts): the best editions go before the others.
const SETS: [(&str, &str, bool); 26] = [
    ("narayana:2177", "Śrī Ślokāmṛtam", false),
    ("narayana:2191", "Śrī Gauḍīya-gīti-guccha", true),
    ("calibre:1234", "Gauḍīya Kaṇṭhahāra", false),
    ("calibre:615", "Songs of the Vaiṣṇava Ācāryas", true),
    ("calibre:2608", "Śaraṇāgati", true),
    ("calibre:1529", "Prārthanā", true),
    ("calibre:611", "Hindī Bhajanas", true),
    ("calibre:2157", "Daily Kīrtana Handbook", true),
    ("calibre:646", "Gītāvalī · Daśaratha-suta dāsa", true),
    ("calibre:2003", "Gītāvalī · Kuśakratha dāsa", true),
    ("calibre:1996", "Śrī Nāmāṣṭaka", true),
    ("calibre:2007", "Kalyāṇa-kalpataru", true),
    ("calibre:3063", "Gīta-mālā", true),
    ("calibre:2599", "Kirtan Guide", true),
    ("calibre:1954", "Kīrtanīyaḥ Sadā Hariḥ", true),
    ("calibre:1771", "Śrī Kīrtanāmṛtam Bindu", true),
    ("calibre:612", "Ācāryas’ Songs Glorifying Lord Gaurāṅga", true),
    ("calibre:634", "Padāvalī · Govinda dāsa Kavirāja", true),
    ("calibre:647", "Songs by Narottama dāsa Ṭhākura", true),
    ("calibre:1277", "Songs by Bhaktisiddhānta Sarasvatī Ṭhākura", true),
    ("calibre:587", "Songs by Rūpa Gosvāmī", true),
    ("calibre:2721", "Śrī Gaurāṅga Stavāmṛta", true),
    ("calibre:618", "Rādhā-Giridhārī-gītāvataṁsa", true),
    ("calibre:621", "Śrī Kṛṣṇa-kīrtana", true),
    ("calibre:629", "Śrī Gauḍīya-gīti-guccha (español)", true),
    // (songs that no book of the library has: each one says the page it comes from)
    ("web:songs", "Songs from the web", true),
];
/// Those of them that were typed without the signs of Sanskrit, all or in what they say of a stanza, and what comes from the
/// web: they do not go before the other books of the library.
const PLAIN: [&str; 9] = ["calibre:1234", "calibre:2007", "calibre:3063", "calibre:647", "calibre:1277", "calibre:587", "calibre:618", "calibre:621", "web:songs"];

pub fn is_one(source: &str) -> bool {
    SETS.iter().any(|s| s.0 == source)
}

/// Those that have each verse, or each stanza, by itself. The Gauḍīya Kaṇṭhahāra has whole passages («CC Madhya 21.66-74»): what
/// it has in a row are not one verse, and the ones that the other books have do not go with it.
pub fn one_by_one(source: &str) -> bool {
    is_one(source) && source != "calibre:1234"
}

/// The two whose edition goes before the others: what it says beside a verse is what is shown.
pub fn is_first(source: &str) -> bool {
    SETS[..2].iter().any(|s| s.0 == source)
}

/// Those that are written with all their signs.
pub fn is_good(source: &str) -> bool {
    is_one(source) && !PLAIN.contains(&source)
}

/// The stotras that are one work wherever they are, and whose stanzas are known by their number (of the others there are
/// several with the same name: the Rādhikāṣṭakas, the Govardhanāṣṭakas…).
const STOTRAS: [(&str, &str); 11] = [
    ("gurvastakam", "Gurvaṣṭaka"),
    ("kesavacaryastakam", "Keśavācāryāṣṭaka"),
    ("sadgosvamyastakam", "Ṣaḍ-gosvāmy-aṣṭaka"),
    ("sacitanayastakam", "Śacī-tanayāṣṭaka"),
    ("radhakrpakataksastavaraja", "Rādhā-kṛpā-kaṭākṣa-stava-rāja"),
    ("nandanandanastakam", "Nanda-nandanāṣṭaka"),
    ("damodarastakam", "Dāmodarāṣṭaka"),
    ("madhurastakam", "Madhurāṣṭaka"),
    ("jagannathastakam", "Jagannāthāṣṭaka"),
    ("krsnanamastakam", "Kṛṣṇa-nāmāṣṭaka"),
    ("manahsiksa", "Manaḥ-śikṣā"),
];
/// The work that a section is: «Sanskrit Stotras › … › Śrī Dāmodarāṣṭakam» (and not «Śrī Gurvāṣṭakam (Bengali Rendition)»).
pub fn work_of(heading: &str) -> Option<&'static str> {
    let name = letters(heading.strip_prefix("Sanskrit Stotras › ")?.rsplit(STEP).next()?);
    STOTRAS.iter().find(|s| s.0 == name.strip_prefix("sri").unwrap_or(&name)).map(|s| s.1)
}

/// «Chapter 5 – … › 1) Nityānanda-tattva», «Śrī Guru › The Glories of Śrī Guru › Śrī Guru-caraṇa-padma»
const STEP: &str = " › ";

static BLOCK: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?m)^::: verse ?([^\n]*)\n([\s\S]*?)\n:::[ \t]*$").unwrap());

/// What a book says after a verse written as a block, each thing with its name.
#[derive(Default, Debug, PartialEq)]
pub struct Said<'a> {
    /// its other references: «CC Ādi 1.7 · SGG p. 9»
    pub refs: Option<&'a str>,
    pub synonyms: Option<&'a str>,
    pub translation: Option<&'a str>,
    /// how much of the text all of it takes
    pub len: usize,
}

/// Whether what goes with the verses of a text has its name.
pub fn is_named(text: &str) -> bool {
    text.contains("\n:::\n") && (text.contains("\n**Translation.**") || text.contains("\n*Synonyms.*"))
}

pub fn said(after: &str) -> Said<'_> {
    let mut out = Said::default();
    loop {
        let rest = &after[out.len..];
        let par = rest.trim_start();
        let from = out.len + rest.len() - par.len();
        let end = par.find("\n\n").unwrap_or(par.len());
        let par = &par[..end];
        let named = |name: &str| par.strip_prefix(name).map(str::trim).filter(|s| !s.is_empty());
        if let Some(s) = named("<small>").and_then(|s| s.strip_suffix("</small>")).filter(|_| out.refs.is_none()) {
            out.refs = Some(s.trim());
        } else if let Some(s) = named("*Synonyms.*").filter(|_| out.synonyms.is_none()) {
            out.synonyms = Some(s);
        } else if let Some(s) = named("**Translation.**").filter(|_| out.translation.is_none()) {
            out.translation = Some(s);
        } else {
            return out;
        }
        out.len = from + end;
    }
}

#[derive(Serialize)]
pub struct VerseSet {
    pub doc: i64,
    pub title: &'static str,
    /// it is of songs: each section is one, with its author
    pub songs: bool,
    pub verses: i64,
    pub parts: Vec<SetPart>,
}
#[derive(Serialize)]
pub struct SetPart {
    /// «Chapter 5 – Nityānanda, Advaita…», «Śrī Gaurāṅga»
    pub name: String,
    pub verses: i64,
    pub sections: Vec<SetSection>,
}
#[derive(Serialize)]
pub struct SetSection {
    pub ordinal: i64,
    /// «The Glories of Śrī Guru»: several songs one after another have it
    pub group: String,
    /// "" when the part is only one
    pub name: String,
    pub author: String,
    /// how a song begins: «namāmīśvaraṁ sac-cid-ānanda-rūpaṁ» (they are known by it as much as by their name)
    pub first: String,
    /// its first lines: two songs that begin so are the same one in two books
    pub begins: String,
    pub verses: i64,
}

/// The author of a song: «*Śrīla Narottama dāsa Ṭhākura*» before its first stanza.
fn author(text: &str) -> Option<&str> {
    let par = text.trim_start().split("\n\n").next()?.trim();
    par.strip_prefix('*')?.strip_suffix('*').filter(|s| !s.contains('*') && !s.is_empty() && s.chars().count() < 120)
}

/// The first verse of a section; without what is sung between its stanzas («[Commonly sung refrain: …]»).
fn first_verse(text: &str) -> Option<&str> {
    let block = text[text.find("::: verse")?..].split_once('\n')?.1.trim_start();
    let block = if block.starts_with('[') { block.split_once(']')?.1 } else { block }.trim_start();
    // («refrain: …», «(Refrain) …»)
    static REFRAIN: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?i)^\(?refrain:?\)?:?\s+").unwrap());
    let block = &block[REFRAIN.find(block).map_or(0, |m| m.end())..];
    Some(block.split("\n:::").next()?).filter(|b| !b.is_empty() && !b.starts_with(":::"))
}
fn first_line(text: &str) -> Option<&str> {
    first_verse(text)?.lines().next().map(str::trim)
}
/// The first three lines, or a few more if they are short.
fn first_lines(text: &str) -> Option<String> {
    let mut out = String::new();
    for l in first_verse(text)?.lines().map(str::trim).filter(|l| !l.is_empty()) {
        if out.chars().count() > 90 {
            break;
        }
        if !out.is_empty() {
            out.push('\n');
        }
        out.push_str(l);
    }
    Some(out)
}

/// The books of this kind that the library has, with what is in each one.
pub fn all(conn: &Connection) -> rusqlite::Result<Vec<VerseSet>> {
    let mut out = vec![];
    for (source, title, songs) in SETS {
        let doc: Option<i64> = conn.query_row("SELECT id FROM docs WHERE source = ?1 AND deleted IS NULL ORDER BY id LIMIT 1", [source], |r| r.get(0)).optional()?;
        let Some(doc) = doc else { continue };
        let mut st = conn.prepare(
            "SELECT ordinal, COALESCE(heading, ''), (LENGTH(text) - LENGTH(REPLACE(text, '::: verse', ''))) / 9, SUBSTR(text, 1, 3000), INSTR(text, '**Translation.**') + INSTR(text, '*Synonyms.*'),
                    (LENGTH(text) - LENGTH(REPLACE(text, '::: verse ', ''))) / 10 FROM sections WHERE doc_id = ?1 ORDER BY ordinal",
        )?;
        let mut rows = st.query([doc])?;
        let mut parts: Vec<SetPart> = vec![];
        while let Some(r) = rows.next()? {
            let (ordinal, heading, verses, begins): (i64, String, i64, String) = (r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?);
            // (a preface that quotes verses, and the text there was before, taken out of the PDF as it came, are nothing to show)
            if verses == 0 || !heading.contains(STEP) && r.get::<_, i64>(4)? == 0 {
                continue;
            }
            // (in the books with a commentary the stanzas of a song have their number, and the verses quoted there have none)
            let numbered: i64 = r.get(5)?;
            let verses = if songs && !is_first(source) && numbered > 0 { numbered } else { verses };
            let mut steps = heading.split(STEP);
            let part = steps.next().unwrap_or_default().to_string();
            let mut steps: Vec<&str> = steps.collect();
            let name = steps.pop().unwrap_or_default().to_string();
            let of_a_song = |s: Option<&str>| s.filter(|_| songs).unwrap_or_default().to_string();
            let section = SetSection {
                ordinal,
                group: steps.join(STEP),
                name,
                author: of_a_song(author(&begins)),
                first: of_a_song(first_line(&begins)),
                begins: of_a_song(first_lines(&begins).as_deref()),
                verses,
            };
            match parts.last_mut().filter(|p| p.name == part) {
                Some(p) => {
                    p.verses += verses;
                    p.sections.push(section);
                }
                None => parts.push(SetPart { name: part, verses, sections: vec![section] }),
            }
        }
        if !parts.is_empty() {
            out.push(VerseSet { doc, title, songs, verses: parts.iter().map(|p| p.verses).sum(), parts });
        }
    }
    Ok(out)
}

#[derive(Serialize, Debug, PartialEq)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum SetItem {
    /// a topic
    Title { text: String },
    Note { text: String },
    Verse {
        /// its reference («SB 11.3.21»), or its number in the song
        label: String,
        lines: String,
        refs: Option<String>,
        synonyms: Option<String>,
        translation: Option<String>,
        /// in the index of verses
        id: Option<i64>,
    },
}

/// A section as it goes on: its topics, its verses and what the book says between them.
fn items(text: &str) -> Vec<SetItem> {
    let text = text.replace("\r\n", "\n");
    let mut out: Vec<SetItem> = vec![];
    let between = |out: &mut Vec<SetItem>, s: &str| {
        for par in s.split("\n\n").map(str::trim).filter(|p| !p.is_empty() && *p != "---") {
            // (the author is with the title)
            if out.is_empty() && author(par).is_some() {
                continue;
            }
            out.push(match par.strip_prefix('#') {
                Some(t) => SetItem::Title { text: t.trim_start_matches('#').trim().to_string() },
                None => SetItem::Note { text: par.to_string() },
            });
        }
    };
    let mut from = 0;
    for m in BLOCK.captures_iter(&text) {
        let all = m.get(0).unwrap();
        between(&mut out, &text[from..all.start()]);
        let s = said(&text[all.end()..]);
        from = all.end() + s.len;
        let own = |s: Option<&str>| s.map(String::from);
        out.push(SetItem::Verse { label: m[1].trim().to_string(), lines: m[2].trim_matches('\n').to_string(), refs: own(s.refs), synonyms: own(s.synonyms), translation: own(s.translation), id: None });
    }
    between(&mut out, &text[from..]);
    out
}

/// A section of one of these books, each verse with its place in the index.
pub fn section(conn: &Connection, doc: i64, ordinal: i64) -> rusqlite::Result<Vec<SetItem>> {
    let text: Option<String> = conn.query_row("SELECT text FROM sections WHERE doc_id = ?1 AND ordinal = ?2", [doc, ordinal], |r| r.get(0)).optional()?;
    let mut out = items(&text.unwrap_or_default());
    // (there may be no index yet)
    let made: bool = conn.query_row("SELECT EXISTS (SELECT 1 FROM sqlite_master WHERE name = 'verse_index')", [], |r| r.get(0))?;
    if !made {
        return Ok(out);
    }
    let here: Vec<(i64, String, String)> = conn
        .prepare("SELECT v.id, v.keys, v.best FROM verse_index_places p JOIN verse_index v ON v.id = p.verse_id WHERE p.doc_id = ?1 AND p.ordinal = ?2")?
        .query_map(params![doc, ordinal], |r| Ok((r.get(0)?, r.get(1)?, letters(&r.get::<_, String>(2)?))))?
        .collect::<Result<_, _>>()?;
    for it in &mut out {
        let SetItem::Verse { lines, id, .. } = it else { continue };
        let f = letters(lines);
        // letter by letter; the same one, written in another way; the first of the ones that it has together; or the one it is
        // a piece of («yasya prasādād…», half of the Gurvaṣṭaka 8)
        let exact = here.iter().find(|(_, keys, _)| keys.split('|').any(|k| k == f));
        let alike = || here.iter().find(|(_, _, best)| same_verse(best, &f));
        let first = || here.iter().filter(|(_, _, best)| best.len() < f.len() && part_in(best, &f) >= 0.7).min_by_key(|(_, _, best)| best.get(..12).and_then(|b| f.find(b)).unwrap_or(usize::MAX));
        let whole = || here.iter().filter(|(_, _, best)| best.len() > f.len() && part_in(&f, best) >= 0.5).min_by_key(|(_, _, best)| best.len());
        *id = exact.or_else(alike).or_else(first).or_else(whole).map(|v| v.0);
    }
    Ok(out)
}

/// What a section speaks of: its titles («### …»), in their order, and how many verses each one has.
#[derive(Serialize, Debug, PartialEq)]
pub struct Topics {
    pub doc: i64,
    pub ordinal: i64,
    pub titles: Vec<(String, i64)>,
}
/// The topics of the books of verses that are not of songs.
pub fn topics(conn: &Connection) -> rusqlite::Result<Vec<Topics>> {
    let mut out = vec![];
    for (source, ..) in SETS.iter().filter(|s| !s.2) {
        let mut st = conn.prepare("SELECT s.doc_id, s.ordinal, s.text FROM sections s JOIN docs d ON d.id = s.doc_id WHERE d.source = ?1 AND d.deleted IS NULL AND INSTR(s.text, '::: verse') > 0 ORDER BY s.doc_id, s.ordinal")?;
        let mut rows = st.query([source])?;
        while let Some(r) = rows.next()? {
            let mut titles: Vec<(String, i64)> = vec![];
            for it in items(r.get_ref(2)?.as_str()?) {
                match it {
                    SetItem::Title { text } => titles.push((text.lines().next().unwrap_or_default().replace('*', ""), 0)),
                    SetItem::Verse { .. } => match titles.last_mut() {
                        Some(t) => t.1 += 1,
                        None => titles.push((String::new(), 1)), // (before any title)
                    },
                    SetItem::Note { .. } => {}
                }
            }
            out.push(Topics { doc: r.get(0)?, ordinal: r.get(1)?, titles });
        }
    }
    Ok(out)
}

/// A text of the library that quotes some of the verses of a theme.
#[derive(Serialize, Debug, PartialEq)]
pub struct Quoting {
    pub doc_id: i64,
    /// how many of them
    pub verses: i64,
    /// the section that quotes more of them (the first one of those)
    pub at: i64,
    /// the higher, the more it is about the theme: they are not verses that everyone quotes, and it quotes few others
    pub score: f64,
}
/// The texts that quote the verses of these sections (book, section), those that are more about them first: without the books
/// that the sections are of, and without those that quote only one.
pub fn quoting(conn: &Connection, sections: &[(i64, i64)]) -> rusqlite::Result<Vec<Quoting>> {
    use std::collections::{BTreeMap, HashMap, HashSet};
    let made: bool = conn.query_row("SELECT EXISTS (SELECT 1 FROM sqlite_master WHERE name = 'verse_index')", [], |r| r.get(0))?;
    if !made {
        return Ok(vec![]);
    }
    let mut of = conn.prepare("SELECT DISTINCT p.verse_id, v.docs FROM verse_index_places p JOIN verse_index v ON v.id = p.verse_id WHERE p.doc_id = ?1 AND p.ordinal = ?2")?;
    let mut verses: HashMap<i64, i64> = HashMap::new();
    for (doc, ordinal) in sections {
        for v in of.query_map([doc, ordinal], |r| Ok((r.get(0)?, r.get(1)?)))? {
            let (id, docs) = v?;
            verses.insert(id, docs);
        }
    }
    let mut places = conn.prepare("SELECT DISTINCT doc_id, ordinal FROM verse_index_places WHERE verse_id = ?1 ORDER BY doc_id, ordinal")?;
    let own: HashSet<i64> = sections.iter().map(|s| s.0).collect();
    // of each text, how many verses, how much they weigh, and how many are in each of its sections
    let mut by: HashMap<i64, (i64, f64, BTreeMap<i64, i64>)> = HashMap::new();
    for (id, docs) in &verses {
        let mut last = None;
        for place in places.query_map([id], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, i64>(1)?)))? {
            let (doc, ordinal) = place?;
            let e = by.entry(doc).or_default();
            *e.2.entry(ordinal).or_default() += 1;
            // (once for each text, although it quotes it in several places)
            if last.replace(doc) != Some(doc) {
                e.0 += 1;
                e.1 += 1.0 / (2.0 + *docs as f64).log2();
            }
        }
    }
    let mut all = conn.prepare("SELECT COUNT(DISTINCT verse_id) FROM verse_index_places WHERE doc_id = ?1")?;
    let mut out = vec![];
    for (doc_id, (verses, weight, sections)) in by.into_iter().filter(|(doc, e)| e.0 > 1 && !own.contains(doc)) {
        let total: i64 = all.query_row([doc_id], |r| r.get(0))?;
        let at = sections.iter().max_by_key(|(ordinal, n)| (**n, -**ordinal)).map_or(0, |(ordinal, _)| *ordinal);
        out.push(Quoting { doc_id, verses, at, score: weight * (verses as f64 / total.max(1) as f64).sqrt() });
    }
    out.sort_by(|a, b| b.score.total_cmp(&a.score).then(a.doc_id.cmp(&b.doc_id)));
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    const TEXT: &str = "*Śrīla Narottama dāsa Ṭhākura*\n\n### Nityānanda is the foremost devotee\n\n::: verse Svarūpa Dāmodara’s Diary\nsaṅkarṣaṇaḥ kāraṇa-toya-śāyī garbhoda-śāyī ca payobdhi-śāyī\nśeṣaś ca yasyāṁśa-kalāḥ sa nityānandākhya-rāmaḥ śaraṇaṁ mamāstu\n:::\n\n<small>CC Ādi 1.7 · SGG p. 9</small>\n\n*Synonyms.* saṅkarṣaṇaḥ — Mahā-Saṅkarṣaṇa; ca — and.\n\n**Translation.** May Śrī *Nityānanda* Rāma give me shelter.\n\nWhat the book says of it.\n\n::: verse\nnāma cintāmaṇiḥ kṛṣṇaś\ncaitanya-rasa-vigrahaḥ\n\npūrṇaḥ śuddho nitya-mukto\n’bhinnatvān nāma-nāminoḥ\n:::\n\n---\n\n¹ A note.";

    #[test]
    fn how_a_song_begins() {
        assert_eq!(first_line("*Author*\n\n::: verse 1\nśrī guru-caraṇa-padma,\nvandõ\n:::"), Some("śrī guru-caraṇa-padma,"));
        assert_eq!(first_line("::: verse 1\n[Commonly sung refrain: rādhe kṛṣṇa\njaya deva! hare]\n\nśrita-kamalākuca\n:::"), Some("śrita-kamalākuca"));
        assert_eq!(first_line("::: verse\nrefrain: bol hari bol (3 times)\n:::"), Some("bol hari bol (3 times)"));
        assert_eq!(first_line("::: verse\n(Refrain:) nagare nagare gorā gāy\n:::"), Some("nagare nagare gorā gāy"));
        assert_eq!(first_line("::: verse\n[Refrain]\n:::"), None);
        // its first lines, until there are enough of them to know it by
        assert_eq!(first_lines("*Author*\n\n::: verse 1\n(prabhu he!)\n  śuna mora duḥkhera kāhinī\n\nviṣaya halāhala, sudhā-bhāṇe piyalu̐,\n:::\n\nmore").as_deref(), Some("(prabhu he!)\nśuna mora duḥkhera kāhinī\nviṣaya halāhala, sudhā-bhāṇe piyalu̐,"));
        assert_eq!(first_lines(&format!("::: verse 1\n{0}\n{0}\n{0}\n:::", "a".repeat(50))).unwrap().lines().count(), 2);
    }

    #[test]
    fn a_section_by_its_verses() {
        let l = items(TEXT);
        assert_eq!(l.len(), 5, "{l:#?}");
        assert_eq!(l[0], SetItem::Title { text: "Nityānanda is the foremost devotee".into() });
        let SetItem::Verse { label, refs, synonyms, translation, .. } = &l[1] else { panic!() };
        assert_eq!((label.as_str(), refs.as_deref()), ("Svarūpa Dāmodara’s Diary", Some("CC Ādi 1.7 · SGG p. 9")));
        assert_eq!((synonyms.as_deref(), translation.as_deref()), (Some("saṅkarṣaṇaḥ — Mahā-Saṅkarṣaṇa; ca — and."), Some("May Śrī *Nityānanda* Rāma give me shelter.")));
        assert_eq!(l[2], SetItem::Note { text: "What the book says of it.".into() });
        assert!(matches!(&l[3], SetItem::Verse { label, lines, translation: None, .. } if label.is_empty() && lines.lines().count() == 5));
        assert_eq!(l[4], SetItem::Note { text: "¹ A note.".into() });
    }

    /// A song that another book has all in a row: each of its stanzas is by itself, and that book goes with them.
    #[test]
    fn a_song_that_is_in_a_row_in_another_book() {
        let mut conn = Connection::open_in_memory().unwrap();
        crate::db::init(&conn).unwrap();
        let stanzas = ["kabe āhā gaurāṅga bôliyā\nbhojana-śayane, dehera ĵatana, chāḓibô birakta hôiyā", "navadvīpa-dhāme, nagare nagare, abhimāna parihari’\ndhāma-vāsī-ghare, mādhukarī la’bô, khāibô udara bhôri’", "nadī-taṭe giyā, añjali añjali, pibô prabhu-pada-jala\ntaru-tale pôḓi’, ālasya tyajibô, pāibô śarīre bala"];
        let row = stanzas.join("\n").replace('ô', "o").replace('ĵ', "y").replace('ḓ', "ḍ");
        let song = stanzas.iter().enumerate().map(|(i, s)| format!("::: verse {}\n{s}\n:::\n\n**Translation.** This is what stanza number {} says.", i + 1, i + 1)).collect::<Vec<_>>().join("\n\n");
        for (id, source, text) in [(1, "x:1", row.clone()), (2, "x:2", format!("They sing:\n\n{row}\n\nAnd so on.")), (7, "narayana:2191", song)] {
            conn.execute("INSERT INTO docs(id, collection, dir, title, stem, kind, source) VALUES (?1, 'Libros', 'Libros', ?2, ?2, 'md', ?2)", params![id, source]).unwrap();
            conn.execute("INSERT INTO sections(doc_id, ordinal, heading, text) VALUES (?1, 0, 'Kabe', ?2)", params![id, text]).unwrap();
        }
        crate::verse_index::build(&mut conn).unwrap();
        let ids: Vec<i64> = section(&conn, 7, 0).unwrap().iter().filter_map(|i| if let SetItem::Verse { id, .. } = i { *id } else { None }).collect();
        assert_eq!(ids.len(), 3);
        assert_eq!(ids.iter().collect::<std::collections::HashSet<_>>().len(), 3);
        for (n, id) in ids.iter().enumerate() {
            let v = crate::verse_index::one(&conn, *id).unwrap().unwrap();
            assert_eq!((v.docs, v.translation.as_deref()), (3, Some(format!("This is what stanza number {} says.", n + 1).as_str())));
        }
        assert_eq!(crate::verse_index::search(&conn, "kabe aha gauranga", 5).unwrap()[0].id, ids[0]);
    }

    #[test]
    fn the_stotras_that_are_a_work() {
        assert_eq!(work_of("Sanskrit Stotras › Śrī Śrī Rādhā-Kṛṣṇa › Śrī Dāmodarāṣṭakam"), Some("Dāmodarāṣṭaka"));
        assert_eq!(work_of("Śrī Guru › The Glories of Śrī Guru › Śrī Gurvāṣṭakam (Bengali Rendition)"), None);
        assert_eq!(work_of("Sanskrit Stotras › Śrī Śrī Rādhā-Kṛṣṇa › Śrī Rādhikāṣṭakam"), None);
        assert!(STOTRAS.iter().all(|s| crate::verse_cites::is_known(s.1)));
    }

    /// What «Temas» asks for: what the sections speak of, and who else quotes their verses.
    #[test]
    fn the_topics_and_who_quotes_their_verses() {
        let mut conn = Connection::open_in_memory().unwrap();
        crate::db::init(&conn).unwrap();
        let v = ["tasmād guruṁ prapadyeta jijñāsuḥ śreya uttamam\nśābde pare ca niṣṇātaṁ brahmaṇy upaśamāśrayam", "tad-vijñānārthaṁ sa gurum evābhigacchet\nsamit-pāṇiḥ śrotriyaṁ brahma-niṣṭham", "anyābhilāṣitā-śūnyaṁ jñāna-karmādy-anāvṛtam\nānukūlyena kṛṣṇānu-śīlanaṁ bhaktir uttamā"];
        let block = |i: usize| format!("::: verse\n{}\n:::\n\n**Translation.** What number {i} means, in a few words.", v[i]);
        let book = format!("### One must accept a *guru*\n\n{}\n\n{}\n\n### Bhakti\n\n{}", block(0), block(1), block(2));
        let talk = format!("He said:\n\n{}\n\nand also:\n\n{}\n\nAnd so on.", v[0], v[1]);
        for (id, source, text) in [(6, "narayana:2177", book.clone()), (7, "x:1", talk), (8, "x:2", format!("Only this:\n\n{}", v[0])), (9, "calibre:1234", book)] {
            conn.execute("INSERT INTO docs(id, collection, dir, title, stem, kind, source) VALUES (?1, 'Libros', 'Libros', ?2, ?2, 'md', ?2)", params![id, source]).unwrap();
            conn.execute("INSERT INTO sections(doc_id, ordinal, heading, text) VALUES (?1, 0, 'Chapter 1 – Guru-tattva', ?2)", params![id, text]).unwrap();
        }
        // (the first one is quoted at the beginning of the talk, and both in what comes after)
        conn.execute("UPDATE sections SET ordinal = 1 WHERE doc_id = 7", []).unwrap();
        conn.execute("INSERT INTO sections(doc_id, ordinal, heading, text) VALUES (7, 0, 'Before', ?1)", params![format!("To begin with:\n\n{}", v[0])]).unwrap();
        assert_eq!(quoting(&conn, &[(6, 0)]).unwrap(), vec![], "(no index yet)");
        crate::verse_index::build(&mut conn).unwrap();
        let l = topics(&conn).unwrap();
        assert_eq!(l.iter().map(|x| x.doc).collect::<Vec<_>>(), [6, 9]);
        assert_eq!(l[0].titles, [("One must accept a guru".to_string(), 2), ("Bhakti".to_string(), 1)]);
        // the talk quotes two of the three, and the other text only one; and neither of the two books is among them
        let q = quoting(&conn, &[(6, 0), (9, 0)]).unwrap();
        assert_eq!(q.iter().map(|x| (x.doc_id, x.verses, x.at)).collect::<Vec<_>>(), [(7, 2, 1)]);
    }

    #[test]
    fn a_book_by_its_parts() {
        let mut conn = Connection::open_in_memory().unwrap();
        crate::db::init(&conn).unwrap();
        conn.execute("INSERT INTO docs(id, collection, dir, title, stem, kind, source) VALUES (7, 'Libros', 'Libros', 'Songs', 'Songs', 'md', 'narayana:2191')", []).unwrap();
        for (i, (heading, text)) in [("Introduction", "No verse."), ("Preface", "It quotes one:\n\n::: verse\nsaṅkarṣaṇaḥ kāraṇa-toya-śāyī\n:::\n\nand goes on."), ("Śrī Guru › The Glories › Śrī Guru-caraṇa-padma", TEXT), ("Śrī Guru › The Glories › Gurudeva", TEXT), ("Ārati", TEXT)].iter().enumerate() {
            conn.execute("INSERT INTO sections(doc_id, ordinal, heading, text) VALUES (7, ?1, ?2, ?3)", params![i as i64, heading, text]).unwrap();
        }
        let l = all(&conn).unwrap();
        assert_eq!((l.len(), l[0].verses, l[0].parts.len()), (1, 6, 2));
        let s = &l[0].parts[0].sections[1];
        assert_eq!((s.ordinal, s.group.as_str(), s.name.as_str(), s.author.as_str(), s.verses), (3, "The Glories", "Gurudeva", "Śrīla Narottama dāsa Ṭhākura", 2));
        assert_eq!(s.first, "saṅkarṣaṇaḥ kāraṇa-toya-śāyī garbhoda-śāyī ca payobdhi-śāyī");
        assert_eq!(l[0].parts[1].sections[0].name, "");
        // each verse with its page, and what the book says beside it is in it
        assert!(matches!(&section(&conn, 7, 2).unwrap()[1], SetItem::Verse { id: None, .. }));
        crate::verse_index::build(&mut conn).unwrap();
        let ids: Vec<i64> = section(&conn, 7, 2).unwrap().iter().filter_map(|i| if let SetItem::Verse { id, .. } = i { *id } else { None }).collect();
        assert_eq!(ids.len(), 2);
        let v = crate::verse_index::one(&conn, ids[0]).unwrap().unwrap();
        assert_eq!(v.translation.as_deref(), Some("May Śrī Nityānanda Rāma give me shelter."));
        assert_eq!(v.synonyms, None, "(its words are not those of the verse)");
        assert_eq!(v.best.lines().count(), 2);
    }
}
