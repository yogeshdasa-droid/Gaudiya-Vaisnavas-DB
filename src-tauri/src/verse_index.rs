//! Verse index (Whisper, 22-11-2026): every Sanskrit verse found in the library, once, with the texts where it appears.
//!
//! DERIVED data (like the full-text index): tables `verse_index` and `verse_index_places` are dropped and rebuilt by
//! `build` — nothing here is ever the only copy of anything. The verses of the collection «Versos» (Vedabase) are
//! seeds with their reference; every other verse is detected in the running text (a run of Sanskrit words in a
//! paragraph), and spellings of the same verse (typos, trailing numbers, cut-off lines) are grouped by long shared
//! pieces of their folded letters. Prototype and numbers: scripts/datos/versos/indice-prueba.mjs.

use regex::Regex;
use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use unicode_normalization::{char::is_combining_mark, UnicodeNormalization};

const ENGLISH: &str = "the of and to in a is that for it as with was his her he she they them this are by on be at or from not have had has but which who whom what when where there their its we you your one all were been so if then than also can will would may shall should do does did no yes my me him us i an any these those into upon unto only more most such very because through about over again said say says like how why while without within between each other another both many much some own same too just now here out up down off after before however therefore thus even still must let make made take taken give given see seen know known come came go went gone get got called named lord sri srila chapter verse text purport translation";

fn is_iast(c: char) -> bool {
    matches!(
        c.to_lowercase().next().unwrap_or(c),
        'ā' | 'ī' | 'ū' | 'ṛ' | 'ṝ' | 'ḷ' | 'ḹ' | 'ṅ' | 'ñ' | 'ṭ' | 'ḍ' | 'ṇ' | 'ś' | 'ṣ' | 'ṁ' | 'ṃ' | 'ḥ'
    )
}

fn is_capital(c: char) -> bool {
    c.is_ascii_uppercase() || matches!(c, 'Ā' | 'Ī' | 'Ū' | 'Ṛ' | 'Ṃ' | 'Ś' | 'Ṣ' | 'Ṇ' | 'Ṭ' | 'Ḍ')
}

/// letters a–z only, without marks, lowercase («Kṛṣṇa» → «krsna»)
pub fn letters(s: &str) -> String {
    s.nfd().filter(|c| !is_combining_mark(*c)).flat_map(|c| c.to_lowercase()).filter(|c| c.is_ascii_lowercase()).collect()
}

#[derive(Clone, Copy, PartialEq)]
enum Sk {
    Null,
    Yes,
    Maybe,
    No,
}

struct Detector {
    english: HashSet<&'static str>,
    not_sanskrit: Regex,
    dots: Regex,
    synonyms: Regex,
    synonyms2: Regex,
    numbered1: Regex,
    numbered2: Regex,
}

impl Detector {
    fn new() -> Self {
        Detector {
            english: ENGLISH.split(' ').collect(),
            not_sanskrit: Regex::new(r"[aeiou]{3}|th|ing$|tion|ly$|ed$|s$").unwrap(),
            dots: Regex::new(r"\.{4,}|…{2}").unwrap(),
            synonyms: Regex::new(r"\S--\S").unwrap(),
            synonyms2: Regex::new(r"\S\s[–—]\s\S+;").unwrap(),
            numbered1: Regex::new(r"sakh[īi]s?\b.*\(\d\)").unwrap(),
            numbered2: Regex::new(r"\(\d\)\s.*\(\d\)\s.*\(\d\)").unwrap(),
        }
    }

    fn kind(&self, w: &str) -> Sk {
        let b: String = w.chars().filter(|c| c.is_alphabetic() || *c == '-').collect();
        if b.is_empty() {
            return Sk::Null;
        }
        if b.chars().any(is_iast) {
            return Sk::Yes;
        }
        let low = b.to_lowercase();
        if self.english.contains(low.as_str()) {
            return Sk::No;
        }
        let n = b.chars().count();
        if b.chars().next().is_some_and(|c| c.is_ascii_uppercase()) && n > 3 && !b.contains('-') {
            return Sk::No;
        }
        if b.contains('-') || n <= 3 {
            return Sk::Maybe;
        }
        if b.chars().all(|c| c.is_ascii_lowercase()) && !self.not_sanskrit.is_match(&b) {
            Sk::Maybe
        } else {
            Sk::No
        }
    }

    /// runs of Sanskrit words (≥ 8 words, ≥ half of them with diacritics) in the paragraphs of a text
    fn runs(&self, text: &str) -> Vec<String> {
        let mut out = vec![];
        for para in text.split('\n') {
            let toks: Vec<&str> = para.split_whitespace().collect();
            let kinds: Vec<Sk> = toks.iter().map(|t| self.kind(t)).collect();
            let mut i = 0;
            while i < toks.len() {
                if kinds[i] != Sk::Yes {
                    i += 1;
                    continue;
                }
                let (mut j, mut last) = (i, i);
                while j < toks.len() {
                    match kinds[j] {
                        Sk::No => break,
                        Sk::Yes => last = j,
                        _ => {}
                    }
                    j += 1;
                }
                let n = last + 1 - i;
                let dia = kinds[i..=last].iter().filter(|k| **k == Sk::Yes).count();
                if n >= 8 && dia * 2 >= n {
                    out.push(toks[i..=last].join(" "));
                }
                i = last + 1;
            }
        }
        out
    }

