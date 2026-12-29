//! «Diccionario» (Whisper, 28-12-2026): a word, what it means, which book says so and in which verses it is. Nothing of its own:
//! the word for word of the verses (the collection «Versos», and what the other books give, from the index of verses) and the
//! glossaries at the end of the books. No tables: the sections that have the word are found with the search index
//! (`sections_fts`), and read then.

use std::collections::{HashMap, HashSet};
use std::sync::{Arc, LazyLock, Mutex};

use regex::Regex;
use rusqlite::Connection;
use serde::Serialize;
use unicode_normalization::UnicodeNormalization;

use crate::fold::fold_text;

/// so many words that are not the one typed (its forms, and those made with it)
const MOST_WORDS: usize = 60;
const MOST_SENSES: usize = 12;
const MOST_PLACES: usize = 8;

/// Where it is said: a verse of the books of verses (`verse_id` 0), or one of the index of verses.
#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Place {
    pub doc_id: i64,
    pub ordinal: i64,
    pub verse_id: i64,
    /// «SB 1.2.6» or, for a verse with no reference, its first words
    pub label: String,
    /// the book that says it
    pub book: String,
}

#[derive(Serialize, Debug)]
pub struct Sense {
    pub meaning: String,
    /// in how many verses
    pub uses: usize,
    pub places: Vec<Place>,
}

#[derive(Serialize, Debug)]
pub struct Word {
    pub word: String,
    /// 0: the one typed; 1: a form of it («ratiḥ»); 2: made with it («kṛṣṇa-rati»)
    pub rank: u8,
    pub uses: usize,
    pub senses: Vec<Sense>,
    /// other senses, not sent
    pub more: usize,
}

/// What a glossary says.
#[derive(Serialize, Clone, Debug)]
pub struct Gloss {
    pub word: String,
    pub text: String,
    pub rank: u8,
    pub doc_id: i64,
    pub ordinal: i64,
    pub book: String,
}

#[derive(Serialize, Default)]
pub struct Answer {
    pub glossary: Vec<Gloss>,
    pub words: Vec<Word>,
    /// words that were found and are not sent
    pub more: usize,
}

/// The word for word of a verse as pairs: as `glosses` in src/synonyms.ts.
fn pairs(s: &str) -> Vec<(String, String)> {
    static SEP: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"\s*(?:--|—|–|\s-\s|=)\s*").unwrap());
    let s = s.replace(['*', '_'], "");
    let mut out: Vec<(String, String)> = vec![];
    for piece in s.split(';').map(str::trim).filter(|p| !p.is_empty()) {
        let piece = piece.trim_end_matches('.');
        match SEP.find(piece).filter(|m| m.start() > 0) {
            Some(m) => out.push((piece[..m.start()].trim().to_string(), piece[m.end()..].trim().to_string())),
            // (a «;» inside a meaning)
            None => {
                if let Some(last) = out.last_mut() {
                    last.1.push_str("; ");
                    last.1.push_str(piece);
                }
            }
        }
    }
    out.retain(|p| !p.1.is_empty());
    out
}

/// How a word answers to the one typed (both folded): 0 the same, 1 a form of it, 2 made with it.
fn rank(word: &[&str], typed: &[&str]) -> Option<u8> {
    let (whole, asked) = (word.concat(), typed.concat());
    if whole == asked {
        return Some(0);
    }
    // («te», «ca»: only the word itself)
    if asked.chars().count() < 3 || word.is_empty() {
        return None;
    }
    let (last, first) = typed.split_last()?;
    let at = |w: &[&str]| w.len() == typed.len() && w[..first.len()] == *first && w[first.len()].starts_with(last);
    if at(word) {
        return Some(1);
    }
    word.windows(typed.len()).any(at).then_some(2)
}