    /// clean one run: no index dots, no word-by-word synonyms, no titles/numbers at the edges
    fn refine(&self, run: &str) -> Option<String> {
        if self.dots.is_match(run) || self.synonyms.is_match(run) || self.synonyms2.is_match(run) || run.matches(';').count() >= 3 {
            return None;
        }
        if self.numbered1.is_match(run) || self.numbered2.is_match(run) {
            return None;
        }
        let mut t: Vec<&str> = run.split_whitespace().collect();
        let starts_bad = |w: &str| w.chars().next().is_some_and(|c| is_capital(c) || c.is_ascii_digit() || c == '(');
        while t.first().is_some_and(|w| starts_bad(w)) {
            t.remove(0);
        }
        // a label before the verse («dāsa: …», «Śikṣāṣṭaka: …») and a citation after it («… (Gītā 18.66)», «— Śrī …»)
        if let Some(p) = t.iter().take(4).position(|w| w.ends_with(':')) {
            t.drain(..=p);
        }
        if let Some(p) = t.iter().position(|w| (w.starts_with('(') && w.chars().nth(1).is_some_and(is_capital)) || *w == "—" || *w == "–") {
            t.truncate(p);
        }
        for w in t.iter_mut() {
            *w = w.trim_start_matches(['“', '"', '«', '‘']);
        }
        let ends_bad = |w: &str| {
            !w.contains('|')
                && !w.contains('।')
                && (w.chars().all(|c| c.is_ascii_digit() || "()-–.,;:".contains(c)) || w.chars().next().is_some_and(is_capital))
        };
        while t.last().is_some_and(|w| ends_bad(w)) {
            t.pop();
        }
        if t.len() < 8 || t.len() > 90 {
            return None;
        }
        // a list of names or terms («brahma-gāyatrī, guru-mantra, guru-gāyatrī, gaura-mantra, …»): five or more comma pieces,
        // 80 % of them of one or two words. Songs with commas («śrī rūpa mañjarī, saṅge jābo kabe, …») have longer pieces and stay.
        {
            let mut pieces: Vec<usize> = vec![0];
            for w in &t {
                *pieces.last_mut().unwrap() += 1;
                if w.ends_with(',') {
                    pieces.push(0);
                }
            }
            pieces.retain(|n| *n > 0);
            if pieces.len() >= 5 && pieces.iter().filter(|n| **n <= 2).count() * 5 >= pieces.len() * 4 {
                return None;
            }
        }
        let upper = t.iter().filter(|w| w.chars().next().is_some_and(is_capital)).count();
        if upper * 5 > t.len() {
            return None;
        }
        let dia = t.iter().filter(|w| w.chars().any(is_iast)).count();
        if dia * 10 < t.len() * 4 {
            return None;
        }
        Some(t.join(" "))
    }
}

/// The works in the order in which a verse is theirs: the ones that quote others go last, so that «sarva-dharmān
/// parityajya» is BG 18.66 and not CC Madhya 8.63 (Whisper, 25-12-2026).
const WORKS: [&str; 14] =
    ["BG", "SB", "Īśo", "Śikṣāṣṭaka", "Manaḥ-śikṣā", "NOI", "Vilāpa", "PBC", "BRS", "Padyāvalī", "HBV", "CC Ādi", "CC Madhya", "CC Antya"];

/// Where a reference goes among several of the same verse: its work, then its chapter and verse.
fn origin(reference: &str) -> (usize, Vec<u32>) {
    let work = WORKS.iter().position(|w| reference.strip_prefix(w).is_some_and(|r| r.starts_with(' '))).unwrap_or(WORKS.len());
    (work, reference.split(|c: char| !c.is_ascii_digit()).filter_map(|n| n.parse().ok()).collect())
}

struct Entry {
    best: String,
    reference: Option<String>,
    places: HashSet<(i64, i64)>,
}

fn dia_count(s: &str) -> usize {
    s.chars().filter(|c| is_iast(*c)).count()
}

#[derive(Serialize)]
pub struct BuildInfo {
    pub verses: usize,
    pub in_several_texts: usize,
}

const WINDOW: usize = 36;

/// Two spellings are the same verse when each one has this much of the other.
const SAME: f64 = 0.6;
/// The pieces of eight letters of a verse, to compare it with another one (a letter spelled in another way spoils only a few).
fn pieces(f: &str) -> HashSet<&[u8]> {
    f.as_bytes().windows(8).collect()
}
/// How much of `a` is in `b`.
fn part_in(a: &str, b: &str) -> f64 {
    let (a, b) = (pieces(a), pieces(b));
    if a.is_empty() { 0.0 } else { a.intersection(&b).count() as f64 / a.len() as f64 }
}
fn same_verse(a: &str, b: &str) -> bool {
    a == b || (part_in(a, b) >= SAME && part_in(b, a) >= SAME)
}

/// how the index is made: another number when it changes, and the one made before is made again
const MADE: &str = "2";

struct Out {
    best: String,
    reference: Option<String>,
    keys: String,
    variants: usize,
    places: Vec<(i64, i64)>,
    docs: usize,
}

/// What the index will have, read from the whole library: some 20 seconds (it only reads).
pub struct Gathered {
    outs: Vec<Out>,
    sig: String,
}

/// Rebuild the whole index. Returns how many distinct verses there are.
#[cfg(test)]
pub fn build(conn: &mut Connection) -> rusqlite::Result<BuildInfo> {
    let found = gather(conn)?;
    write(conn, found)
}

pub fn gather(conn: &Connection) -> rusqlite::Result<Gathered> {
    let det = Detector::new();
    let sig = signature(conn); // before reading: a change while it runs makes it stale again
    let mut by_f: HashMap<String, Entry> = HashMap::new();

    // 1. the verses of «Versos» (Vedabase): seeds, with their reference
    {
        let mut st = conn.prepare(
            "SELECT s.doc_id, s.ordinal, s.text FROM sections s JOIN docs d ON d.id = s.doc_id WHERE d.deleted IS NULL AND d.dir LIKE 'Versos%'",
        )?;
        let mut rows = st.query([])?;
        let block = Regex::new(r"^::: verse ([^\n]+)\n([\s\S]*?)\n:::").unwrap();
        while let Some(r) = rows.next()? {
            let (doc, ord, text): (i64, i64, String) = (r.get(0)?, r.get(1)?, r.get(2)?);
            let Some(m) = block.captures(&text) else { continue };
            let lines: Vec<&str> = m[2].lines().map(str::trim).filter(|l| !l.is_empty()).collect();
            let f = letters(&lines.join(" "));
            if f.len() < 30 {
                continue;
            }
            let reference = m[1].trim().to_string();
            let e = by_f.entry(f).or_insert_with(|| Entry { best: lines.join("\n"), reference: Some(reference.clone()), places: HashSet::new() });
            // letter by letter the same in several books: the one it comes from
            if e.reference.as_ref().is_some_and(|r| origin(&reference) < origin(r)) {
                *e = Entry { best: lines.join("\n"), reference: Some(reference), places: std::mem::take(&mut e.places) };
            }
            e.places.insert((doc, ord));
        }
    }

    // 2. verses found in the running text of everything else
    {
        let mut st = conn.prepare(
            "SELECT s.doc_id, s.ordinal, s.text FROM sections s JOIN docs d ON d.id = s.doc_id WHERE d.deleted IS NULL AND d.dir NOT LIKE 'Versos%'",
        )?;
        let mut rows = st.query([])?;
        while let Some(r) = rows.next()? {
            let (doc, ord, text): (i64, i64, String) = (r.get(0)?, r.get(1)?, r.get(2)?);
            let text: String = text.nfc().collect();
            for run in det.runs(&text) {
                let Some(v) = det.refine(&run) else { continue };
                let f = letters(&v);
                if f.len() < 30 {
                    continue;
                }
                let e = by_f.entry(f).or_insert_with(|| Entry { best: v.clone(), reference: None, places: HashSet::new() });
                if e.reference.is_none() && dia_count(&v) > dia_count(&e.best) {
                    e.best = v;
                }
                e.places.insert((doc, ord));
            }
        }
    }

    // 3. the spellings of the same verse, together. A verse of the books of verses with the others that are the same one;
    // then, what quotes it: a piece of it, or a text with several verses in a row, which goes with each of them (joined
    // through it, they would become one: CC Ādi 1.6 came up for the words of BG 18.66).
    let mut items: Vec<(String, Entry)> = by_f.into_iter().filter(|(_, e)| !e.best.contains(" · ")).collect();
    items.sort_by(|a, b| a.0.cmp(&b.0));
    let mut parent: Vec<usize> = (0..items.len()).collect();
    fn find(p: &mut [usize], mut i: usize) -> usize {
        while p[i] != i {
            p[i] = p[p[i]];
            i = p[i];
        }
        i
    }
    // who has each long piece (refrains and endings that many verses have say nothing)
    let mut having: HashMap<&str, Vec<usize>> = HashMap::new();
    for (i, (f, _)) in items.iter().enumerate() {
        for p in 0..f.len().saturating_sub(WINDOW - 1) {
            let l = having.entry(&f[p..p + WINDOW]).or_default();
            if l.last() != Some(&i) {
                l.push(i);
            }
        }
    }
    having.retain(|_, l| l.len() > 1 && l.len() <= 40);
    // the verses of the books that share one with each
    let mut near: Vec<Vec<usize>> = vec![vec![]; items.len()];
    for l in having.values() {
        for &j in l.iter().filter(|&&j| items[j].1.reference.is_some()) {
            for &i in l {
                if i != j && !near[i].contains(&j) {
                    near[i].push(j);
                }
            }
        }
    }
    let grams: Vec<Option<HashSet<&[u8]>>> = items.iter().enumerate().map(|(i, (f, e))| (e.reference.is_some() || !near[i].is_empty()).then(|| pieces(f))).collect();
    let mut quoted_by: HashMap<usize, Vec<usize>> = HashMap::new();
    let mut alone: Vec<usize> = vec![];
    for i in 0..items.len() {
        let mut said: HashSet<&[u8]> = HashSet::new();
        for &j in &near[i] {
            let (Some(a), Some(b)) = (&grams[i], &grams[j]) else { continue };
            let common: Vec<&[u8]> = a.intersection(b).copied().collect();
            let (of_a, of_b) = (common.len() as f64 / a.len() as f64, common.len() as f64 / b.len() as f64);
            if items[i].1.reference.is_some() && of_a >= SAME && of_b >= SAME {
                let (x, y) = (find(&mut parent, i), find(&mut parent, j));
                parent[x] = y;
            } else if of_a >= SAME || of_b >= SAME {
                quoted_by.entry(j).or_default().push(i);
                said.extend(common);
            }
        }
        // what is of no book, or has something else besides
        if items[i].1.reference.is_none() && grams[i].as_ref().is_none_or(|a| (said.len() as f64) < 0.7 * a.len() as f64) {
            alone.push(i);
        }
    }
    let is_alone: HashSet<usize> = alone.iter().copied().collect();
    for l in having.values() {
        let mut l = l.iter().copied().filter(|i| is_alone.contains(i));
        if let Some(first) = l.next() {
            for i in l {
                let (a, b) = (find(&mut parent, i), find(&mut parent, first));
                parent[a] = b;
            }
        }
    }
    let mut groups: HashMap<usize, Vec<usize>> = HashMap::new();
    for i in (0..items.len()).filter(|i| items[*i].1.reference.is_some() || is_alone.contains(i)) {
        let r = find(&mut parent, i);
        groups.entry(r).or_default().push(i);
    }

    let mut outs: Vec<Out> = vec![];
    for (_, members) in groups {
        let mut places: HashSet<(i64, i64)> = HashSet::new();
        let quotes: HashSet<usize> = members.iter().filter_map(|m| quoted_by.get(m)).flatten().copied().collect();
        for m in members.iter().chain(&quotes) {
            places.extend(items[*m].1.places.iter().copied());
        }
        let docs = places.iter().map(|p| p.0).collect::<HashSet<_>>().len();
        let mut refs: Vec<&String> = members.iter().filter_map(|&m| items[m].1.reference.as_ref()).collect();
        refs.sort_by_cached_key(|r| origin(r));
        let (best, reference) = if let Some(rf) = refs.first() {
            let m = members.iter().find(|&&m| items[m].1.reference.as_ref() == Some(*rf)).unwrap();
            (items[*m].1.best.clone(), Some((*rf).clone()))
        } else {
            let mut lens: Vec<usize> = members.iter().map(|&m| items[m].1.best.chars().count()).collect();
            lens.sort();
            let med = lens[lens.len() / 2] as f64;
            let mut cands: Vec<usize> =
                members.iter().copied().filter(|&m| (items[m].1.best.chars().count() as f64) >= med * 0.8 && (items[m].1.best.chars().count() as f64) <= med * 1.25).collect();
            if cands.is_empty() {
                cands = members.clone();
            }
            let ratio = |m: usize| dia_count(&items[m].1.best) as f64 / items[m].1.best.chars().count().max(1) as f64;
            cands.sort_by(|a, b| ratio(*b).partial_cmp(&ratio(*a)).unwrap_or(std::cmp::Ordering::Equal).then(items[*a].1.best.cmp(&items[*b].1.best)));
            (items[cands[0]].1.best.clone(), None)
        };
        // (what quotes it helps to find it when it is as long: another spelling)
        let own = letters(&best).len();
        let others = quotes.iter().filter(|&&m| reference.is_some() && items[m].0.len() * 4 <= own * 5);
        let keys = members.iter().chain(others).map(|&m| items[m].0.as_str()).collect::<HashSet<_>>().into_iter().collect::<Vec<_>>().join("|");
        let mut pl: Vec<(i64, i64)> = places.into_iter().collect();
        pl.sort();
        pl.truncate(300);
        outs.push(Out { best, reference, keys, variants: members.len(), places: pl, docs });
    }
    outs.sort_by(|a, b| b.docs.cmp(&a.docs).then(a.best.cmp(&b.best)));
    Ok(Gathered { outs, sig })
}