/// BG before SB, then the other works, and last the verses that are known by their first words.
fn order(label: &str) -> usize {
    let works = ["BG ", "NOI ", "Īśo ", "BRS ", "SB ", "CC "];
    works.iter().position(|w| label.starts_with(w)).unwrap_or(if label.ends_with(|c: char| c.is_ascii_digit()) { 6 } else { 7 })
}

/// A word with its signs, and with nothing between its parts: «sam-bandha» is «sambandha», and «bhava» is not «bhāva».
fn spelling(word: &str) -> String {
    word.nfc().filter(|c| c.is_alphanumeric()).flat_map(char::to_lowercase).collect()
}

#[derive(Default)]
struct Found {
    /// how it is written → how many times
    spelt: HashMap<String, usize>,
    rank: u8,
    /// its verses (the same one in two books is one)
    verses: HashSet<String>,
    /// the meaning in small letters → (as it was written, its places)
    senses: HashMap<String, (String, Vec<Place>)>,
}

#[derive(Default)]
struct Gather {
    typed: Vec<String>,
    /// as it was typed, if it has signs: that word goes first
    exact: Option<String>,
    words: HashMap<String, Found>,
}

impl Gather {
    fn take(&mut self, synonyms: &str, place: &Place) {
        let typed: Vec<&str> = self.typed.iter().map(String::as_str).collect();
        // (the same word twice in a verse counts once)
        let mut here: HashSet<(String, String)> = HashSet::new();
        for (word, meaning) in pairs(synonyms) {
            let key = fold_text(&word);
            let tokens: Vec<&str> = key.split(' ').filter(|t| !t.is_empty()).collect();
            // (a whole line of a song is not a word)
            if tokens.len() > 6 {
                continue;
            }
            let Some(rank) = rank(&tokens, &typed) else { continue };
            let sense = meaning.trim_matches(|c: char| c.is_whitespace() || ".,;:".contains(c)).to_string();
            let low = sense.to_lowercase();
            if sense.is_empty() || !here.insert((key.clone(), low.clone())) {
                continue;
            }
            let f = self.words.entry(spelling(&word)).or_insert_with(|| Found { rank, ..Default::default() });
            *f.spelt.entry(word.trim_matches(|c: char| !c.is_alphanumeric()).to_lowercase()).or_default() += 1;
            f.verses.insert(place.label.clone());
            let places = &mut f.senses.entry(low).or_insert_with(|| (sense, vec![])).1;
            if places.iter().all(|p| p.label != place.label) {
                places.push(place.clone());
            }
        }
    }

    fn words(self) -> (Vec<Word>, usize) {
        let exact = self.exact;
        let mut out: Vec<Word> = self
            .words
            .into_values()
            .map(|f| {
                let mut spelt: Vec<_> = f.spelt.into_iter().collect();
                spelt.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.cmp(&b.0)));
                let mut senses: Vec<Sense> = f
                    .senses
                    .into_values()
                    .map(|(meaning, mut places)| {
                        places.sort_by_key(|p| order(&p.label));
                        let uses = places.len();
                        places.truncate(MOST_PLACES);
                        Sense { meaning, uses, places }
                    })
                    .collect();
                senses.sort_by(|a, b| b.uses.cmp(&a.uses).then_with(|| a.meaning.cmp(&b.meaning)));
                let more = senses.len().saturating_sub(MOST_SENSES);
                senses.truncate(MOST_SENSES);
                Word { word: spelt.swap_remove(0).0, rank: f.rank, uses: f.verses.len(), senses, more }
            })
            .collect();
        let other = |w: &Word| exact.as_ref().is_some_and(|e| *e != spelling(&w.word));
        out.sort_by(|a, b| a.rank.cmp(&b.rank).then(other(a).cmp(&other(b))).then(b.uses.cmp(&a.uses)).then_with(|| a.word.cmp(&b.word)));
        let same = out.iter().filter(|w| w.rank == 0).count();
        let more = out.len().saturating_sub(same + MOST_WORDS);
        out.truncate(same + MOST_WORDS);
        (out, more)
    }
}