/// Writes it (derived tables: dropped and made again).
pub fn write(conn: &mut Connection, Gathered { outs, sig }: Gathered) -> rusqlite::Result<BuildInfo> {
    let several = outs.iter().filter(|o| o.docs >= 2).count();
    let tx = conn.transaction()?;
    tx.execute_batch(
        "DROP TABLE IF EXISTS verse_index_places; DROP TABLE IF EXISTS verse_index;
         CREATE TABLE verse_index(id INTEGER PRIMARY KEY, best TEXT NOT NULL, reference TEXT, keys TEXT NOT NULL, docs INTEGER NOT NULL, variants INTEGER NOT NULL);
         CREATE TABLE verse_index_places(verse_id INTEGER NOT NULL, doc_id INTEGER NOT NULL, ordinal INTEGER NOT NULL);
         CREATE INDEX verse_index_places_v ON verse_index_places(verse_id);",
    )?;
    {
        let mut iv = tx.prepare("INSERT INTO verse_index(id, best, reference, keys, docs, variants) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")?;
        let mut ip = tx.prepare("INSERT INTO verse_index_places(verse_id, doc_id, ordinal) VALUES (?1, ?2, ?3)")?;
        for (i, o) in outs.iter().enumerate() {
            let id = i as i64 + 1;
            iv.execute(params![id, o.best, o.reference, o.keys, o.docs as i64, o.variants as i64])?;
            for (d, ord) in &o.places {
                ip.execute(params![id, d, ord])?;
            }
        }
    }
    crate::db::set_meta(&tx, "verse_index", &format!("{}", outs.len()))?;
    crate::db::set_meta(&tx, "verse_index_sig", &sig)?;
    crate::db::set_meta(&tx, "verse_index_at", &now_secs().to_string())?;
    crate::db::set_meta(&tx, "verse_index_made", MADE)?;
    tx.commit()?;
    Ok(BuildInfo { verses: outs.len(), in_several_texts: several })
}

#[derive(Serialize)]
pub struct VersePlace {
    pub doc_id: i64,
    pub ordinal: i64,
    pub title: String,
    pub dir: String,
    pub heading: Option<String>,
}

/// The same verse in another of the books of verses.
#[derive(Serialize)]
pub struct VerseAlso {
    pub reference: String,
    pub doc_id: i64,
    pub ordinal: i64,
}

#[derive(Serialize)]
pub struct VerseHit {
    /// in the index (0 = it is not there: too short, or the index is not made yet)
    pub id: i64,
    /// its lines
    pub best: String,
    pub reference: Option<String>,
    /// where it is in the books of verses
    pub doc_id: Option<i64>,
    pub ordinal: Option<i64>,
    pub translation: Option<String>,
    /// the translation is of the same verse in another book («CC Madhya 19.167»)
    pub translation_of: Option<String>,
    pub synonyms: Option<String>,
    /// the other books of verses that have it, its own work first
    pub also: Vec<VerseAlso>,
    /// the texts of the library that quote it (the books of verses apart)
    pub docs: i64,
    pub places: Vec<VersePlace>,
}

/// A verse as it is in the collection «Versos»: «::: verse REF», its lines, «:::», the translation and the synonyms.
struct Seed {
    doc_id: i64,
    ordinal: i64,
    reference: String,
    lines: String,
    translation: Option<String>,
    synonyms: Option<String>,
}

impl Seed {
    fn read(doc_id: i64, ordinal: i64, text: &str) -> Option<Seed> {
        let text = text.replace("\r\n", "\n");
        let (reference, rest) = text.strip_prefix("::: verse ")?.split_once('\n')?;
        let (lines, rest) = rest.split_once("\n:::")?;
        let part = |mark: &str| {
            let s = rest.split_once(mark)?.1;
            let s = s.split_once("\n\n*Synonyms.*").map_or(s, |x| x.0).trim();
            (!s.is_empty()).then(|| s.to_string())
        };
        Some(Seed {
            doc_id,
            ordinal,
            reference: reference.trim().to_string(),
            lines: lines.lines().map(str::trim).filter(|l| !l.is_empty()).collect::<Vec<_>>().join("\n"),
            translation: part("**Translation.**"),
            synonyms: part("*Synonyms.*"),
        })
    }
    /// from Vedabase: with the verse in its own lines (those of the Ślokāmṛtam are cut anywhere)
    fn in_lines(&self) -> bool {
        ["BG ", "SB ", "Īśo ", "NOI ", "CC "].iter().any(|w| self.reference.starts_with(w))
    }
}

/// what the library looks like now (texts, sizes, last change): the index is out of date when it differs from the one it was built with
fn signature(conn: &Connection) -> String {
    conn.query_row("SELECT count(*), COALESCE(sum(size), 0), COALESCE(max(modified), '') FROM docs WHERE deleted IS NULL", [], |r| {
        Ok(format!("{}|{}|{}", r.get::<_, i64>(0)?, r.get::<_, i64>(1)?, r.get::<_, String>(2)?))
    })
    .unwrap_or_default()
}

fn now_secs() -> i64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs() as i64).unwrap_or(0)
}

#[derive(Serialize)]
pub struct Status {
    /// verses in the index (0 = not built yet)
    pub verses: i64,
    /// the library changed after the index was built
    pub stale: bool,
    /// hours since it was built (a great many, if it was made in another way: MADE)
    pub age_hours: i64,
}

pub fn status(conn: &Connection) -> Status {
    let verses = crate::db::get_meta(conn, "verse_index").ok().flatten().and_then(|v| v.parse().ok()).unwrap_or(0);
    let sig = crate::db::get_meta(conn, "verse_index_sig").ok().flatten();
    let at: i64 = crate::db::get_meta(conn, "verse_index_at").ok().flatten().and_then(|v| v.parse().ok()).unwrap_or(0);
    if verses > 0 && crate::db::get_meta(conn, "verse_index_made").ok().flatten().as_deref() != Some(MADE) {
        return Status { verses, stale: true, age_hours: 9999 };
    }
    Status { verses, stale: sig.as_deref().is_some_and(|b| b != signature(conn).as_str()), age_hours: if at > 0 { (now_secs() - at).max(0) / 3600 } else { 0 } }
}

/// The lines of a verse read in the middle of a text: without the marks of the italics («*śuddha-sattva-viśeṣātmā … kīrtitā* | …»).
fn in_running_text(v: &str) -> String {
    let v = v.replace(['*', '_', '\\'], "");
    v.split(['|', '\n']).map(str::trim).filter(|l| !l.is_empty()).collect::<Vec<_>>().join("\n")
}

/// A verse of the index (`id`), or one of the books of verses that is not in it (`main`), ready to be shown. The one
/// shown is `main` or, if none is asked for, the one that has the words (`q`) in the work it comes from.
fn card(conn: &Connection, id: Option<i64>, main: Option<(i64, i64)>, q: &str) -> rusqlite::Result<Option<VerseHit>> {
    let mut places: Vec<(VersePlace, bool)> = match id {
        None => vec![],
        Some(id) => conn
            .prepare_cached(
                "SELECT p.doc_id, p.ordinal, d.title, d.dir, s.heading, d.collection = 'Versos' FROM verse_index_places p
                 JOIN docs d ON d.id = p.doc_id LEFT JOIN sections s ON s.doc_id = p.doc_id AND s.ordinal = p.ordinal
                 WHERE p.verse_id = ?1 AND d.deleted IS NULL ORDER BY d.dir, d.title, p.ordinal",
            )?
            .query_map([id], |r| {
                Ok((VersePlace { doc_id: r.get(0)?, ordinal: r.get(1)?, title: r.get(2)?, dir: r.get(3)?, heading: r.get(4)? }, r.get(5)?))
            })?
            .collect::<Result<_, _>>()?,
    };
    let mut at: Vec<(i64, i64)> = places.iter().filter(|(_, verses)| *verses).map(|(p, _)| (p.doc_id, p.ordinal)).collect();
    places.retain(|(_, verses)| !*verses);
    if let Some(m) = main.filter(|m| !at.contains(m)) {
        at.push(m);
    }
    let mut seeds: Vec<Seed> = vec![];
    {
        let mut st = conn.prepare_cached(
            "SELECT s.text FROM sections s JOIN docs d ON d.id = s.doc_id WHERE s.doc_id = ?1 AND s.ordinal = ?2 AND d.deleted IS NULL",
        )?;
        for (doc, ord) in at {
            let text: Option<String> = st.query_row([doc, ord], |r| r.get(0)).optional()?;
            seeds.extend(text.and_then(|t| Seed::read(doc, ord, &t)));
        }
    }
    // (the verse of the entry goes before the ones that have it with another one)
    let own: Option<String> = match id {
        Some(id) => conn.prepare_cached("SELECT best FROM verse_index WHERE id = ?1")?.query_row([id], |r| r.get(0)).optional()?,
        None => None,
    };
    let own = own.map(|b| letters(&b));
    seeds.sort_by_cached_key(|s| {
        let l = letters(&s.lines);
        (Some((s.doc_id, s.ordinal)) != main, !l.contains(q), own.as_deref().is_some_and(|o| !same_verse(o, &l)), origin(&s.reference))
    });
    let docs = places.iter().map(|(p, _)| p.doc_id).collect::<HashSet<_>>().len() as i64;
    places.truncate(80);
    let places = places.into_iter().map(|(p, _)| p).collect();
    let Some(first) = seeds.first() else {
        // found only in the running text: as it was read there
        let Some(id) = id else { return Ok(None) };
        let best: Option<String> = conn.query_row("SELECT best FROM verse_index WHERE id = ?1", [id], |r| r.get(0)).optional()?;
        return Ok(best.map(|best| VerseHit {
            id,
            best: in_running_text(&best),
            reference: None,
            doc_id: None,
            ordinal: None,
            translation: None,
            translation_of: None,
            synonyms: None,
            also: vec![],
            docs,
            places,
        }));
    };
    // without a translation of its own, that of the same verse in another book; and its lines, if it says the same
    let same = letters(&first.lines);
    let whole = (first.translation.is_none()).then(|| seeds.iter().find(|s| s.translation.is_some() && same_verse(&same, &letters(&s.lines)))).flatten();
    let lines = if first.in_lines() { None } else { seeds.iter().find(|s| s.in_lines() && letters(&s.lines) == same) };
    let mut also: Vec<VerseAlso> = vec![];
    for s in &seeds[1..] {
        let l = letters(&s.lines);
        // (also the ones that have it with another one: «CC Madhya 22.57-58»)
        if s.reference != first.reference && !also.iter().any(|a| a.reference == s.reference) && (part_in(&same, &l) >= SAME || part_in(&l, &same) >= SAME) {
            also.push(VerseAlso { reference: s.reference.clone(), doc_id: s.doc_id, ordinal: s.ordinal });
        }
    }
    also.sort_by_cached_key(|a| origin(&a.reference));
    also.truncate(8);
    Ok(Some(VerseHit {
        id: id.unwrap_or(0),
        best: lines.unwrap_or(first).lines.clone(),
        reference: Some(first.reference.clone()),
        doc_id: Some(first.doc_id),
        ordinal: Some(first.ordinal),
        translation: first.translation.clone().or_else(|| whole?.translation.clone()),
        translation_of: whole.map(|s| s.reference.clone()),
        // (those of the Ślokāmṛtam have lost letters: «uddha-sattva»)
        synonyms: lines.and_then(|s| s.synonyms.clone()).or_else(|| first.synonyms.clone()).or_else(|| whole?.synonyms.clone()),
        also,
        docs,
        places,
    }))
}