/// The entries of a glossary, as each book sets them: «**term** – what it is», «*term*: …», «Term—…», the term alone in its line
/// and what it is in the next one, «TERM what it is»; and with nothing between the two («āsana a sitting place»), the whole line
/// (no word: it is found by how it begins).
fn entries(text: &str) -> Vec<(Option<String>, String)> {
    static BOLD: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"\*\*\s*([^*]{2,70}?)\s*[–—:-]?\s*\*\*\s*[:–—-]?\s*").unwrap());
    static ITALIC: LazyLock<Regex> = LazyLock::new(|| Regex::new(r#"(?:^|[.;)”"’] )(\*[^*]{2,60}\*(?:-\*[^*]{1,40}\*)*)\s*(?:—|–|:|-)\s*"#).unwrap());
    static PLAIN: LazyLock<Regex> = LazyLock::new(|| Regex::new(r#"(?:^|[.)”"’] )(\p{L}[^—–:.;()]{1,50}?)\s*(?:’?—|’?–|:|\s’?-)\s*"#).unwrap());
    static CAPITALS: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^(\p{Lu}[\p{Lu}\p{M}’' -]{2,40})\s+[\p{Ll}(]").unwrap());
    static NUMBERS: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"\d{2,}").unwrap());
    let plain = |s: &str| s.replace(['*', '\\'], "").split_whitespace().collect::<Vec<_>>().join(" ");
    let text = text.replace("<small>", "").replace("</small>", "");
    let mut out: Vec<(Option<String>, String)> = vec![];
    let mut alone: Option<String> = None;
    for line in text.lines().map(str::trim) {
        if line.is_empty() || line.starts_with('#') || line.starts_with(":::") {
            continue;
        }
        // (the index of the book, «Intoxication, 139», that some have in the same place)
        if NUMBERS.find_iter(line).count() * 40 > line.chars().count() {
            alone = None;
            continue;
        }
        let bold: Vec<_> = BOLD.captures_iter(line).filter(|c| c.get(1).is_some_and(|w| w.as_str().chars().any(char::is_alphabetic))).collect();
        if let [one] = &bold[..] {
            if one.get(0).unwrap().len() == line.len() {
                alone = Some(plain(&one[1]));
                continue;
            }
        }
        if let Some(word) = alone.take() {
            if bold.is_empty() {
                out.push((Some(word), plain(line)));
                continue;
            }
        }
        // where each word begins, where what it is does, and the word
        let marks: Vec<(usize, usize, String)> = if bold.first().is_some_and(|c| c.get(0).unwrap().start() == 0) {
            bold.iter().map(|c| (c.get(0).unwrap().start(), c.get(0).unwrap().end(), plain(&c[1]))).collect()
        } else {
            let of = |re: &Regex| -> Vec<(usize, usize, String)> {
                let few = |w: &str| w.split_whitespace().count() <= 5;
                re.captures_iter(line).map(|c| (c.get(1).unwrap().start(), c.get(0).unwrap().end(), plain(&c[1]))).filter(|m| few(&m.2)).collect()
            };
            let italic = of(&ITALIC);
            if italic.first().is_some_and(|m| m.0 == 0) { italic } else { of(&PLAIN) }
        };
        // (a line that begins with the end of the entry before: «…of Kṛṣṇa. Param dhāma—the eternal planets»)
        let ends = marks.first().filter(|m| m.0 > 0 && line[..m.0].trim_end().ends_with(['.', ')', '”', '"', '’'])).map(|m| m.0);
        if let (Some(end), Some(last)) = (ends, out.last_mut()) {
            last.1 = format!("{} {}", last.1, plain(&line[..end]));
        }
        if ends.is_some() || marks.first().is_some_and(|m| m.0 == 0) {
            for (i, (_, from, word)) in marks.iter().enumerate() {
                let to = marks.get(i + 1).map_or(line.len(), |m| m.0);
                let said = plain(line.get(*from..to).unwrap_or(""));
                if !said.is_empty() {
                    out.push((Some(word.clone()), said));
                }
            }
        } else if let Some(c) = CAPITALS.captures(line) {
            out.push((Some(plain(&c[1]).to_lowercase()), plain(&line[c.get(1).unwrap().end()..])));
        } else {
            out.push((None, plain(line)));
        }
    }
    out
}

struct Entry {
    word: Option<String>,
    /// folded: the word, or how the line begins
    key: String,
    text: String,
    doc: i64,
    ordinal: i64,
    book: String,
}

/// What is read once, and again when the library or the index of verses changes: the glossaries, and the verses that the other
/// books give with their word for word (looking for them each time took 0.4 s).
struct Read {
    glossaries: Vec<Entry>,
    /// (and its letters, folded and with nothing between the words: a verse that has not those typed is not read)
    verses: Vec<(Place, String, String)>,
}

fn read(conn: &Connection) -> rusqlite::Result<Arc<Read>> {
    static READ: Mutex<Option<(String, Arc<Read>)>> = Mutex::new(None);
    let made = crate::db::get_meta(conn, "verse_index_at").ok().flatten().unwrap_or_default();
    let now = format!("{}|{made}", crate::verse_index::signature(conn));
    if let Some((of, l)) = READ.lock().unwrap().as_ref() {
        if *of == now {
            return Ok(l.clone());
        }
    }
    let l = Arc::new(Read { glossaries: read_glossaries(conn)?, verses: read_verses(conn)? });
    *READ.lock().unwrap() = Some((now, l.clone()));
    Ok(l)
}

fn read_verses(conn: &Connection) -> rusqlite::Result<Vec<(Place, String, String)>> {
    if crate::verse_index::ready(conn) == 0 {
        return Ok(vec![]);
    }
    let mut st = conn.prepare(
        "SELECT v.syn_doc, v.syn_ord, v.id, v.reference, v.best, d.title, v.synonyms FROM verse_index v JOIN docs d ON d.id = v.syn_doc
         WHERE v.synonyms IS NOT NULL AND d.deleted IS NULL AND d.collection <> 'Versos'",
    )?;
    let rows = st.query_map([], |r| {
        let label = match r.get::<_, Option<String>>(3)? {
            Some(l) => l,
            None => r.get_ref(4)?.as_str()?.lines().next().unwrap_or("").trim().to_string(),
        };
        let synonyms: String = r.get(6)?;
        Ok((Place { doc_id: r.get(0)?, ordinal: r.get(1)?, verse_id: r.get(2)?, label, book: r.get(5)? }, fold_text(&synonyms).replace(' ', ""), synonyms))
    })?;
    rows.collect()
}

fn read_glossaries(conn: &Connection) -> rusqlite::Result<Vec<Entry>> {
    let mut st = conn.prepare(
        "SELECT s.doc_id, s.ordinal, d.title, s.text FROM sections s JOIN docs d ON d.id = s.doc_id
         WHERE d.deleted IS NULL AND (s.heading LIKE 'glossary%' OR s.heading LIKE 'glosario%') AND s.heading NOT LIKE '%ingredient%'
         ORDER BY s.doc_id, s.ordinal",
    )?;
    let mut rows = st.query([])?;
    let mut out = vec![];
    while let Some(r) = rows.next()? {
        let (doc, ordinal, book, text): (i64, i64, String, String) = (r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?);
        for (word, text) in entries(&text) {
            let key = match &word {
                Some(w) => fold_text(w),
                None => fold_text(&text).split(' ').take(6).collect::<Vec<_>>().join(" "),
            };
            out.push(Entry { word, key, text, doc, ordinal, book: book.clone() });
        }
    }
    Ok(out)
}

fn said_by(list: &[Entry], typed: &[&str]) -> Vec<Gloss> {
    let mut out: Vec<Gloss> = vec![];
    for e in list {
        let key: Vec<&str> = e.key.split(' ').collect();
        let gloss = |word: String, text: String, rank: u8| Gloss { word, text, rank, doc_id: e.doc, ordinal: e.ordinal, book: e.book.clone() };
        match &e.word {
            Some(w) => {
                // («Adhirūḍha-bhāva, adhirūḍha-mahābhāva»: any of them)
                let best = w.split(',').filter_map(|w| rank(&fold_text(w).split(' ').collect::<Vec<_>>(), typed)).min().or_else(|| rank(&key, typed));
                if let Some(r) = best {
                    out.push(gloss(w.clone(), e.text.clone(), r));
                }
            }
            // (nothing says where the word ends: only if it begins the line, whole)
            None if key.starts_with(typed) && typed.concat().chars().count() > 2 => {
                let n = typed.len();
                let end = crate::fold::word_spans(&e.text).get(n - 1).map_or(0, |s| s.1);
                // («guru-tattva the truth…» for «guru»: made with it)
                let whole = !e.text[end..].starts_with(['-', '‑']);
                // («Kṛṣṇa. Param dhāma…»: the end of another entry)
                if e.text[end..].trim_start().starts_with(['.', ',', ';', ')', '’', '”']) {
                    continue;
                }
                let end = if whole { end } else { e.text[end..].find(' ').map_or(e.text.len(), |i| end + i) };
                out.push(gloss(e.text[..end].to_string(), e.text[end..].trim().to_string(), if whole { 0 } else { 2 }));
            }
            None => {}
        }
    }
    out.retain(|g| !g.text.is_empty());
    out.sort_by_key(|g| g.rank);
    out.truncate(40);
    out
}

pub fn look_up(conn: &Connection, q: &str) -> rusqlite::Result<Answer> {
    let folded = fold_text(q);
    let typed: Vec<&str> = folded.split(' ').filter(|t| !t.is_empty()).collect();
    if typed.is_empty() || typed.len() > 6 {
        return Ok(Answer::default());
    }
    let mut g = Gather { typed: typed.iter().map(|t| t.to_string()).collect(), exact: Some(spelling(q)).filter(|e| !e.is_ascii()), ..Default::default() };

    // the books of verses: those that have the word (all of them say «*Synonyms.*»)
    let short = typed.concat().chars().count() < 3;
    let expr = format!("(\"{}\"{}) AND \"synonyms\"", typed.join(" "), if short { "" } else { "*" });
    let mut st = conn.prepare_cached(
        "SELECT s.doc_id, s.ordinal, d.dir, s.text FROM sections_fts JOIN sections s ON s.id = sections_fts.rowid JOIN docs d ON d.id = s.doc_id
         WHERE sections_fts MATCH ?1 AND d.collection = 'Versos' AND d.deleted IS NULL",
    )?;
    let mut rows = st.query([&expr])?;
    while let Some(r) = rows.next()? {
        let text = r.get_ref(3)?.as_str()?;
        let Some((_, synonyms)) = text.split_once("*Synonyms.*") else { continue };
        let label = text.strip_prefix("::: verse ").and_then(|t| t.lines().next()).unwrap_or("").trim().to_string();
        let dir: String = r.get(2)?;
        let place = Place { doc_id: r.get(0)?, ordinal: r.get(1)?, verse_id: 0, label, book: dir.rsplit('/').next().unwrap_or("").to_string() };
        g.take(synonyms.lines().find(|l| !l.trim().is_empty()).unwrap_or(""), &place);
    }

    let others = read(conn)?;
    let asked = typed.concat();
    for (place, _, synonyms) in others.verses.iter().filter(|v| v.1.contains(&asked)) {
        g.take(synonyms, place);
    }
    let (words, more) = g.words();
    Ok(Answer { glossary: said_by(&others.glossaries, &typed), words, more })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ranked(word: &str, typed: &str) -> Option<u8> {
        let (w, t) = (fold_text(word), fold_text(typed));
        rank(&w.split(' ').collect::<Vec<_>>(), &t.split(' ').collect::<Vec<_>>())
    }

    #[test]
    fn the_word_its_forms_and_those_made_with_it() {
        assert_eq!(ranked("rati", "rati"), Some(0));
        assert_eq!(ranked("Kṛṣṇa", "krishna"), Some(0));
        assert_eq!(ranked("guru-tattva", "gurutattva"), Some(0));
        assert_eq!(ranked("ratiḥ", "rati"), Some(1));
        assert_eq!(ranked("kṛṣṇa-rati", "rati"), Some(2));
        assert_eq!(ranked("śrī-kṛṣṇa-prema-dhana", "krsna prema"), Some(2));
        // (in the middle of another word, it is not it)
        assert_eq!(ranked("virati", "rati"), None);
        assert_eq!(ranked("tena", "te"), None);
        assert_eq!(ranked("te", "te"), Some(0));
    }

    #[test]
    fn what_a_verse_says_of_each_word() {
        assert_eq!(
            pairs("*kila* -- certainly; indeed; ratiḥ — attachment."),
            [("kila".to_string(), "certainly; indeed".to_string()), ("ratiḥ".to_string(), "attachment".to_string())]
        );
        let mut g = Gather { typed: vec!["rati".into()], ..Default::default() };
        let at = |n: i64, label: &str| Place { doc_id: 1, ordinal: n, verse_id: 0, label: label.into(), book: "B".into() };
        g.take("ratiḥ — attachment; kṛṣṇa-rati — love of Kṛṣṇa; ca — and", &at(1, "SB 1.2.8"));
        g.take("ratiḥ — Attachment; ratiḥ — attachment", &at(2, "BG 3.17"));
        g.take("ratiḥ — taste", &at(3, "CC Ādi 1.1"));
        let (w, more) = g.words();
        assert_eq!((w.len(), more), (2, 0));
        assert_eq!((w[0].word.as_str(), w[0].rank, w[0].uses, w[0].senses.len()), ("ratiḥ", 1, 3, 2));
        assert_eq!((w[0].senses[0].meaning.as_str(), w[0].senses[0].uses), ("attachment", 2));
        // (the Gītā first)
        assert_eq!(w[0].senses[0].places.iter().map(|p| p.label.as_str()).collect::<Vec<_>>(), ["BG 3.17", "SB 1.2.8"]);
        assert_eq!((w[1].word.as_str(), w[1].rank), ("kṛṣṇa-rati", 2));
    }

    #[test]
    fn two_words_that_only_their_signs_tell_apart() {
        let look = |q: &str| {
            let mut g = Gather { typed: vec!["bhava".into()], exact: Some(spelling(q)).filter(|e| !e.is_ascii()), ..Default::default() };
            let at = |n: i64, label: &str| Place { doc_id: n, ordinal: n, verse_id: 0, label: label.into(), book: "B".into() };
            g.take("bhava — material existence", &at(1, "SB 1.1.1"));
            g.take("bhava — material existence", &at(2, "SB 1.1.2"));
            g.take("bhāva — ecstatic love", &at(3, "jaya jaya"));
            g.take("bhāva — ecstatic love", &at(4, "CC Ādi 1.1"));
            // (the same verse in another book)
            g.take("bhāva — ecstatic love", &at(5, "CC Ādi 1.1"));
            g.take("bhā-va — nature", &at(4, "CC Ādi 1.1"));
            g.words().0.into_iter().map(|w| (w.word, w.uses, w.senses[0].places.iter().map(|p| p.label.clone()).collect::<Vec<_>>().join(" | "))).collect::<Vec<_>>()
        };
        let (bhava, love) = (("bhava".to_string(), 2, "SB 1.1.1 | SB 1.1.2".to_string()), ("bhāva".to_string(), 2, "CC Ādi 1.1 | jaya jaya".to_string()));
        assert_eq!(look("bhāva"), [love.clone(), bhava.clone()]);
        assert_eq!(look("bhava"), [bhava, love]);
    }

    #[test]
    fn the_glossaries_as_each_book_sets_them() {
        let one = |s: &str| entries(s).into_iter().map(|(w, t)| format!("{}={t}", w.unwrap_or_default())).collect::<Vec<_>>();
        assert_eq!(one("## Glossary\n\n<small>**a ābhāsa –** a shadow. **ācārya –** a spiritual master.</small>"), ["a ābhāsa=a shadow.", "ācārya=a spiritual master."]);
        assert_eq!(one("**Abhidheya**: the means (see also *sādhana*).\n\n**artha**\n\neconomic development."), ["Abhidheya=the means (see also sādhana).", "artha=economic development."]);
        assert_eq!(one("*abhidheya* — the means to attain the goal. *acintya* — inconceivable."), ["abhidheya=the means to attain the goal.", "acintya=inconceivable."]);
        assert_eq!(one("Ācārya—a spiritual master who teaches. Acintya—inconceivable."), ["Ācārya=a spiritual master who teaches.", "Acintya=inconceivable."]);
        assert_eq!(one("Mohana – ver Adhirūḍha-mahābhāva."), ["Mohana=ver Adhirūḍha-mahābhāva."]);
        assert_eq!(one("AKṚTAJÑA quien no reconoce un favor."), ["akṛtajña=quien no reconoce un favor."]);
        assert_eq!(one("artha economic development"), ["=artha economic development"]);
        assert_eq!(one("Dhāma—the abode of\n\nKṛṣṇa. Param dhāma—the eternal planets."), ["Dhāma=the abode of Kṛṣṇa.", "Param dhāma=the eternal planets."]);
        assert!(one("functions of, 207, 230, 231 mind and, 40, 230, 247").is_empty());
    }

    #[test]
    fn a_line_with_nothing_between_the_word_and_what_it_is() {
        let list: Vec<Entry> = ["guru spiritual master.", "guru-tattva the truth about him.", "gurukula a school."]
            .iter()
            .map(|t| Entry { word: None, key: fold_text(t), text: t.to_string(), doc: 1, ordinal: 1, book: "B".into() })
            .collect();
        let l = said_by(&list, &["guru"]);
        assert_eq!(l.iter().map(|g| (g.word.as_str(), g.text.as_str(), g.rank)).collect::<Vec<_>>(), [("guru", "spiritual master.", 0), ("guru-tattva", "the truth about him.", 2)]);
    }

    /// `$env:BIO_DB=<copy>; cargo test dictionary -- --ignored --nocapture`
    #[test]
    #[ignore]
    fn on_a_copy_of_the_library() {
        let conn = Connection::open(std::env::var("BIO_DB").expect("BIO_DB: a copy of the library")).unwrap();
        for q in ["rati", "bhāva", "sambandha", "abhidheya", "kṛṣṇa", "ca", "guru tattva", "manjari", "xyzzy"] {
            let t = std::time::Instant::now();
            let a = look_up(&conn, q).unwrap();
            println!("\n«{q}» {} ms · {} de glosarios · {} palabras (+{})", t.elapsed().as_millis(), a.glossary.len(), a.words.len(), a.more);
            for g in a.glossary.iter().take(4) {
                println!("   [{}] {}: {} — {}", g.rank, g.word, g.text.chars().take(90).collect::<String>(), g.book);
            }
            for w in a.words.iter().take(5) {
                println!("   ({}) {} ×{}: {}", w.rank, w.word, w.uses, w.senses.iter().take(3).map(|s| format!("{} ×{} [{}]", s.meaning, s.uses, s.places[0].label)).collect::<Vec<_>>().join(" | "));
            }
        }
    }
}