/// Of the entries of the index where a place is (one that has two verses together is in the entry of each), its own.
fn own_entry(conn: &Connection, (doc, ord): (i64, i64), ids: &[i64]) -> rusqlite::Result<Option<i64>> {
    let text: Option<String> = conn.query_row("SELECT text FROM sections WHERE doc_id = ?1 AND ordinal = ?2", [doc, ord], |r| r.get(0)).optional()?;
    let Some(seed) = text.and_then(|t| Seed::read(doc, ord, &t)) else { return Ok(ids.first().copied()) };
    let f = letters(&seed.lines);
    for &id in ids {
        let keys: String = conn.query_row("SELECT keys FROM verse_index WHERE id = ?1", [id], |r| r.get(0))?;
        if keys.split('|').any(|k| k == f) {
            return Ok(Some(id));
        }
    }
    Ok(ids.first().copied())
}

/// The verses at these places of the books of verses (a reference, a whole chapter), in the same order.
pub fn at(conn: &Connection, places: &[(i64, i64)]) -> rusqlite::Result<Vec<VerseHit>> {
    let mut ids: HashMap<(i64, i64), Vec<i64>> = HashMap::new();
    if status(conn).verses > 0 {
        // (one pass over the table: it has no index by text)
        let texts: HashSet<i64> = places.iter().map(|p| p.0).collect();
        let list = texts.iter().map(i64::to_string).collect::<Vec<_>>().join(",");
        let mut st = conn.prepare(&format!("SELECT doc_id, ordinal, verse_id FROM verse_index_places WHERE doc_id IN ({list})"))?;
        let mut rows = st.query([])?;
        while let Some(r) = rows.next()? {
            ids.entry((r.get(0)?, r.get(1)?)).or_default().push(r.get(2)?);
        }
    }
    let mut out = vec![];
    for p in places {
        let id = match ids.get(p).map(Vec::as_slice) {
            None => None,
            Some([one]) => Some(*one),
            Some(several) => own_entry(conn, *p, several)?,
        };
        out.extend(card(conn, id, Some(*p), "")?);
    }
    Ok(out)
}

/// The verse of the day on Home: one of those quoted in the texts of that record or, if they quote none, one of the most
/// quoted in the library. The same one the whole day.
#[derive(Serialize)]
pub struct VerseOfDay {
    pub verse: VerseHit,
    /// it is in the texts of the record
    pub theirs: bool,
}

pub fn of_day(conn: &Connection, person: Option<i64>, day: i64) -> rusqlite::Result<Option<VerseOfDay>> {
    if status(conn).verses == 0 {
        return Ok(None);
    }
    let theirs: Vec<i64> = match person {
        None => vec![],
        Some(p) => conn
            .prepare(
                "SELECT v.id FROM verse_index v WHERE v.reference IS NOT NULL AND v.id IN
                   (SELECT x.verse_id FROM verse_index_places x JOIN docs d ON d.id = x.doc_id WHERE d.person_id = ?1 AND d.deleted IS NULL)
                 ORDER BY v.reference",
            )?
            .query_map([p], |r| r.get(0))?
            .collect::<Result<_, _>>()?,
    };
    let all: Vec<i64> = conn
        .prepare("SELECT id FROM (SELECT id, reference FROM verse_index WHERE reference IS NOT NULL ORDER BY docs DESC, reference LIMIT 120) ORDER BY reference")?
        .query_map([], |r| r.get(0))?
        .collect::<Result<_, _>>()?;
    for (list, theirs) in [(theirs, true), (all, false)] {
        // from the one of today on, the first that has a translation
        let from = if list.is_empty() { 0 } else { day.wrapping_mul(7919).rem_euclid(list.len() as i64) as usize };
        for &id in list[from..].iter().chain(&list[..from]) {
            if let Some(verse) = card(conn, Some(id), None, "")?.filter(|v| v.translation.is_some()) {
                return Ok(Some(VerseOfDay { verse, theirs }));
            }
        }
    }
    Ok(None)
}

/// verses that contain these words (with or without diacritics, a piece of a verse is enough): those of the books of
/// verses first, the most widespread first
pub fn search(conn: &Connection, query: &str, limit: usize) -> rusqlite::Result<Vec<VerseHit>> {
    let q = letters(query);
    if q.len() < 6 || status(conn).verses == 0 {
        return Ok(vec![]);
    }
    // (a very long one of no book is not a verse but the contents page of one, with the first line of each)
    let mut st = conn.prepare(
        "SELECT id, best, keys FROM verse_index WHERE keys LIKE ?1 AND (reference IS NOT NULL OR length(best) <= 260)
         ORDER BY reference IS NULL, docs DESC, id",
    )?;
    let mut rows = st.query([format!("%{q}%")])?;
    let mut out = vec![];
    while let Some(r) = rows.next()? {
        if out.len() >= limit {
            break;
        }
        // (nor what is said beside it, in a spelling that has several verses together)
        let (id, best, keys): (i64, String, String) = (r.get(0)?, r.get(1)?, r.get(2)?);
        let most = letters(&best).len() * 9 / 5 + 40;
        if keys.split('|').any(|k| k.len() <= most && k.contains(&q)) {
            out.extend(card(conn, Some(id), None, &q)?);
        }
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn folds_to_letters() {
        assert_eq!(letters("Kṛṣṇa, bhaktyā-vihīnā!"), "krsnabhaktyavihina");
    }

    #[test]
    fn finds_a_verse_and_cuts_label_and_citation() {
        let d = Detector::new();
        let text = "Intro in English about the praise of Tulasī. dāsa: bhaktyā vihīnā aparādha-lakṣaiḥ kṣiptāś ca kāmādi-taraṅga-madhye kṛpāmayi tvāṁ śaraṇaṁ prapannā vṛnde (Vṛndāṣṭaka 8) Devoid of devotion, I am tossed about.";
        let runs = d.runs(text);
        assert_eq!(runs.len(), 1);
        let v = d.refine(&runs[0]).expect("a verse");
        assert!(v.starts_with("bhaktyā vihīnā") && v.ends_with("vṛnde"), "{v}");
    }

    #[test]
    fn ignores_lists_of_terms_but_keeps_songs() {
        let d = Detector::new();
        assert!(d.refine("brahma-gāyatrī, guru-mantra, guru-gāyatrī, gaura-mantra, gaura-gāyatrī, kṛṣṇamantra, kāma-gāyatrī, pañca-tattva,").is_none());
        assert!(d.refine("śrī rūpa mañjarī, saṅge jābo kabe, rasa-sevā-śikṣā-tare tad-anugā ha’ye, rādhā-kuṇḍa-taṭe, rahibo harṣitāntare").is_some());
        // a song with commas keeps its longer pieces
        assert!(d.refine("kā̃hā ĵāū̃ kā̃hā gele kṛṣṇa pāū̃, kṛṣṇa binā prāṇa mora ĵāya, hā hā prabhu śrī-caitanya, kṛpā kara mora ĵāya").is_some());
    }

    #[test]
    fn index_knows_when_the_library_changed() {
        let mut conn = Connection::open_in_memory().unwrap();
        crate::db::init(&conn).unwrap();
        assert_eq!(status(&conn).verses, 0);
        build(&mut conn).unwrap();
        assert!(!status(&conn).stale);
        conn.execute("INSERT INTO docs(id, collection, dir, title, stem, kind, size) VALUES (9, 'Libros', 'Libros', 'Nuevo', 'nuevo', 'md', 5)", []).unwrap();
        assert!(status(&conn).stale);
        build(&mut conn).unwrap();
        assert!(!status(&conn).stale);
    }

    #[test]
    fn ignores_indexes_and_synonyms() {
        let d = Detector::new();
        assert!(d.refine("bhaktyā vihīnā aparādha-lakṣaiḥ........................ 219 bhāla nā khāibe āra paribe").is_none());
        assert!(d.refine("uṭhe--arises; hātī--an elephant; mātā--mad; upāḍe--uproots; vā--or; chiṇḍe--breaks").is_none());
    }

    #[test]
    fn builds_and_searches_in_a_small_database() {
        let mut conn = Connection::open_in_memory().unwrap();
        crate::db::init(&conn).unwrap();
        conn.execute("INSERT INTO docs(id, collection, dir, title, stem, kind) VALUES (1, 'Libros', 'Libros', 'Libro', 'libro', 'md')", []).unwrap();
        conn.execute(
            "INSERT INTO sections(doc_id, ordinal, heading, text) VALUES (1, 0, 'p. 1', 'Texto. bhaktyā vihīnā aparādha-lakṣaiḥ kṣiptāś ca kāmādi-taraṅga-madhye kṛpāmayi tvāṁ śaraṇaṁ prapannā vṛnde Fin.')",
            [],
        )
        .unwrap();
        let info = build(&mut conn).unwrap();
        assert_eq!(info.verses, 1);
        let hits = search(&conn, "bhaktya vihina aparadha", 10).unwrap();
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0].places[0].title, "Libro");
        assert!(search(&conn, "xyz", 10).unwrap().is_empty());
    }

    /// A library with the same verse in the Gītā, in the Caitanya-caritāmṛta and in the Ślokāmṛtam, and in a lecture.
    fn quoted() -> Connection {
        let mut conn = Connection::open_in_memory().unwrap();
        crate::db::init(&conn).unwrap();
        for (id, coll, title) in [(1, "Versos", "CC"), (2, "Versos", "BG"), (3, "Versos", "BRS"), (4, "Libros", "Charla")] {
            conn.execute("INSERT INTO docs(id, collection, dir, title, stem, kind) VALUES (?1, ?2, ?2, ?3, ?3, 'md')", params![id, coll, title]).unwrap();
        }
        let sarva = "sarva-dharmān parityajya\nmām ekaṁ śaraṇaṁ vraja\nahaṁ tvāṁ sarva-pāpebhyo\nmokṣayiṣyāmi mā śucaḥ";
        let anya = "anyābhilāṣitā-śūnyaṁ\njñāna-karmādy-anāvṛtam\nānukūlyena kṛṣṇānu-\nśīlanaṁ bhaktir uttamā";
        let block = |r: &str, lines: &str, rest: &str| format!("::: verse {r}\n{lines}\n:::\n\n{rest}");
        for (doc, ord, r, text) in [
            (1, 0, "CC Madhya 8.63", block("CC Madhya 8.63", sarva, "**Translation.** As stated in Scripture.\n\n*Synonyms.* sarva — all\n")),
            (1, 1, "CC Madhya 19.167", block("CC Madhya 19.167", anya, "**Translation.** When devotion develops.\n")),
            (2, 0, "BG 18.66", block("BG 18.66", sarva, "**Translation.** Abandon all varieties of religion.\n")),
            (3, 0, "BRS 1.1.11", block("BRS 1.1.11", &anya.replace("anāvṛtam\n", "anāvṛtam "), "*Synonyms.* anya — other\n")),
            (4, 0, "", format!("He said: {} And so on.", sarva.replace('\n', " "))),
        ] {
            conn.execute("INSERT INTO sections(doc_id, ordinal, heading, text) VALUES (?1, ?2, ?3, ?4)", params![doc, ord, r, text]).unwrap();
        }
        build(&mut conn).unwrap();
        conn
    }

    #[test]
    fn a_verse_is_of_the_book_it_comes_from() {
        let conn = quoted();
        let hits = search(&conn, "sarva dharman parityajya", 10).unwrap();
        assert_eq!(hits.len(), 1);
        let v = &hits[0];
        assert_eq!((v.reference.as_deref(), v.doc_id, v.docs), (Some("BG 18.66"), Some(2), 1));
        assert_eq!(v.translation.as_deref(), Some("Abandon all varieties of religion."));
        assert_eq!(v.also.iter().map(|a| a.reference.as_str()).collect::<Vec<_>>(), ["CC Madhya 8.63"]);
        // the other book of verses is not one more text that quotes it
        assert_eq!(v.places.iter().map(|p| p.title.as_str()).collect::<Vec<_>>(), ["Charla"]);
    }

    /// CC Madhya 22.57-58 has BG 18.64 and 18.65 together, and a lecture says 18.65 and 18.66 one after the other.
    #[test]
    fn verses_said_together_stay_apart() {
        let mut conn = quoted();
        let guhya = "sarva-guhyatamaṁ bhūyaḥ\nśṛṇu me paramaṁ vacaḥ\niṣṭo ’si me dṛḍham iti\ntato vakṣyāmi te hitam";
        let man = "man-manā bhava mad-bhakto\nmad-yājī māṁ namaskuru\nmām evaiṣyasi satyaṁ te\npratijāne priyo ’si me";
        let sarva = "sarva-dharmān parityajya mām ekaṁ śaraṇaṁ vraja ahaṁ tvāṁ sarva-pāpebhyo mokṣayiṣyāmi mā śucaḥ";
        for (doc, ord, r, text) in [
            (2, 1, "BG 18.64", format!("::: verse BG 18.64\n{guhya}\n:::\n\n**Translation.** The most confidential part.\n")),
            (2, 2, "BG 18.65", format!("::: verse BG 18.65\n{man}\n:::\n\n*Synonyms.* man — of Me\n")),
            (1, 2, "CC Madhya 22.57-58", format!("::: verse CC Madhya 22.57-58\n{guhya}\n{man}\n:::\n\n**Translation.** Both of them.\n")),
            (4, 1, "", format!("And then: {} {sarva} So He said.", man.replace('\n', " "))),
        ] {
            conn.execute("INSERT INTO sections(doc_id, ordinal, heading, text) VALUES (?1, ?2, ?3, ?4)", params![doc, ord, r, text]).unwrap();
        }
        build(&mut conn).unwrap();
        let refs = |q: &str| search(&conn, q, 10).unwrap().iter().map(|v| v.reference.clone().unwrap()).collect::<Vec<_>>();
        assert_eq!(refs("sarva dharman parityajya"), ["BG 18.66"]);
        assert_eq!(refs("man mana bhava mad bhakto"), ["BG 18.65", "CC Madhya 22.57-58"]);
        let v = &at(&conn, &[(2, 2), (1, 2), (2, 0)]).unwrap();
        // the two together are not its translation
        assert_eq!((v[0].reference.as_deref(), v[0].translation.as_deref(), v[0].docs), (Some("BG 18.65"), None, 1));
        assert_eq!(v[0].also.iter().map(|a| a.reference.as_str()).collect::<Vec<_>>(), ["CC Madhya 22.57-58"]);
        assert_eq!((v[1].reference.as_deref(), v[1].translation.as_deref()), (Some("CC Madhya 22.57-58"), Some("Both of them.")));
        assert_eq!(v[1].also.iter().map(|a| a.reference.as_str()).collect::<Vec<_>>(), ["BG 18.64", "BG 18.65"]);
        // the lecture quotes both, each one once
        assert_eq!((v[2].docs, v[2].places.len()), (1, 2));
    }

    #[test]
    fn a_verse_read_in_a_text_has_no_marks() {
        assert_eq!(in_running_text("*śuddha-sattva-viśeṣātmā ratir mukhyeti kīrtitā* | *mukhyāpi dvi-vidhā*"), "śuddha-sattva-viśeṣātmā ratir mukhyeti kīrtitā\nmukhyāpi dvi-vidhā");
    }

    #[test]
    fn an_index_made_in_another_way_is_made_again() {
        let conn = quoted();
        assert!(!status(&conn).stale);
        conn.execute("DELETE FROM meta WHERE key = 'verse_index_made'", []).unwrap();
        let st = status(&conn);
        assert!(st.stale && st.age_hours >= 24 && st.verses > 0);
    }

    #[test]
    fn a_verse_without_translation_takes_that_of_the_same_one() {
        let conn = quoted();
        let v = &search(&conn, "anyabhilasita sunyam", 10).unwrap()[0];
        assert_eq!(v.reference.as_deref(), Some("BRS 1.1.11"));
        assert_eq!((v.translation.as_deref(), v.translation_of.as_deref()), (Some("When devotion develops."), Some("CC Madhya 19.167")));
        assert_eq!(v.best.lines().count(), 4, "in its lines: {}", v.best);
        assert_eq!(v.synonyms.as_deref(), Some("anya — other"));
        // the word for word of the one from Vedabase goes first, when it has it
        conn.execute("UPDATE sections SET text = text || '\n\n*Synonyms.* anya-abhilāṣitā — without material desires\n' WHERE heading = 'CC Madhya 19.167'", []).unwrap();
        let v = &search(&conn, "anyabhilasita sunyam", 10).unwrap()[0];
        assert_eq!((v.reference.as_deref(), v.synonyms.as_deref()), (Some("BRS 1.1.11"), Some("anya-abhilāṣitā — without material desires")));
    }

    #[test]
    fn a_verse_asked_for_by_its_place_is_that_one() {
        let conn = quoted();
        let hits = at(&conn, &[(1, 0), (2, 0), (9, 9)]).unwrap();
        assert_eq!(hits.iter().map(|v| v.reference.as_deref().unwrap()).collect::<Vec<_>>(), ["CC Madhya 8.63", "BG 18.66"]);
        assert_eq!(hits[0].also[0].reference, "BG 18.66");
        assert_eq!(hits[0].synonyms.as_deref(), Some("sarva — all"));
    }

    #[test]
    fn verse_of_the_day() {
        let conn = quoted();
        assert!(of_day(&Connection::open_in_memory().unwrap(), None, 1).is_ok_and(|v| v.is_none()));
        let a = of_day(&conn, None, 20000).unwrap().unwrap();
        assert!(!a.theirs && a.verse.translation.is_some());
        assert_eq!(of_day(&conn, None, 20000).unwrap().unwrap().verse.id, a.verse.id);
        // the lecture is of a record: its own verse
        conn.execute("UPDATE docs SET person_id = 7 WHERE id = 4", []).unwrap();
        let b = of_day(&conn, Some(7), 1).unwrap().unwrap();
        assert!(b.theirs);
        assert_eq!(b.verse.reference.as_deref(), Some("BG 18.66"));
    }

    #[test]
    fn works_in_their_order() {
        let mut refs = ["CC Antya 6.239", "CC Ādi 17.31", "BRS 1.2.10", "SB 10.14.8", "SB 2.9.33", "Śikṣāṣṭaka 3", "BG 18.66"];
        refs.sort_by_cached_key(|r| origin(r));
        assert_eq!(refs, ["BG 18.66", "SB 2.9.33", "SB 10.14.8", "Śikṣāṣṭaka 3", "BRS 1.2.10", "CC Ādi 17.31", "CC Antya 6.239"]);
    }
}
