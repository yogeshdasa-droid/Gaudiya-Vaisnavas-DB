//! The data base of verses (Whisper, 22-11 and 25-12-2026): every Sanskrit and Bengali verse found in the library, once,
//! with its reference, its translations, its word for word, its commentaries and the texts where it appears.
//!
//! DERIVED data (like the full-text index): the tables `verse_index…` are dropped and made again by `write` — nothing
//! here is ever the only copy of anything. Three sources: the collection «Versos» (Vedabase), a verse in each part; the
//! books that name each verse («### SB 3.3.1», «CB Ādi khaṇḍa 1.1»: verse_books.rs); and every other text, where the
//! verses are read in the middle of the prose (verse_read.rs). The spellings of the same verse (typos, trailing numbers,
//! cut-off lines) are grouped by long shared pieces of their folded letters.

use crate::verse_books::{self, Block, Spot};
use crate::{verse_cites, verse_tidy, verse_told, verse_works};
use crate::verse_read::{self, Reader};
use regex::Regex;
use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{LazyLock, Mutex};
use unicode_normalization::{char::is_combining_mark, UnicodeNormalization};

pub fn is_iast(c: char) -> bool {
    matches!(
        c.to_lowercase().next().unwrap_or(c),
        'ā' | 'ī' | 'ū' | 'ṛ' | 'ṝ' | 'ḷ' | 'ḹ' | 'ṅ' | 'ñ' | 'ṭ' | 'ḍ' | 'ṇ' | 'ś' | 'ṣ' | 'ṁ' | 'ṃ' | 'ḥ'
    )
}

/// letters a–z only, without marks, lowercase («Kṛṣṇa» → «krsna»)
pub fn letters(s: &str) -> String {
    if s.is_ascii() {
        return s.chars().filter(char::is_ascii_alphabetic).map(|c| c.to_ascii_lowercase()).collect();
    }
    s.nfd().filter(|c| !is_combining_mark(*c)).flat_map(|c| c.to_lowercase()).filter(|c| c.is_ascii_lowercase()).collect()
}

/// The works in the order in which a verse is theirs: the ones that quote others go last, so that «sarva-dharmān
/// parityajya» is BG 18.66 and not CC Madhya 8.63 (Whisper, 25-12-2026).
const WORKS: [&str; 17] = [
    "BG", "SB", "Īśo", "Śikṣāṣṭaka", "Manaḥ-śikṣā", "NOI", "Vilāpa", "PBC", "BRS", "Padyāvalī", "HBV", "CC Ādi", "CC Madhya", "CC Antya", "CB Ādi", "CB Madhya",
    "CB Antya",
];

/// Where a reference goes among several of the same verse: its work, then its chapter and verse.
fn origin(reference: &str) -> (usize, Vec<u32>) {
    let work = WORKS.iter().position(|w| reference.strip_prefix(w).is_some_and(|r| r.starts_with(' '))).unwrap_or(WORKS.len());
    (work, reference.split(|c: char| !c.is_ascii_digit()).filter_map(|n| n.parse().ok()).collect())
}

/// What a text says beside a verse.
#[derive(Clone)]
struct Note {
    /// how much it is worth: 0 the Ślokāmṛtam and the Gīti-guccha, 1 the books of Śrīla Nārāyaṇa Mahārāja, 2 other books,
    /// 3 the rest
    rank: u8,
    /// the number that the book gives it, if it is a book that numbers its verses: of those worth the same, the edition of the
    /// work goes before the books that quote it
    of: Option<String>,
    place: (i64, i64),
    cite: Option<verse_cites::Cite>,
    translation: Option<String>,
    synonyms: Option<String>,
    comment: Option<(Spot, Spot)>,
}

struct Entry {
    best: String,
    reference: Option<String>,
    /// 2: of the books of verses; 1: of a book that names each of its verses; 0: read in the middle of a text
    sure: u8,
    places: HashSet<(i64, i64)>,
    notes: Vec<Note>,
    /// what the books that name each of their verses call it («BRS 1.2.234», which is CC Madhya 17.136)
    named: Vec<String>,
    /// one of the Ślokāmṛtam or of the Gīti-guccha, where each verse is by itself: what has it with others is not taken for it
    apart: bool,
    /// how the texts write it, each way with its signs («namaḥ», «nāmaḥ»), and how many times
    ways: Vec<(String, u32, String)>,
    /// only books read from a photo of their pages have it so, and it may have slips: it never goes before what others write
    photo: bool,
}

impl Entry {
    fn new(best: String, reference: Option<String>, sure: u8) -> Self {
        Entry { best, reference, sure, places: HashSet::new(), notes: vec![], named: vec![], apart: false, ways: vec![], photo: false }
    }
    /// A text writes it so. (Of a way of writing it, the one that is in lines.)
    fn way(&mut self, verse: &str) {
        let signs: String = verse.chars().filter(|c| c.is_alphabetic()).flat_map(char::to_lowercase).collect();
        if let Some(w) = self.ways.iter_mut().find(|w| w.0 == signs) {
            w.1 += 1;
            if !w.2.contains('\n') && verse.contains('\n') {
                w.2 = verse.to_string();
            }
        } else if self.ways.len() < 24 {
            self.ways.push((signs, 1, verse.to_string()));
        }
    }
    /// The way that more texts have, of those with all or nearly all their signs (one more is a slip: «namo nāmaḥ»); in
    /// lines, if some text has it so.
    fn choose(&mut self) {
        let lines = self.best.contains('\n');
        let l: Vec<_> = self.ways.iter().filter(|w| w.2.contains('\n') == lines).map(|w| (dia_count(&w.0), w)).collect();
        let most = l.iter().map(|w| w.0).max().unwrap_or(0);
        if let Some((_, w)) = l.into_iter().filter(|w| w.0 * 100 >= most * 85).max_by_key(|(n, w)| (w.1, *n, std::cmp::Reverse(w.0.clone()))) {
            self.best = w.2.clone();
        }
    }
    /// (a verse that is everywhere: the notes of a few dozens of texts are enough)
    fn note(&mut self, n: Note) {
        if self.notes.len() < 50 || n.rank < 2 {
            self.notes.push(n);
        }
    }
}

/// Whether two verses are two of the same book, each one with its number: a work may say again, further on, nearly the same
/// words («Rādhā-rasa-sudhā-nidhi 173» and «242»). Those of a group («1.4.15-16») are not compared.
fn another_number(a: &str, b: &str) -> bool {
    let (Some(x), Some(y)) = (a.rsplit_once(' '), b.rsplit_once(' ')) else { return false };
    x.0 == y.0 && x.1 != y.1 && !x.1.contains('-') && !y.1.contains('-')
}

fn dia_count(s: &str) -> usize {
    s.chars().filter(|c| is_iast(*c)).count()
}

#[derive(Serialize)]
pub struct BuildInfo {
    pub verses: usize,
    pub in_several_texts: usize,
}

const WINDOW: usize = 24;

/// Two spellings are the same verse when each one has this much of the other.
const SAME: f64 = 0.6;
/// two verses with so little of one another have nothing in common
const NOTHING: f64 = 0.2;
/// The pieces of eight letters of a verse, to compare it with another one (a letter spelled in another way spoils only a few).
fn pieces(f: &str) -> HashSet<&[u8]> {
    f.as_bytes().windows(8).collect()
}
/// How much of `a` is in `b`.
pub fn part_in(a: &str, b: &str) -> f64 {
    let (a, b) = (pieces(a), pieces(b));
    if a.is_empty() { 0.0 } else { a.intersection(&b).count() as f64 / a.len() as f64 }
}
/// The long pieces of a verse (24 letters); of a long one, half of them: enough to find the verses that share one.
fn long_pieces(f: &[u8]) -> Vec<u64> {
    const BASE: u64 = 0x100_0000_01b3;
    if f.len() < WINDOW {
        return vec![];
    }
    let mut top = 1u64;
    for _ in 1..WINDOW {
        top = top.wrapping_mul(BASE);
    }
    let mut out = vec![];
    let mut h = 0u64;
    for (i, c) in f.iter().enumerate() {
        if i >= WINDOW {
            h = h.wrapping_sub((f[i - WINDOW] as u64).wrapping_mul(top));
        }
        h = h.wrapping_mul(BASE).wrapping_add(*c as u64);
        if i + 1 >= WINDOW {
            let m = (h ^ (h >> 31)).wrapping_mul(0x9E37_79B9_7F4A_7C15);
            if f.len() < 100 || m >> 63 == 0 {
                out.push(m);
            }
        }
    }
    out
}
/// The pieces of eight letters of a verse, in order, as numbers.
fn small_pieces(f: &[u8]) -> Vec<u64> {
    let mut v: Vec<u64> = f.windows(8).map(|w| u64::from_le_bytes(w.try_into().unwrap())).collect();
    v.sort_unstable();
    v.dedup();
    v
}
fn in_both(a: &[u64], b: &[u64]) -> Vec<u64> {
    let (mut i, mut j, mut out) = (0, 0, vec![]);
    while i < a.len() && j < b.len() {
        match a[i].cmp(&b[j]) {
            std::cmp::Ordering::Less => i += 1,
            std::cmp::Ordering::Greater => j += 1,
            _ => {
                out.push(a[i]);
                i += 1;
                j += 1;
            }
        }
    }
    out
}
pub fn same_verse(a: &str, b: &str) -> bool {
    a == b || (part_in(a, b) >= SAME && part_in(b, a) >= SAME)
}

/// how the index is made: another number when it changes, and the one made before is made again
const MADE: &str = "16";

#[derive(Default)]
struct Out {
    best: String,
    reference: Option<String>,
    sure: u8,
    /// the work it is of and where in it (to read them in order), but for the works that are whole in «Versos»
    work: Option<(String, String)>,
    keys: String,
    variants: usize,
    places: Vec<(i64, i64)>,
    docs: usize,
    /// what else the books say it is of
    cited: Vec<String>,
    /// the verse of «Versos» it turns out to be
    home: Option<String>,
    /// only in books read from a photo of their pages; or its reference, only from them
    photo: bool,
    /// language, text, where it is said
    translations: Vec<(&'static str, String, (i64, i64))>,
    synonyms: Option<(String, (i64, i64))>,
    comments: Vec<(i64, Spot, Spot)>,
}

/// What the index will have, read from the whole library (it only reads).
pub struct Gathered {
    outs: Vec<Out>,
    /// the purports of the books of verses: reference, text, from, to
    purports: Vec<(String, i64, Spot, Spot)>,
    sig: String,
}

/// What is read in a text.
#[derive(Default)]
struct DocRead {
    doc: i64,
    rank: u8,
    /// a book made of verses (verse_sets.rs)
    of_verses: bool,
    /// read from a photo of its pages
    photo: bool,
    /// its own verses have slips (what it quotes is as good as in the others)
    scanned: bool,
    found: Vec<(i64, verse_read::Found)>,
    blocks: Vec<Block>,
}

fn rank_of(title: &str, dir: &str, source: &str) -> u8 {
    let l = letters(title);
    // (of these two, the edition that is well made goes before the others)
    if crate::verse_sets::is_first(source) || l.contains("slokamrta") {
        0
    } else if dir.starts_with("Libros/Nārāyaṇa Mahārāja") || crate::verse_sets::is_good(source) {
        1
    } else if dir.starts_with("Libros") {
        2
    } else {
        3
    }
}

/// The books that the workshop has read from a photo of their pages, by their source. (The preference is written as each one goes
/// in: scripts/datos/ocr/pdfjs/cargar-uno.mjs.)
fn of_photo(conn: &Connection) -> HashSet<String> {
    conn.query_row("SELECT value FROM meta WHERE key = 'pref:photoBooks'", [], |r| r.get::<_, String>(0)).ok().and_then(|v| serde_json::from_str(&v).ok()).unwrap_or_default()
}

/// A verse that only a book read from a photo has: of ten of its words, at least so many are written so in the verses of other books,
/// and there are no signs in it that are no letters.
fn readable(verse: &str, known: &HashSet<String>, least: usize) -> bool {
    let odd = verse.chars().filter(|c| !c.is_alphabetic() && !c.is_whitespace() && !matches!(c, '-' | '’' | '‘' | '\'' | ',' | '.' | ';' | '!' | '?' | '(' | ')' | '“' | '”' | '|' | '—' | ':')).count();
    let words: Vec<String> = verse.split(|c: char| !c.is_alphabetic()).filter(|w| w.chars().count() > 2).map(str::to_lowercase).collect();
    odd == 0 && words.len() >= 3 && words.iter().filter(|w| known.contains(*w)).count() * 10 >= words.len() * least
}

/// A text with its letters and their signs in one (NFC). Most are so already: they have no sign by itself (U+0300–U+036F,
/// which begin with these bytes).
fn composed(s: &str) -> std::borrow::Cow<'_, str> {
    if s.bytes().any(|b| b == 0xCC || b == 0xCD) { std::borrow::Cow::Owned(s.nfc().collect()) } else { std::borrow::Cow::Borrowed(s) }
}

/// How long each part of the work takes (only when it is tested).
fn clock(_what: &str) {
    #[cfg(test)]
    {
        static LAST: Mutex<Option<std::time::Instant>> = Mutex::new(None);
        let mut last = LAST.lock().unwrap();
        println!("  {_what}: {:.1} s", last.map_or(0.0, |l| l.elapsed().as_secs_f32()));
        *last = Some(std::time::Instant::now());
    }
}

/// Threads for a long work: half of the processor at most, and never more than four.
fn hands() -> usize {
    std::thread::available_parallelism().map_or(2, |n| n.get() / 2).clamp(1, 4)
}

/// The verses of every text that is not one of the books of verses, in the order of the texts.
fn read_all(conn: &Connection, reader: &Reader, seeds: &HashMap<String, String>, told: &mut Vec<(i64, verse_told::Chapters)>) -> rusqlite::Result<Vec<DocRead>> {
    let docs: Vec<(i64, String, String, String)> = conn
        .prepare("SELECT id, title, dir, COALESCE(source, '') FROM docs WHERE deleted IS NULL AND dir NOT LIKE 'Versos%' ORDER BY id")?
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)))?
        .collect::<Result<_, _>>()?;
    let mut st = conn.prepare("SELECT ordinal, text FROM sections WHERE doc_id = ?1 ORDER BY ordinal")?;
    // (the sections of the books made of verses that are a work: a dozen)
    let mut works: HashMap<(i64, i64), &'static str> = HashMap::new();
    for d in docs.iter().filter(|d| crate::verse_sets::is_one(&d.3)) {
        let mut heads = conn.prepare("SELECT ordinal, COALESCE(heading, '') FROM sections WHERE doc_id = ?1")?;
        let mut rows = heads.query([d.0])?;
        while let Some(r) = rows.next()? {
            if let Some(w) = crate::verse_sets::work_of(&r.get::<_, String>(1)?) {
                works.insert((d.0, r.get(0)?), w);
            }
        }
    }
    let photos = of_photo(conn);
    let mut out: Vec<DocRead> = Vec::with_capacity(docs.len());
    let mut at = 0;
    while at < docs.len() {
        // some megabytes at a time, shared out among the hands
        let mut batch: Vec<(usize, Vec<(i64, String)>)> = vec![];
        let mut size = 0;
        while at < docs.len() && size < 12_000_000 {
            let secs = st.query_map([docs[at].0], |r| Ok((r.get(0)?, r.get(1)?)))?.collect::<Result<Vec<(i64, String)>, _>>()?;
            size += secs.iter().map(|s| s.1.len()).sum::<usize>();
            batch.push((at, secs));
            at += 1;
        }
        for (i, secs) in &batch {
            let mut l = verse_told::Chapters::new();
            verse_told::read(&docs[*i].1, secs, &mut l);
            if !l.is_empty() {
                told.push((docs[*i].0, l));
            }
        }
        let next = AtomicUsize::new(0);
        let done: Mutex<Vec<(usize, DocRead)>> = Mutex::new(vec![]);
        // (the longest ones first, or a hand would be left alone with one at the end)
        batch.sort_by_key(|b| std::cmp::Reverse(b.1.iter().map(|s| s.1.len()).sum::<usize>()));
        std::thread::scope(|s| {
            for _ in 0..hands() {
                s.spawn(|| {
                    while let Some((i, secs)) = batch.get(next.fetch_add(1, Ordering::Relaxed)) {
                        let (doc, title, dir, source) = &docs[*i];
                        let secs: Vec<(i64, std::borrow::Cow<str>)> = secs.iter().map(|(o, t)| (*o, composed(t))).collect();
                        let blocks = verse_books::read(title, &secs, seeds);
                        let mut found = vec![];
                        for (ord, text) in &secs {
                            found.extend(reader.read_of(text, works.get(&(*doc, *ord)).copied()).into_iter().map(|f| (*ord, f)));
                        }
                        done.lock().unwrap().push((*i, DocRead { doc: *doc, rank: if photos.contains(source) { 3 } else { rank_of(title, dir, source) }, of_verses: crate::verse_sets::one_by_one(source), photo: photos.contains(source), scanned: verse_works::is_scanned(title), found, blocks }));
                    }
                });
            }
        });
        let mut done = done.into_inner().unwrap();
        done.sort_by_key(|d| d.0);
        out.extend(done.into_iter().map(|d| d.1));
    }
    // (what was read from a photo, the last: by then it is known how the others write it)
    out.sort_by_key(|d| (d.photo, d.scanned));
    Ok(out)
}

/// Rebuild the whole index. Returns how many distinct verses there are.
#[cfg(test)]
pub fn build(conn: &mut Connection) -> rusqlite::Result<BuildInfo> {
    let found = gather(conn)?;
    write(conn, found)
}

pub fn gather(conn: &Connection) -> rusqlite::Result<Gathered> {
    clock("begins");
    let sig = signature(conn); // before reading: a change while it runs makes it stale again
    let mut by_f: HashMap<String, Entry> = HashMap::new();
    let mut plain: HashSet<String> = HashSet::new();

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
            for w in lines.iter().flat_map(|l| l.split(|c: char| !c.is_alphabetic())).filter(|w| w.len() > 1 && w.is_ascii() && w.chars().all(|c| c.is_ascii_lowercase())) {
                if !plain.contains(w) {
                    plain.insert(w.to_string());
                }
            }
            let f = letters(&lines.join(" "));
            if f.len() < 30 {
                continue;
            }
            let reference = m[1].trim().to_string();
            let e = by_f.entry(f).or_insert_with(|| Entry::new(lines.join("\n"), Some(reference.clone()), 2));
            // letter by letter the same in several books: the one it comes from
            if e.reference.as_ref().is_some_and(|r| origin(&reference) < origin(r)) {
                (e.best, e.reference) = (lines.join("\n"), Some(reference));
            }
            e.places.insert((doc, ord));
        }
    }
    clock("the books of verses");
    let seeds: HashMap<String, String> = by_f.iter().filter_map(|(f, e)| Some((f.clone(), e.reference.clone()?))).collect();

    // 2. verses found in the running text of everything else, and those of the books that name them
    let mut purports: Vec<(String, i64, Spot, Spot)> = vec![];
    // the books made of verses: each one of theirs goes to its page, however many texts have it
    let mut of_verses: HashSet<i64> = HashSet::new();
    // those read from a photo: they do not count to say how a verse is written
    let mut photos: HashSet<i64> = HashSet::new();
    // what some books say of the verses of others, by their number
    let mut told: Vec<(i64, verse_told::Chapters)> = vec![];
    for d in read_all(conn, &Reader::new(plain), &seeds, &mut told)? {
        if d.of_verses {
            of_verses.insert(d.doc);
        }
        if d.photo {
            photos.insert(d.doc);
        }
        for b in &d.blocks {
            let Some(verse) = &b.verse else {
                if let Some((a, z)) = b.comment {
                    purports.push((b.reference.clone(), d.doc, a, z));
                }
                continue;
            };
            // (a book with no signs writes «krshna», and the others «kṛṣṇa»)
            let f = if dia_count(verse) == 0 { letters(verse).replace("sh", "s") } else { letters(verse) };
            if f.len() < 24 {
                continue;
            }
            // (the same words again, further on in the same book: another verse of it)
            let again = by_f.get(&f).filter(|e| e.sure == 1).and_then(|e| e.reference.as_deref()).is_some_and(|r| another_number(r, &b.reference));
            let f = if again { format!("{f}{}", b.reference.rsplit(' ').next().unwrap_or_default()) } else { f };
            let e = by_f.entry(f).or_insert_with(|| Entry { photo: d.photo || d.scanned, ..Entry::new(verse.clone(), Some(b.reference.clone()), 1) });
            if e.reference.is_none() {
                (e.reference, e.sure) = (Some(b.reference.clone()), 1);
                if dia_count(verse) >= dia_count(&e.best) && (!d.photo || e.photo) {
                    e.best = verse.clone();
                }
            }
            if e.reference.as_ref() != Some(&b.reference) && !e.named.contains(&b.reference) {
                e.named.push(b.reference.clone());
            }
            let place = (d.doc, b.at.0);
            e.places.insert(place);
            e.note(Note { rank: d.rank, of: Some(b.reference.clone()), place, cite: None, translation: b.translation.clone(), synonyms: b.synonyms.clone(), comment: b.comment });
        }
        // (what is inside the verse of a block is that verse)
        let own: Vec<(Spot, Spot)> = d.blocks.iter().filter(|b| b.verse.is_some()).map(|b| (b.at, b.verse_to)).collect();
        for (ord, v) in d.found {
            let here = (ord, v.start);
            let i = own.partition_point(|b| b.0 <= here);
            if i > 0 && here < own[i - 1].1 {
                continue;
            }
            let f = letters(&v.verse);
            if f.len() < 14 || only_references(&v.verse) {
                continue;
            }
            let e = by_f.entry(f).or_insert_with(|| Entry { photo: d.photo, ..Entry::new(v.verse.clone(), None, 0) });
            if d.photo && !e.photo {
                // (it is there too; and with the signs that nobody else gives it)
                if e.sure < 2 && dia_count(&e.best) == 0 {
                    e.best = v.verse;
                }
                e.places.insert((d.doc, ord));
                if v.translation.is_some() || v.synonyms.is_some() {
                    e.note(Note { rank: d.rank, of: None, place: (d.doc, ord), cite: None, translation: v.translation, synonyms: v.synonyms, comment: None });
                }
                continue;
            }
            // (letter by letter the same: the one with all its signs)
            let (more, lines) = (dia_count(&v.verse) > dia_count(&e.best), v.verse.contains('\n'));
            let better = match e.sure {
                0 if e.reference.is_none() => lines != e.best.contains('\n') && lines || lines == e.best.contains('\n') && more,
                1 => more,
                _ => false,
            };
            if e.sure == 0 {
                e.way(&v.verse);
            }
            if better {
                e.best = v.verse;
            }
            e.places.insert((d.doc, ord));
            e.apart |= d.of_verses;
            if v.cite.is_some() || v.translation.is_some() || v.synonyms.is_some() {
                let comment = v.comment.filter(|_| d.rank < 3).map(|(a, b)| ((ord, a), (ord, b)));
                e.note(Note { rank: d.rank, of: None, place: (d.doc, ord), cite: v.cite, translation: v.translation, synonyms: v.synonyms, comment });
            }
            for c in v.more {
                e.note(Note { rank: d.rank, of: None, place: (d.doc, ord), cite: Some(c), translation: None, synonyms: None, comment: None });
            }
        }
    }

    for e in by_f.values_mut().filter(|e| e.sure == 0 && e.reference.is_none() && e.ways.len() > 1) {
        e.choose();
    }
    // (the contents pages, the word for word of a verse of the page before, the first lines of an index…)
    by_f.retain(|_, e| e.reference.is_some() || !e.notes.is_empty() || !verse_tidy::is_none(&e.best, e.places.iter().map(|p| p.0).collect::<HashSet<_>>().len()));
    // (how the words are written in the verses of the other books)
    let known: HashSet<String> = if by_f.values().any(|e| e.photo) {
        by_f.values().filter(|e| !e.photo).flat_map(|e| e.best.split(|c: char| !c.is_alphabetic()).filter(|w| w.chars().count() > 2).map(str::to_lowercase)).collect()
    } else {
        HashSet::new()
    };
    clock("the texts");
    // 3. the spellings of the same verse, together. A verse of the books of verses with the others that are the same one;
    // then, what quotes it: a piece of it, or a text with several verses in a row, which goes with each of them (joined
    // through it, they would become one: CC Ādi 1.6 came up for the words of BG 18.66). The verses of no book, in the
    // same way: together when each has most of the other; a piece, or several in a row, with the one that more texts have.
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
    // the pairs that share a long piece (refrains and endings that many verses have say nothing)
    let mut pairs: HashSet<(u32, u32)> = HashSet::new();
    {
        let mut having: Vec<(u64, u32)> = vec![];
        for (i, (f, _)) in items.iter().enumerate() {
            having.extend(long_pieces(f.as_bytes()).into_iter().map(|h| (h, i as u32)));
        }
        having.sort_unstable();
        having.dedup();
        for l in having.chunk_by(|a, b| a.0 == b.0).filter(|l| l.len() > 1 && l.len() <= 40) {
            for (n, &(_, i)) in l.iter().enumerate() {
                pairs.extend(l[n + 1..].iter().map(|&(_, j)| (i, j)));
            }
        }
    }
    clock("the pairs");
    let mut pairs: Vec<(u32, u32)> = pairs.into_iter().collect();
    pairs.sort_unstable();
    let mut grams: HashMap<u32, Vec<u64>> = HashMap::new();
    for i in pairs.iter().flat_map(|p| [p.0, p.1]) {
        grams.entry(i).or_insert_with(|| small_pieces(items[i as usize].0.as_bytes()));
    }
    let mut quoted_by: HashMap<usize, Vec<usize>> = HashMap::new();
    let mut said: HashMap<usize, HashSet<u64>> = HashMap::new();
    let mut inside: Vec<(usize, usize)> = vec![]; // (a piece, what has it), both of no book
    for (i, j) in pairs {
        let (a, b) = (&grams[&i], &grams[&j]);
        let (i, j) = (i as usize, j as usize);
        let common = in_both(a, b);
        let (of_a, of_b) = (common.len() as f64 / a.len().max(1) as f64, common.len() as f64 / b.len().max(1) as f64);
        if of_a < SAME && of_b < SAME {
            continue;
        }
        let (one, other) = (&items[i].1, &items[j].1);
        if one.sure == 1 && other.sure == 1 && one.reference.as_deref().zip(other.reference.as_deref()).is_some_and(|(a, b)| another_number(a, b)) {
            continue;
        }
        // (a stanza and the same one with half of another before it are not two spellings of one: the last of the
        // Guru-paramparā, that a book has with the end of the one before). Of those that a text says where they are from,
        // the piece and the whole go together, as always.
        let cited = |e: &Entry| e.notes.iter().any(|n| n.cite.is_some());
        let (la, lb) = (items[i].0.len(), items[j].0.len());
        let with_another = (one.apart || other.apart || !cited(one) && !cited(other)) && ((of_a >= 0.9 && lb * 100 >= la * 135) || (of_b >= 0.9 && la * 100 >= lb * 135));
        match (one.reference.is_some(), other.reference.is_some()) {
            (true, true) if of_a >= SAME && of_b >= SAME => {
                let (x, y) = (find(&mut parent, i), find(&mut parent, j));
                parent[x] = y;
            }
            (true, true) => {
                quoted_by.entry(j).or_default().push(i);
                quoted_by.entry(i).or_default().push(j);
            }
            (true, false) | (false, true) => {
                let (of_book, other) = if items[i].1.reference.is_some() { (i, j) } else { (j, i) };
                quoted_by.entry(of_book).or_default().push(other);
                said.entry(other).or_default().extend(common);
            }
            _ if of_a >= SAME && of_b >= SAME && !with_another => {
                let (x, y) = (find(&mut parent, i), find(&mut parent, j));
                parent[x] = y;
            }
            // (the stanzas of a song, one by one in the Gīti-guccha, and in another book all in a row, or a line of one: it
            // goes with each of them)
            _ if one.apart != other.apart => {
                let (stanza, row) = if one.apart { (i, j) } else { (j, i) };
                quoted_by.entry(stanza).or_default().push(row);
                said.entry(row).or_default().extend(common);
            }
            _ => inside.push(if of_a >= of_b { (i, j) } else { (j, i) }),
        }
    }
    // what is of no book, or has something else besides
    let own = |i: usize| items[i].1.reference.is_some() || said.get(&i).is_none_or(|s| (s.len() as f64) < 0.7 * grams[&(i as u32)].len() as f64);
    let mut groups: HashMap<usize, Vec<usize>> = HashMap::new();
    for i in (0..items.len()).filter(|i| own(*i)) {
        let r = find(&mut parent, i);
        groups.entry(r).or_default().push(i);
    }
    // a piece of a verse, or several verses in a row: with the one that more texts have
    let texts: HashMap<usize, usize> =
        groups.iter().map(|(r, l)| (*r, l.iter().flat_map(|m| items[*m].1.places.iter().map(|p| p.0)).collect::<HashSet<_>>().len())).collect();
    // (the spelling that more texts have: what a group is. That some odd one of its spellings has a piece of another verse says
    // nothing: «ajñāna-timirāndhasya…» went away with «vāñchā-kalpa-tarubhyaś ca…», for a text that has the end of one
    // and the other, and could not be found)
    let mut main: HashMap<usize, usize> =
        groups.iter().filter_map(|(r, l)| Some((*r, *l.iter().max_by_key(|&&m| (items[m].1.places.len(), std::cmp::Reverse(m)))?))).collect();
    let mut related: HashMap<(usize, usize), bool> = HashMap::new();
    let mut goes_with: HashMap<usize, (usize, usize)> = HashMap::new();
    for (small, big) in inside {
        let (s, b) = (find(&mut parent, small), find(&mut parent, big));
        let (Some(&ns), Some(&nb)) = (texts.get(&s), texts.get(&b)) else { continue };
        if s == b || items[s].1.reference.is_some() || items[b].1.reference.is_some() {
            continue;
        }
        let is_piece = *related.entry((s.min(b), s.max(b))).or_insert_with(|| {
            let (x, y) = (items[main[&s]].0.as_str(), items[main[&b]].0.as_str());
            part_in(x, y) >= SAME || part_in(y, x) >= SAME
        });
        if !is_piece {
            continue;
        }
        let (what, with, n) = if ns > nb { (b, s, ns) } else { (s, b, nb) };
        let l = goes_with.entry(what).or_insert((with, n));
        if n > l.1 || (n == l.1 && with < l.0) {
            *l = (with, n);
        }
    }
    let mut order: Vec<(usize, usize)> = goes_with.iter().map(|(what, (with, _))| (*what, *with)).collect();
    order.sort_by_key(|(what, _)| (texts[what], *what));
    let mut guests: HashMap<usize, Vec<(usize, Vec<usize>)>> = HashMap::new();
    for (what, with) in order {
        // (what it goes with may have gone with another one already)
        if groups.contains_key(&with) && what != with {
            if let Some(l) = groups.remove(&what) {
                // (what had gone with it, too, if it has something of the new one; if not, it is a verse by itself again)
                for (root, g) in guests.remove(&what).unwrap_or_default() {
                    let here = &items[main[&with]].0;
                    if g.iter().any(|&m| part_in(&items[m].0, here) >= SAME || part_in(here, &items[m].0) >= SAME) {
                        guests.entry(with).or_default().push((root, g));
                    } else {
                        groups.insert(root, g);
                    }
                }
                // (and what is in its group and has nothing of the new one: a passage of the Kaṇṭhahāra begins with
                // Prema-vivarta 6.2, and went with it, and took 6.3-6 with it, that no one could find any more)
                let here = items[main[&with]].0.as_str();
                let (apart, l): (Vec<usize>, Vec<usize>) = l.into_iter().partition(|&m| part_in(&items[m].0, here) < NOTHING && part_in(here, &items[m].0) < NOTHING);
                if let Some(&first) = apart.iter().max_by_key(|&&m| (items[m].1.places.len(), std::cmp::Reverse(m))) {
                    // (its key: one that no other group has, now that this one is no longer there)
                    main.insert(what, first);
                    groups.insert(what, apart);
                }
                if !l.is_empty() {
                    guests.entry(with).or_default().push((what, l));
                }
            }
        }
    }
    for (with, l) in guests {
        quoted_by.entry(groups[&with][0]).or_default().extend(l.into_iter().flat_map(|g| g.1));
    }

    // (always in the same order: of two editions that are worth the same, it was now the one and now the other)
    let mut groups: Vec<Vec<usize>> = groups.into_values().collect();
    groups.sort_unstable();
    clock("the groups");
    let books: HashMap<&str, &str> = items.iter().filter(|x| x.1.sure == 2).filter_map(|x| Some((x.1.reference.as_deref()?, x.0.as_str()))).collect();
    let mut outs: Vec<Out> = vec![];
    // (how many texts write it so)
    let texts = |x: &Entry| x.places.iter().map(|p| p.0).filter(|d| x.photo || !photos.contains(d)).collect::<HashSet<_>>().len();
    for members in groups {
        let photo = members.iter().all(|&m| items[m].1.photo);
        if photo && members.iter().all(|&m| items[m].1.reference.is_none() && !readable(&items[m].1.best, &known, 6)) {
            continue;
        }
        let mut places: HashSet<(i64, i64)> = HashSet::new();
        let mut quotes: Vec<usize> = members.iter().filter_map(|m| quoted_by.get(m)).flatten().copied().collect();
        quotes.sort_unstable();
        quotes.dedup();
        for m in members.iter().chain(&quotes) {
            places.extend(items[*m].1.places.iter().copied());
        }
        let docs = places.iter().map(|p| p.0).collect::<HashSet<_>>().len();
        let mut refs: Vec<(&String, usize)> = members.iter().filter_map(|&m| items[m].1.reference.as_ref().map(|r| (r, m))).collect();
        // (the one of «Versos» before that of a book that quotes it, or is quoted there: that one is said too)
        // (and of the editions of a book, the one with all its syllables and its signs)
        refs.sort_by_cached_key(|r| {
            let e = &items[r.1].1;
            // (what is said of a whole work, «Vidagdha-mādhava», after the one with its number in another)
            let (work, numbers) = origin(r.0);
            (e.sure == 1, work, numbers.is_empty(), numbers, e.photo, e.sure == 1 && !in_metre(&e.best), std::cmp::Reverse(if e.sure == 1 { dia_count(&e.best) } else { 0 }))
        });
        let mut named: Vec<String> = members.iter().map(|&m| &items[m].1).flat_map(|e| e.named.iter().chain(e.reference.iter().filter(|_| e.sure == 1))).cloned().collect();
        named.sort_by_cached_key(|r| origin(r));
        named.dedup();
        let (best, reference, sure) = if let Some((rf, m)) = refs.first() {
            let e = &items[*m].1;
            // (a book whose letters have lost their signs: the verse as another text writes it)
            let signs = |s: &str| dia_count(s) * 100 / letters(s).len().max(1);
            let own = &items[*m].0;
            let whole = in_metre(&e.best);
            let better = (e.sure == 1)
                .then(|| {
                    let l = members.iter().chain(&quotes).filter(|&&o| o != *m && items[o].1.sure != 1 && (e.photo || !items[o].1.photo) && same_verse(&items[o].0, own));
                    // (from its first word to its last)
                    let l = l.filter(|&&o| items[o].0.len().abs_diff(own.len()) * 10 < own.len() && items[o].0.get(..6) == own.get(..6));
                    // (…as most texts write it: with the signs that it lacks, or without the slips that it has)
                    let l = l.map(|&o| &items[o].1).filter(|x| signs(&x.best) > signs(&e.best) + 3 || (texts(x) >= 3 && texts(x) >= texts(e) || !whole && in_metre(&x.best)) && signs(&x.best) + 3 >= signs(&e.best));
                    l.max_by_key(|x| (texts(x), signs(&x.best), x.best.clone())).map(|x| &x.best)
                })
                .flatten();
            // (a book read from a photo, that has it with half of the one before, or with slips: as the others write it)
            let better = better.or_else(|| {
                if !e.photo || readable(&e.best, &known, 8) {
                    return None;
                }
                let said = |x: &Entry| x.notes.iter().any(|n| n.cite.as_ref().is_some_and(|c| c.shown() == **rf));
                let l = members.iter().chain(&quotes).map(|&o| &items[o]).filter(|x| !x.1.photo && x.1.sure == 0 && (x.0.len() * 2 >= own.len() || said(&x.1)) && in_metre(&x.1.best) && signs(&x.1.best) + 3 >= signs(&e.best));
                l.max_by_key(|x| (said(&x.1), texts(&x.1), signs(&x.1.best), x.1.best.clone())).map(|x| &x.1.best)
            });
            // («Versos» has only a piece of it, as some purport quotes it: whole, as the other texts have it)
            let better = better.or_else(|| {
                if whole || e.sure != 2 || is_of_whole_work(rf) {
                    return None;
                }
                let l = members.iter().chain(&quotes).filter(|&&o| items[o].0.len() > own.len() && items[o].0.len() < own.len() * 6 && part_in(own, &items[o].0) >= 0.7);
                let l = l.map(|&o| &items[o].1).filter(|x| x.sure < 2 && !x.photo && in_metre(&x.best));
                l.max_by_key(|x| (texts(x), signs(&x.best), x.best.clone())).map(|x| &x.best)
            });
            (better.unwrap_or(&e.best).trim_end_matches(NOTE_SIGNS).to_string(), Some((*rf).clone()), e.sure)
        } else {
            let mut lens: Vec<usize> = members.iter().map(|&m| items[m].1.best.chars().count()).collect();
            lens.sort();
            let med = lens[lens.len() / 2] as f64;
            let mut cands: Vec<usize> =
                members.iter().copied().filter(|&m| (items[m].1.best.chars().count() as f64) >= med * 0.8 && (items[m].1.best.chars().count() as f64) <= med * 1.25).collect();
            if cands.is_empty() {
                cands = members.clone();
            }
            // (what was read from a photo, only if nobody else has it with its signs)
            if cands.iter().any(|&m| !items[m].1.photo && dia_count(&items[m].1.best) > 0) {
                cands.retain(|&m| !items[m].1.photo);
            }
            let texts = |m: usize| texts(&items[m].1);
            let ratio = |m: usize| dia_count(&items[m].1.best) * 1000 / items[m].1.best.chars().count().max(1);
            // one with all its syllables (with no word lost), that several texts have, with its signs; and of those that
            // have nearly all of them, the one that more texts have («namo namaḥ», and not «namo nāmaḥ», which has one more)
            let first = |m: usize| (!in_metre(&items[m].1.best), std::cmp::Reverse(texts(m).min(3)));
            let top = cands.iter().map(|&m| first(m)).min();
            cands.retain(|&m| Some(first(m)) == top);
            let most = cands.iter().map(|&m| ratio(m)).max().unwrap_or(0);
            cands.sort_by_cached_key(|&m| (ratio(m) * 100 < most * 85, std::cmp::Reverse(texts(m)), std::cmp::Reverse(ratio(m)), items[m].1.best.clone()));
            (items[cands[0]].1.best.trim_end_matches(NOTE_SIGNS).to_string(), None, 0)
        };
        // (what quotes it helps to find it when it is as long: another spelling)
        let own = letters(&best);
        let others = quotes.iter().filter(|&&m| items[m].0.len() * 4 <= own.len() * 5 && (reference.is_some() || part_in(&items[m].0, &own) >= SAME));
        let keys = members.iter().chain(others).map(|&m| items[m].0.as_str()).collect::<HashSet<_>>();
        let mut keys: Vec<&str> = keys.into_iter().collect();
        keys.sort();
        let mut pl: Vec<(i64, i64)> = places.into_iter().collect();
        pl.sort();
        if pl.len() > 300 {
            pl.sort_by_key(|p| !of_verses.contains(&p.0));
            pl.truncate(300);
            pl.sort();
        }
        // what is said beside it, in the texts that have this verse and no other with it
        let mut notes: Vec<&Note> = members.iter().chain(quotes.iter().filter(|&&m| same_verse(&items[m].0, &own))).flat_map(|&m| &items[m].1.notes).collect();
        let quoted = |n: &Note| reference.is_none() || n.of != reference;
        notes.sort_by(|a, b| a.rank.cmp(&b.rank).then(quoted(a).cmp(&quoted(b))).then(a.place.cmp(&b.place)));
        // (the number of a footnote: «290athocyante»)
        let best = best.trim_start_matches(|c: char| c.is_ascii_digit()).to_string();
        let mut out = Out { best, reference, sure, keys: keys.join("|"), variants: members.len(), places: pl, docs, photo, ..Out::default() };
        said_beside(&mut out, &notes, &books, &named);
        // (only a book read from a photo says that it is of there)
        out.photo |= out.sure == 0 && out.reference.is_some() && !notes.iter().any(|n| !photos.contains(&n.place.0) && n.cite.as_ref().is_some_and(|c| Some(c.shown()) == out.reference));
        outs.push(out);
    }
    // (of what a book read from a photo says that a verse is: only what is known, and is not already the number of another one)
    let has: HashSet<String> = outs.iter().filter(|o| !o.photo).filter_map(|o| o.reference.clone()).collect();
    for o in outs.iter_mut().filter(|o| o.photo && o.sure == 0) {
        o.cited.retain(|c| verse_cites::is_known(c.rsplit_once(' ').map_or(c, |r| r.0)));
        if o.reference.as_ref().is_some_and(|r| has.contains(r) || !verse_cites::is_known(r.rsplit_once(' ').map_or(r, |r| r.0))) {
            (o.reference, o.work) = (None, None);
        }
    }
    // a verse that the books say is one of «Versos», and it looks like it (another spelling, or cut off): it is that one
    let home: HashMap<String, usize> = outs.iter().enumerate().filter(|(_, o)| o.sure == 2).map(|(i, o)| (o.reference.clone().unwrap_or_default(), i)).collect();
    // (and one of a book that numbers its verses, that others quote with the same number and with some letters changed)
    // (the one of «Versos»; if there is none, of the books that have it, the one with all its syllables and its signs, and no
    // letter lost: «sāṅghātika», and not «sāṇgātik»)
    let mut numbered: HashMap<String, usize> = HashMap::new();
    let worth = |o: &Out| (o.sure, in_metre(&o.best), dia_count(&o.best) * 100 / letters(&o.best).len().max(1), o.docs, letters(&o.best).len());
    for (i, o) in outs.iter().enumerate().filter(|(_, o)| o.sure > 0) {
        let best = numbered.entry(o.reference.clone().unwrap_or_default()).or_insert(i);
        if worth(o) > worth(&outs[*best]) {
            *best = i;
        }
    }
    let alike = |a: &str, b: &str| {
        let (a, b) = (letters(a), letters(b));
        a.len().abs_diff(b.len()) * 5 < b.len() * 2 && part_in(&a, &b) >= 0.35 && part_in(&b, &a) >= 0.35
    };
    let mut gone: Vec<usize> = vec![];
    for i in 0..outs.len() {
        let of_a_book = outs[i].home.as_ref().and_then(|r| home.get(r));
        let same = || outs[i].reference.as_ref().and_then(|r| numbered.get(r)).filter(|&&to| to != i && (outs[i].sure < 2) && alike(&outs[i].best, &outs[to].best));
        let Some(&to) = of_a_book.or_else(same) else { continue };
        let o = std::mem::take(&mut outs[i]);
        let to = &mut outs[to];
        if to.sure == 1 && !in_metre(&to.best) && in_metre(&o.best) && !o.best.contains(|c: char| c.is_ascii_digit()) {
            to.best = o.best;
        }
        to.places.extend(o.places);
        to.places.sort();
        to.places.dedup();
        to.docs = to.places.iter().map(|p| p.0).collect::<HashSet<_>>().len();
        let long = letters(&to.best).len();
        for k in o.keys.split('|').filter(|k| k.len() * 4 <= long * 5) {
            to.keys.push('|');
            to.keys.push_str(k);
        }
        for t in o.translations {
            if to.translations.len() < 8 {
                to.translations.push(t);
            }
        }
        if to.synonyms.is_none() {
            to.synonyms = o.synonyms;
        }
        for c in o.comments {
            if to.comments.len() < 6 && to.comments.iter().all(|x| x.0 != c.0) {
                to.comments.push(c);
            }
        }
        gone.push(i);
    }
    for i in gone.into_iter().rev() {
        outs.swap_remove(i);
    }
    for o in &mut outs {
        let Some(r) = o.reference.as_deref() else { continue };
        for (doc, l) in &told {
            let Some((section, text)) = verse_told::of(l, r) else { continue };
            // (all of it, and not only the paragraph that goes after its lines; before what other books say in the same language)
            o.translations.retain(|t| t.2 .0 != *doc);
            let lang = verse_read::lang_of(&text);
            let at = o.translations.iter().position(|t| t.0 == lang).unwrap_or(o.translations.len());
            o.translations.insert(at, (lang, text, (*doc, section)));
        }
    }
    clock("what is said beside");
    outs.sort_by(|a, b| b.docs.cmp(&a.docs).then(a.best.cmp(&b.best)));
    Ok(Gathered { outs, purports, sig })
}

/// «(Śrī Caitanya-caritāmṛta, Antya-līlā 15.6)», «Bhāg. 4.3.23 / Bhāg. 10.13.58»: where verses are, and no verse.
fn only_references(s: &str) -> bool {
    let is_one = |l: &&str| {
        let at = l.find(|c: char| c.is_ascii_digit());
        at.is_some_and(|at| letters(&l[..at]).len() < 40 && letters(&l[at..]).len() < 4) && verse_cites::read(l).is_some_and(|c| !c.nums.is_empty() && (c.work.starts_with("CC ") || verse_cites::is_known(&c.work)))
    };
    // (in a long list, some may be of a book that is not known)
    let (all, many) = (s.lines().count(), s.lines().filter(is_one).count());
    many == all || many >= 2 && many * 2 >= all
}

/// The places of the verses of a reference to several of them: «BRS 1.2.235-237», «BRS 1.2.255-6».
fn one_by_one(reference: &str) -> Option<Vec<String>> {
    let (before, last) = reference.rsplit_once(' ')?.1.rsplit_once('-')?;
    let (chapter, first) = before.rsplit_once('.')?;
    let (a, b): (u32, u32) = (first.parse().ok()?, last.parse().ok()?);
    let b = if b < a { a - a % 10u32.pow(last.len() as u32) + b } else { b };
    (b > a && b < a + 12).then(|| (a..=b).map(|n| position(&format!("{chapter}.{n}"))).collect())
}

/// «SB 10.14.8», «CC Madhya 8.8»: of a work that is whole in «Versos».
fn is_of_whole_work(reference: &str) -> bool {
    WHOLE_WORKS.contains(&reference.rsplit_once(' ').map_or(reference, |r| r.0))
}

/// It has the syllables of a verse: no letter of it is lost.
fn in_metre(v: &str) -> bool {
    verse_read::in_lines(v).is_some()
}

/// The number of a footnote, at the end of a verse.
const NOTE_SIGNS: [char; 13] = ['¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹', '⁰', '*', '†', ' '];

/// The works that are whole in «Versos»: a verse said to be of them is there, or it is not of them.
const WHOLE_WORKS: [&str; 8] = ["BG", "SB", "CC Ādi", "CC Madhya", "CC Antya", "NOI", "Śikṣāṣṭaka", "Īśopaniṣad"];

/// The best of what the texts say beside a verse: `notes`, the ones worth more first; `books`, the letters of the verses
/// of «Versos» by their reference.
/// `named`: what the books that number their verses call it.
fn said_beside(out: &mut Out, notes: &[&Note], books: &HashMap<&str, &str>, named: &[String]) {
    // its reference: the one most books give
    let own = letters(&out.best);
    let mut votes: Vec<(&verse_cites::Cite, u32)> = vec![];
    for n in notes {
        if let Some(c) = &n.cite {
            let worth = 4 - n.rank as u32 + u32::from(!c.nums.is_empty());
            match votes.iter_mut().find(|v| v.0 == c) {
                Some(v) => v.1 += worth,
                None => votes.push((c, worth)),
            }
        }
    }
    // («Caitanya-candrāmṛta», and in another book «Caitanya-candrāmṛta 88»: the one with its number)
    let works = votes.clone();
    for v in votes.iter_mut().filter(|v| !v.0.nums.is_empty()) {
        v.1 += works.iter().filter(|w| w.0.work == v.0.work && w.0.nums.is_empty()).map(|w| w.1).sum::<u32>();
    }
    votes.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.shown().cmp(&b.0.shown())));
    if out.reference.is_none() {
        for (c, _) in &votes {
            let shown = c.shown();
            if let Some(f) = books.get(shown.as_str()) {
                if part_in(&own, f) >= 0.3 || part_in(f, &own) >= 0.3 {
                    out.home = Some(shown);
                    break;
                }
            }
            if !WHOLE_WORKS.contains(&c.work.as_str()) {
                out.reference = Some(shown);
                out.work = Some((c.work.clone(), place(&c.work, &c.nums)));
                break;
            }
        }
    } else {
        let shown = out.reference.clone().unwrap_or_default();
        let (work, nums) = shown.rsplit_once(' ').unwrap_or((&shown, ""));
        // («Versos» has some verses of the Bhakti-rasāmṛta-sindhu, and the other books many more: all of them together)
        let work = match work {
            "Vilāpa" => "Vilāpa-kusumāñjali",
            "PBC" => "Prema-bhakti-candrikā",
            w => w,
        };
        if out.sure == 1 || (verse_cites::is_known(work) && !WHOLE_WORKS.contains(&work)) {
            out.work = Some((work.to_string(), place(work, nums)));
        }
    }
    for n in named {
        let work = n.rsplit_once(' ').map_or(n.as_str(), |x| x.0);
        let same = out.work.as_ref().is_some_and(|w| w.0 == work) || out.cited.iter().any(|s| s.starts_with(work));
        if out.reference.as_ref() != Some(n) && !same && !WHOLE_WORKS.contains(&work) {
            out.cited.push(n.clone());
        }
    }
    // (a verse of «Versos» that comes from another work, «Brahma-saṁhitā 5.29» in the Caitanya-caritāmṛta: said by more than one book)
    for (c, worth) in votes.iter().filter(|v| !WHOLE_WORKS.contains(&v.0.work.as_str())) {
        let same = out.work.as_ref().is_some_and(|w| w.0 == c.work) || out.cited.iter().any(|s| s.starts_with(&c.work));
        // (a play has the numbers of its texts and, in other books, those of its verses alone: «8.92», and «8.34»)
        let same = same && (c.nums.is_empty() || !verse_works::is_play(&c.work) || out.reference.as_ref() == Some(&c.shown()) || out.cited.contains(&c.shown()));
        // («CC Madhya 17.133, Padma Purāṇa»: the number is of the first one)
        let its = || !c.nums.is_empty() && !out.reference.as_deref().is_some_and(|r| r.ends_with(&format!(" {}", c.nums)));
        if !same && out.cited.len() < 4 && (out.sure < 2 || (*worth >= 6 && its() && verse_cites::is_known(&c.work))) {
            out.cited.push(c.shown());
        }
    }
    // its translations: one of each kind (the editions of a book say the same)
    let mut said: Vec<String> = vec![];
    for n in notes {
        let Some(tr) = n.translation.as_deref().and_then(verse_tidy::translation) else { continue };
        let tr = &tr;
        let lang = verse_read::lang_of(tr);
        if out.translations.iter().filter(|t| t.0 == lang).count() >= if lang == "es" { 3 } else { 5 } || out.translations.iter().any(|t| t.2 .0 == n.place.0) {
            continue;
        }
        let f = letters(tr);
        if said.iter().any(|s| part_in(s, &f) >= 0.5 || part_in(&f, s) >= 0.5) {
            continue;
        }
        out.translations.push((lang, tr.clone(), n.place));
        said.push(f);
    }
    // (the word for word that has the words of the verse, and not only some of them)
    let covers = |s: &str| {
        let words: String = s.split("; ").filter_map(|e| e.split(" — ").next()).map(letters).collect();
        words.len() * 10 >= own.len() * 6
    };
    out.synonyms = notes.iter().filter(|n| n.synonyms.as_deref().is_some_and(covers)).map(|n| (n.synonyms.clone().unwrap(), n.place)).next();
    for n in notes {
        if let Some((a, b)) = n.comment {
            if out.comments.len() < 6 && out.comments.iter().all(|c| c.0 != n.place.0) {
                out.comments.push((n.place.0, a, b));
            }
        }
    }
}

/// Where a verse goes in its work. In a play, what is said before the first scene of an act («1.2») goes before it («1.1.5»).
fn place(work: &str, nums: &str) -> String {
    if verse_works::is_play(work) && nums.matches('.').count() == 1 { position(&nums.replacen('.', ".0.", 1)) } else { position(nums) }
}

/// The numbers of a verse as text that goes in order: «13.81» → «0013.0081».
fn position(nums: &str) -> String {
    verse_cites::order(nums).iter().map(|n| format!("{n:04}")).collect::<Vec<_>>().join(".")
}

/// Writes it (derived tables: dropped and made again).
pub fn write(conn: &mut Connection, Gathered { outs, purports, sig }: Gathered) -> rusqlite::Result<BuildInfo> {
    let several = outs.iter().filter(|o| o.docs >= 2).count();
    let tx = conn.transaction()?;
    tx.execute_batch(
        "DROP TABLE IF EXISTS verse_index_places; DROP TABLE IF EXISTS verse_index; DROP TABLE IF EXISTS verse_index_notes;
         DROP TABLE IF EXISTS verse_index_comments; DROP TABLE IF EXISTS verse_index_purports; DROP TABLE IF EXISTS verse_index_works;
         CREATE TABLE verse_index_works(work TEXT NOT NULL, pos TEXT NOT NULL, verse_id INTEGER NOT NULL, reference TEXT NOT NULL, other INTEGER NOT NULL);
         CREATE TABLE verse_index(id INTEGER PRIMARY KEY, best TEXT NOT NULL, reference TEXT, sure INTEGER NOT NULL, work TEXT, pos TEXT, keys TEXT NOT NULL,
           docs INTEGER NOT NULL, variants INTEGER NOT NULL, synonyms TEXT, syn_doc INTEGER, syn_ord INTEGER, cited TEXT);
         CREATE TABLE verse_index_places(verse_id INTEGER NOT NULL, doc_id INTEGER NOT NULL, ordinal INTEGER NOT NULL);
         CREATE TABLE verse_index_notes(verse_id INTEGER NOT NULL, lang TEXT NOT NULL, text TEXT NOT NULL, doc_id INTEGER NOT NULL, ordinal INTEGER NOT NULL);
         CREATE TABLE verse_index_comments(verse_id INTEGER NOT NULL, doc_id INTEGER NOT NULL, ord_a INTEGER NOT NULL, at_a INTEGER NOT NULL, ord_b INTEGER NOT NULL, at_b INTEGER NOT NULL);
         CREATE TABLE verse_index_purports(reference TEXT NOT NULL, doc_id INTEGER NOT NULL, ord_a INTEGER NOT NULL, at_a INTEGER NOT NULL, ord_b INTEGER NOT NULL, at_b INTEGER NOT NULL);",
    )?;
    {
        let mut iv = tx.prepare(
            "INSERT INTO verse_index(id, best, reference, sure, work, pos, keys, docs, variants, synonyms, syn_doc, syn_ord, cited) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
        )?;
        let mut ip = tx.prepare("INSERT INTO verse_index_places(verse_id, doc_id, ordinal) VALUES (?1, ?2, ?3)")?;
        let mut it = tx.prepare("INSERT INTO verse_index_notes(verse_id, lang, text, doc_id, ordinal) VALUES (?1, ?2, ?3, ?4, ?5)")?;
        let mut ic = tx.prepare("INSERT INTO verse_index_comments VALUES (?1, ?2, ?3, ?4, ?5, ?6)")?;
        let mut iu = tx.prepare("INSERT INTO verse_index_purports VALUES (?1, ?2, ?3, ?4, ?5, ?6)")?;
        let mut iw = tx.prepare("INSERT INTO verse_index_works VALUES (?1, ?2, ?3, ?4, ?5)")?;
        // (the verse that a book gives with that number; what others say with it, a commentary, is not of the work)
        let cited = |c: &str| verse_cites::read(c).filter(|c| !c.nums.is_empty() && verse_cites::is_known(&c.work)).map(|c| (c.work.clone(), place(&c.work, &c.nums), c.shown()));
        let mut own: HashMap<(String, String), bool> = HashMap::new();
        for o in outs.iter().filter(|o| o.sure > 0) {
            for at in o.work.iter().cloned().chain(o.cited.iter().filter_map(|c| cited(c)).map(|c| (c.0, c.1))) {
                *own.entry(at).or_default() |= dia_count(&o.best) > 0;
            }
        }
        let clean: HashSet<&(String, String)> = outs.iter().filter(|o| o.sure == 1 && !o.photo).filter_map(|o| o.work.as_ref()).collect();
        // (an edition with no signs, or read by a machine, or that gives several verses in one, when another one gives them well)
        let repeated = |o: &Out, at: &(String, String)| match o.sure {
            0 => own.contains_key(at),
            1 => o.photo && clean.contains(at) || dia_count(&o.best) == 0 && own.get(at) == Some(&true) || o.reference.as_deref().is_some_and(|r| one_by_one(r).is_some_and(|l| l.iter().all(|p| own.contains_key(&(at.0.clone(), p.clone()))))),
            _ => false,
        };
        for (i, o) in outs.iter().enumerate() {
            let id = i as i64 + 1;
            let syn = o.synonyms.as_ref();
            iv.execute(params![
                id,
                o.best,
                o.reference,
                o.sure,
                o.work.as_ref().map(|w| &w.0),
                o.work.as_ref().map(|w| &w.1),
                o.keys,
                o.docs as i64,
                o.variants as i64,
                syn.map(|s| &s.0),
                syn.map(|s| s.1 .0),
                syn.map(|s| s.1 .1),
                (!o.cited.is_empty()).then(|| o.cited.join("|"))
            ])?;
            for (d, ord) in &o.places {
                ip.execute(params![id, d, ord])?;
            }
            // in its work, and in the ones other books say it is of
            if let (Some(at), Some(reference)) = (&o.work, &o.reference) {
                if !repeated(o, at) {
                    iw.execute(params![at.0, at.1, id, reference, false])?;
                }
            }
            // (`other`: the number of another edition, that finds it, and is not one verse more of the work)
            let mut works: Vec<&str> = o.work.iter().map(|w| w.0.as_str()).collect();
            let said: Vec<_> = o.cited.iter().filter_map(|c| cited(c)).collect();
            for (work, pos, shown) in &said {
                iw.execute(params![work, pos, id, shown, works.contains(&work.as_str())])?;
                works.push(work);
            }
            for (lang, text, (d, ord)) in &o.translations {
                it.execute(params![id, lang, text, d, ord])?;
            }
            for (d, a, b) in &o.comments {
                ic.execute(params![id, d, a.0, a.1 as i64, b.0, b.1 as i64])?;
            }
        }
        for (r, d, a, b) in &purports {
            iu.execute(params![r, d, a.0, a.1 as i64, b.0, b.1 as i64])?;
        }
    }
    tx.execute_batch(
        "CREATE INDEX verse_index_places_v ON verse_index_places(verse_id);
         CREATE INDEX verse_index_places_d ON verse_index_places(doc_id, ordinal);
         CREATE INDEX verse_index_notes_v ON verse_index_notes(verse_id);
         CREATE INDEX verse_index_comments_v ON verse_index_comments(verse_id);
         CREATE INDEX verse_index_purports_r ON verse_index_purports(reference);
         CREATE INDEX verse_index_work ON verse_index(work, pos) WHERE work IS NOT NULL;
         CREATE INDEX verse_index_works_w ON verse_index_works(work, pos);",
    )?;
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
    /// its work, if it is one of those of `works`
    pub work: Option<String>,
    /// how the work that is being read calls it, if it is not by `reference`
    pub called: Option<String>,
    /// 2: its reference is that of the books of verses; 1: that of a book that names its verses; 0: as the books that
    /// quote it say
    pub sure: i64,
    /// other references the books give it
    pub cited: Vec<String>,
    /// where it is in the books of verses
    pub doc_id: Option<i64>,
    pub ordinal: Option<i64>,
    pub translation: Option<String>,
    /// the translation is of the same verse in another book («CC Madhya 19.167»)
    pub translation_of: Option<String>,
    /// the verses that the translation is of, when the book has one for several («SB 12.1.6-8»)
    pub group: Option<String>,
    /// the text it is taken from, if it is not of the books of verses
    pub translation_from: Option<VerseSource>,
    pub synonyms: Option<String>,
    pub synonyms_from: Option<VerseSource>,
    /// what else the books say it means
    pub notes: Vec<VerseNote>,
    /// its purport, and what other books say about it
    pub comments: Vec<VerseComment>,
    /// the other books of verses that have it, its own work first
    pub also: Vec<VerseAlso>,
    /// the translation that the user has written for it
    pub own: Option<crate::verse_own::Own>,
    /// the texts of the library that quote it (the books of verses apart)
    pub docs: i64,
    pub places: Vec<VersePlace>,
}

#[derive(Serialize, Clone)]
pub struct VerseSource {
    pub doc_id: i64,
    pub ordinal: i64,
    pub title: String,
}

/// A translation, in the words of a book of the library.
#[derive(Serialize, Clone)]
pub struct VerseNote {
    pub lang: String,
    pub text: String,
    pub from: VerseSource,
}

/// What a book says about a verse: where it begins and where it ends (`comment` gives its words).
#[derive(Serialize)]
pub struct VerseComment {
    pub from: VerseSource,
    pub at: i64,
    pub ordinal_to: i64,
    pub to: i64,
    /// the purport of that very verse in its own book
    pub own: bool,
}

/// What the texts say beside a verse of the index.
#[derive(Default)]
struct Beside {
    notes: Vec<VerseNote>,
    synonyms: Option<(String, VerseSource)>,
    comments: Vec<VerseComment>,
}

fn beside(conn: &Connection, id: Option<i64>, reference: Option<&str>) -> rusqlite::Result<Beside> {
    let mut out = Beside::default();
    if ready(conn) == 0 {
        return Ok(out);
    }
    let comment = |r: &rusqlite::Row, own: bool| {
        Ok(VerseComment { from: VerseSource { doc_id: r.get(0)?, ordinal: r.get(1)?, title: r.get(5)? }, at: r.get(2)?, ordinal_to: r.get(3)?, to: r.get(4)?, own })
    };
    if let Some(rf) = reference {
        let mut st = conn.prepare_cached(
            "SELECT c.doc_id, c.ord_a, c.at_a, c.ord_b, c.at_b, d.title FROM verse_index_purports c JOIN docs d ON d.id = c.doc_id WHERE c.reference = ?1 AND d.deleted IS NULL LIMIT 1",
        )?;
        out.comments.extend(st.query_map([rf], |r| comment(r, true))?.collect::<Result<Vec<_>, _>>()?);
        if let (true, Some((chapter, n))) = (out.comments.is_empty(), rf.rsplit_once('.').and_then(|(c, n)| Some((c, n.split('-').next()?.parse::<u32>().ok()?)))) {
            // («SB 11.11.34-41», for each of them)
            let mut st = conn.prepare_cached(
                "SELECT c.doc_id, c.ord_a, c.at_a, c.ord_b, c.at_b, d.title, c.reference FROM verse_index_purports c JOIN docs d ON d.id = c.doc_id
                 WHERE c.reference > ?1 || '.' AND c.reference < ?1 || '/' AND d.deleted IS NULL",
            )?;
            let mut rows = st.query([chapter])?;
            while let Some(r) = rows.next()? {
                let several: String = r.get(6)?;
                let has = several.rsplit_once('.').and_then(|x| x.1.split_once('-')).is_some_and(|(a, b)| a.parse().is_ok_and(|a: u32| a <= n) && b.parse().is_ok_and(|b: u32| n <= b));
                if has {
                    out.comments.push(comment(r, true)?);
                    break;
                }
            }
        }
    }
    let Some(id) = id else { return Ok(out) };
    let sure: i64 = conn.prepare_cached("SELECT sure FROM verse_index WHERE id = ?1")?.query_row([id], |r| r.get(0)).optional()?.unwrap_or(0);
    let mut st = conn.prepare_cached(
        "SELECT n.lang, n.text, n.doc_id, n.ordinal, d.title FROM verse_index_notes n JOIN docs d ON d.id = n.doc_id WHERE n.verse_id = ?1 AND d.deleted IS NULL ORDER BY n.rowid",
    )?;
    out.notes = st
        .query_map([id], |r| Ok(VerseNote { lang: r.get(0)?, text: r.get(1)?, from: VerseSource { doc_id: r.get(2)?, ordinal: r.get(3)?, title: r.get(4)? } }))?
        .collect::<Result<_, _>>()?;
    out.synonyms = conn
        .prepare_cached("SELECT v.synonyms, v.syn_doc, v.syn_ord, d.title FROM verse_index v JOIN docs d ON d.id = v.syn_doc WHERE v.id = ?1 AND d.deleted IS NULL")?
        .query_row([id], |r| Ok((r.get(0)?, VerseSource { doc_id: r.get(1)?, ordinal: r.get(2)?, title: r.get(3)? })))
        .optional()?;
    let mut st = conn.prepare_cached(
        "SELECT c.doc_id, c.ord_a, c.at_a, c.ord_b, c.at_b, d.title FROM verse_index_comments c JOIN docs d ON d.id = c.doc_id WHERE c.verse_id = ?1 AND d.deleted IS NULL ORDER BY c.rowid",
    )?;
    let more = st.query_map([id], |r| comment(r, false))?.collect::<Result<Vec<_>, _>>()?;
    // (the commentary of a book that names its verses is their purport)
    for (i, mut c) in more.into_iter().enumerate() {
        c.own = sure == 1 && i == 0;
        if out.comments.iter().all(|o| o.from.doc_id != c.from.doc_id) {
            out.comments.push(c);
        }
    }
    Ok(out)
}

/// The words of a commentary.
pub fn comment(conn: &Connection, doc: i64, (ord_a, at_a): (i64, i64), (ord_b, at_b): (i64, i64)) -> rusqlite::Result<String> {
    let mut st = conn.prepare_cached("SELECT ordinal, text FROM sections WHERE doc_id = ?1 AND ordinal BETWEEN ?2 AND ?3 ORDER BY ordinal")?;
    let mut rows = st.query([doc, ord_a, ord_b])?;
    let mut out = String::new();
    while let Some(r) = rows.next()? {
        let (ord, text): (i64, String) = (r.get(0)?, r.get(1)?);
        let text = composed(&text);
        let a = if ord == ord_a { at_a as usize } else { 0 };
        let b = if ord == ord_b { (at_b as usize).min(text.len()) } else { text.len() };
        // (the text has changed since the index was made)
        let Some(s) = text.get(a..b) else { continue };
        if !out.is_empty() {
            out.push_str("\n\n");
        }
        out.push_str(s.trim());
    }
    Ok(out)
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

/// «…Your supreme abode.Text 4Text 6»: the way to the verse before and to the next one, that came with the page of the web it is
/// from (1700 verses, nearly all of ŚB 10 and CC Ādi)
fn without_steps(s: &str) -> &str {
    static STEPS: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?:(?:Text|TEXT)[sS]? \d+(?:[-–]\d+)?|CHAPTER [A-Z]+(?:-[A-Z]+)?){1,2}$").unwrap());
    match STEPS.find(s) {
        Some(m) if !s[..m.start()].is_empty() && !s[..m.start()].ends_with(char::is_whitespace) => &s[..m.start()],
        _ => s,
    }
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
            translation: part("**Translation.**").map(|s| without_steps(&s).to_string()),
            synonyms: part("*Synonyms.*"),
        })
    }
    /// from Vedabase: with the verse in its own lines (those of the Ślokāmṛtam are cut anywhere)
    fn in_lines(&self) -> bool {
        ["BG ", "SB ", "Īśo ", "NOI ", "CC "].iter().any(|w| self.reference.starts_with(w))
    }
}

/// what the library looks like now (texts, sizes, last change): the index is out of date when it differs from the one it was built with
pub(crate) fn signature(conn: &Connection) -> String {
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
    /// verses in the index (0 = not built yet, or made in another way: it cannot be read, and it is made again)
    pub verses: i64,
    /// the library changed after the index was built
    pub stale: bool,
    /// hours since it was built (a great many, if it was made in another way: MADE)
    pub age_hours: i64,
}

/// How many verses it has, if it can be read: 0 when it is not built, or was made in another way.
pub(crate) fn ready(conn: &Connection) -> i64 {
    let made = crate::db::get_meta(conn, "verse_index_made").ok().flatten().as_deref() == Some(MADE);
    let verses = || crate::db::get_meta(conn, "verse_index").ok().flatten().and_then(|v| v.parse().ok());
    made.then(verses).flatten().unwrap_or(0)
}

pub fn status(conn: &Connection) -> Status {
    let verses = ready(conn);
    let sig = crate::db::get_meta(conn, "verse_index_sig").ok().flatten();
    let at: i64 = crate::db::get_meta(conn, "verse_index_at").ok().flatten().and_then(|v| v.parse().ok()).unwrap_or(0);
    if verses == 0 && crate::db::get_meta(conn, "verse_index").ok().flatten().is_some_and(|n| n != "0") {
        return Status { verses: 0, stale: true, age_hours: 9999 };
    }
    Status { verses, stale: sig.as_deref().is_some_and(|b| b != signature(conn).as_str()), age_hours: if at > 0 { (now_secs() - at).max(0) / 3600 } else { 0 } }
}

/// The lines of a verse read in the middle of a text: without the marks of the italics («*śuddha-sattva-viśeṣātmā … kīrtitā* | …»).
fn in_running_text(v: &str) -> String {
    let v = v.replace(['*', '_', '\\'], "");
    let v = v.split(['|', '\n']).map(str::trim).filter(|l| !l.is_empty()).collect::<Vec<_>>().join("\n");
    if v.contains('\n') { v } else { verse_read::in_lines(&v).unwrap_or(v) }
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
    let entry = own.clone();
    let own = own.map(|b| letters(&b));
    seeds.sort_by_cached_key(|s| {
        let l = letters(&s.lines);
        (Some((s.doc_id, s.ordinal)) != main, !l.contains(q), own.as_deref().is_some_and(|o| !same_verse(o, &l)), origin(&s.reference))
    });
    let docs = places.iter().map(|(p, _)| p.doc_id).collect::<HashSet<_>>().len() as i64;
    places.truncate(80);
    let places = places.into_iter().map(|(p, _)| p).collect();
    let Some(first) = seeds.first() else {
        // of no book of verses: as the texts that have it say
        let Some(id) = id else { return Ok(None) };
        type Own = (String, Option<String>, i64, Option<String>, Option<String>);
        let own: Option<Own> = conn
            .prepare_cached("SELECT best, reference, sure, cited, work FROM verse_index WHERE id = ?1")?
            .query_row([id], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?)))
            .optional()?;
        let Some((best, reference, sure, cited, work)) = own else { return Ok(None) };
        let mut b = beside(conn, Some(id), None)?;
        let said = (!b.notes.is_empty()).then(|| b.notes.remove(0));
        let (synonyms, synonyms_from) = b.synonyms.map_or((None, None), |(s, from)| (Some(s), Some(from)));
        return Ok(Some(VerseHit {
            own: crate::verse_own::of(conn, Some(id), &best, reference.as_deref())?,
            id,
            best: in_running_text(&best),
            reference,
            work,
            called: None,
            sure,
            cited: cited.iter().flat_map(|c| c.split('|')).map(String::from).collect(),
            doc_id: None,
            ordinal: None,
            translation: said.as_ref().map(|n| n.text.clone()),
            translation_of: None,
            group: None,
            translation_from: said.map(|n| n.from),
            synonyms,
            synonyms_from,
            notes: b.notes,
            comments: b.comments,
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
    // (several verses with one translation: it is in the first one of them)
    let group = if whole.is_none() { group_of(conn, first)? } else { None };
    let mut translation = first.translation.clone().or_else(|| whole?.translation.clone()).or_else(|| group.as_ref()?.translation.clone());
    // (those of the Ślokāmṛtam have lost letters: «uddha-sattva»)
    let mut synonyms = lines.and_then(|s| s.synonyms.clone()).or_else(|| first.synonyms.clone()).or_else(|| whole?.synonyms.clone()).or_else(|| group.as_ref()?.synonyms.clone());
    // what it does not have, as the other books say it
    let mut b = beside(conn, id, Some(&first.reference))?;
    let (mut translation_from, mut synonyms_from) = (None, None);
    if translation.is_none() && !b.notes.is_empty() {
        let n = b.notes.remove(0);
        (translation, translation_from) = (Some(n.text), Some(n.from));
    }
    if let (None, Some((s, from))) = (&synonyms, b.synonyms) {
        (synonyms, synonyms_from) = (Some(s), Some(from));
    }
    let best = &lines.unwrap_or(first).lines;
    // (a piece of it in «Versos», and whole in the index: with the translation of the whole, and that of the piece after it)
    let entire = entry.as_ref().filter(|e| !is_of_whole_work(&first.reference) && in_metre(e) && !in_metre(best));
    if let (Some(_), Some(piece), None, false) = (entire, translation.as_ref(), &translation_from, b.notes.is_empty()) {
        let title = conn.prepare_cached("SELECT title FROM docs WHERE id = ?1")?.query_row([first.doc_id], |r| r.get(0))?;
        let of_piece = VerseNote { lang: verse_read::lang_of(piece).to_string(), text: piece.clone(), from: VerseSource { doc_id: first.doc_id, ordinal: first.ordinal, title } };
        let n = std::mem::replace(&mut b.notes[0], of_piece);
        (translation, translation_from) = (Some(n.text), Some(n.from));
    }
    let best = entire.unwrap_or(best);
    let (work, cited): (Option<String>, Option<String>) = match id {
        // (there may be no index yet)
        None => (None, None),
        Some(id) => conn
            .prepare_cached("SELECT work, cited FROM verse_index WHERE id = ?1 AND reference = ?2")?
            .query_row(params![id, first.reference], |r| Ok((r.get(0)?, r.get(1)?)))
            .optional()?
            .unwrap_or_default(),
    };
    let cited = cited.iter().flat_map(|c| c.split('|')).map(String::from).collect();
    Ok(Some(VerseHit {
        own: crate::verse_own::of(conn, id, best, Some(&first.reference))?,
        id: id.unwrap_or(0),
        best: if best.contains('\n') { best.clone() } else { verse_read::in_lines(best).unwrap_or_else(|| best.clone()) },
        reference: Some(first.reference.clone()),
        work,
        called: None,
        sure: 2,
        cited,
        doc_id: Some(first.doc_id),
        ordinal: Some(first.ordinal),
        translation,
        translation_of: whole.map(|s| s.reference.clone()),
        group: group.map(|g| g.reference),
        translation_from,
        synonyms,
        synonyms_from,
        notes: b.notes,
        comments: b.comments,
        also,
        docs,
        places,
    }))
}

/// Verses that the book translates together: in «Versos» the first one has the translation, and the others nothing.
struct Group {
    /// «SB 12.1.6-8»
    reference: String,
    translation: Option<String>,
    synonyms: Option<String>,
}

/// The group a verse is in (None: it is by itself).
fn group_of(conn: &Connection, of: &Seed) -> rusqlite::Result<Option<Group>> {
    let of_chapter = |r: &str| r.rsplit_once('.').map(|(c, n)| (c.to_string(), n.to_string()));
    let bare = |s: &Seed| s.translation.is_none() && s.synonyms.is_none();
    let Some((chapter, _)) = of_chapter(&of.reference).filter(|_| of.in_lines() && (bare(of) || of.translation.is_some())) else { return Ok(None) };
    let mut st = conn.prepare_cached("SELECT text FROM sections WHERE doc_id = ?1 AND ordinal = ?2")?;
    let mut at = |ord: i64| -> rusqlite::Result<Option<Seed>> {
        let text: Option<String> = st.query_row([of.doc_id, ord], |r| r.get(0)).optional()?;
        Ok(text.and_then(|t| Seed::read(of.doc_id, ord, &t)).filter(|s| of_chapter(&s.reference).is_some_and(|c| c.0 == chapter)))
    };
    // back to the one with the translation…
    let mut head = None;
    if of.translation.is_none() {
        for k in 1..=12 {
            let Some(s) = at(of.ordinal - k)? else { return Ok(None) };
            if s.translation.is_some() {
                head = Some(s);
                break;
            }
            if !bare(&s) {
                return Ok(None);
            }
        }
        if head.is_none() {
            return Ok(None);
        }
    }
    let head = head.as_ref().unwrap_or(of);
    // …and on to the last one without it
    let mut last = None;
    for ord in head.ordinal + 1..=head.ordinal + 14 {
        match at(ord)? {
            Some(s) if bare(&s) => last = Some(s.reference),
            _ => break,
        }
    }
    let end = last.and_then(|l| of_chapter(&l)).map(|(_, n)| n.rsplit('-').next().unwrap_or(&n).to_string());
    Ok(end.map(|end| Group { reference: format!("{}-{end}", head.reference.rsplit_once('-').map_or(head.reference.as_str(), |x| x.0)), translation: head.translation.clone(), synonyms: head.synonyms.clone() }))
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
    if ready(conn) > 0 {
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
    if ready(conn) == 0 {
        return Ok(None);
    }
    let theirs: Vec<i64> = match person {
        None => vec![],
        Some(p) => conn
            .prepare(
                "SELECT v.id FROM verse_index v WHERE v.sure = 2 AND v.id IN
                   (SELECT x.verse_id FROM verse_index_places x JOIN docs d ON d.id = x.doc_id WHERE d.person_id = ?1 AND d.deleted IS NULL)
                 ORDER BY v.reference",
            )?
            .query_map([p], |r| r.get(0))?
            .collect::<Result<_, _>>()?,
    };
    let all: Vec<i64> = conn
        .prepare("SELECT id FROM (SELECT id, reference FROM verse_index WHERE sure = 2 ORDER BY docs DESC, reference LIMIT 120) ORDER BY reference")?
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
/// verses first, the most widespread first. If no verse has them, the ones that have them with some letter changed
/// («aim guruve namah»: a mistake, or another way of writing it).
pub fn search(conn: &Connection, query: &str, limit: usize) -> rusqlite::Result<Vec<VerseHit>> {
    let q = letters(query);
    if q.len() < 6 || ready(conn) == 0 {
        return Ok(vec![]);
    }
    let mut ids: Vec<i64> = vec![];
    {
        // (a very long one of no book is not a verse but the contents page of one, with the first line of each)
        let mut st = conn.prepare(
            "SELECT id, best, keys FROM verse_index WHERE keys LIKE ?1 AND (sure > 0 OR length(best) <= 420)
             ORDER BY sure = 2 DESC, reference IS NULL AND NOT EXISTS (SELECT 1 FROM verse_index_notes n WHERE n.verse_id = verse_index.id), docs DESC, id",
        )?;
        let mut rows = st.query([format!("%{q}%")])?;
        while let Some(r) = rows.next()? {
            if ids.len() >= limit {
                break;
            }
            // (nor what is said beside it, in a spelling that has several verses together)
            let (id, best, keys): (i64, String, String) = (r.get(0)?, r.get(1)?, r.get(2)?);
            let most = letters(&best).len() * 9 / 5 + 40;
            if keys.split('|').any(|k| k.len() <= most && k.contains(&q)) {
                ids.push(id);
            }
        }
    }
    let near = ids.is_empty();
    if near && q.len() >= 10 {
        let near = Near::new(&q);
        let mut found: Vec<(usize, i64, i64)> = vec![];
        let mut st = conn.prepare("SELECT id, keys, docs FROM verse_index")?;
        let mut rows = st.query([])?;
        while let Some(r) = rows.next()? {
            if let Some(wrong) = near.best(r.get_ref(1)?.as_bytes()?) {
                found.push((wrong, -r.get::<_, i64>(2)?, r.get(0)?));
            }
        }
        found.sort();
        // (only those that are as near as the nearest one, or a letter more)
        let least = found.first().map_or(0, |f| f.0);
        ids = found.into_iter().take_while(|f| f.0 <= least + 1).take(limit).map(|f| f.2).collect();
    }
    let mut out = vec![];
    for id in ids {
        out.extend(card(conn, Some(id), None, if near { "" } else { &q })?);
    }
    Ok(out)
}

/// What a reference that was typed gives.
#[derive(Serialize)]
pub struct Typed {
    pub work: String,
    pub nums: Vec<u32>,
    pub verses: Vec<VerseHit>,
}

/// The verse of a reference to a work that is not whole in «Versos», or the first ones of a chapter; none, if the work is there
/// but that verse is not.
pub fn typed(conn: &Connection, q: &str) -> rusqlite::Result<Option<Typed>> {
    let Some((work, nums)) = verse_cites::typed(q).filter(|_| ready(conn) > 0) else { return Ok(None) };
    let pos = place(&work, &nums.iter().map(|n| n.to_string()).collect::<Vec<_>>().join("."));
    let mut ids: Vec<(i64, String)> = conn
        .prepare_cached(
            // («Rādhikāṣṭaka 3»: also the one of the Stavāvalī, «Rādhikāṣṭaka (Stavāvalī)»)
            "SELECT v.id, w.reference FROM verse_index_works w JOIN verse_index v ON v.id = w.verse_id WHERE (w.work = ?1 OR w.work LIKE ?1 || ' (%') AND (w.pos = ?2 OR w.pos LIKE ?2 || '.%')
             ORDER BY w.pos, w.other, v.sure DESC, v.docs DESC, v.id LIMIT 40",
        )?
        .query_map(params![work, pos], |r| Ok((r.get(0)?, r.get(1)?)))?
        .collect::<Result<_, _>>()?;
    if ids.is_empty() {
        ids = conn
            .prepare_cached("SELECT verse_id, reference FROM verse_index_works WHERE (work = ?1 OR work LIKE ?1 || ' (%') AND reference LIKE '%-%' ORDER BY pos")?
            .query_map([&work], |r| Ok((r.get(0)?, r.get(1)?)))?
            .filter(|r: &rusqlite::Result<(i64, String)>| r.as_ref().map_or(true, |r| goes_over(&r.1, &nums)))
            .collect::<Result<_, _>>()?;
    }
    let mut verses = vec![];
    for (id, reference) in ids {
        verses.extend(listed(conn, id, reference)?);
    }
    // (that verse is in no book, but others of the work are)
    let some = !verses.is_empty() || conn.prepare_cached("SELECT 1 FROM verse_index_works WHERE work = ?1 OR work LIKE ?1 || ' (%' LIMIT 1")?.exists([&work])?;
    Ok(some.then_some(Typed { work, nums, verses }))
}

/// Whether «Vraja-vilāsa-stava 29-30» has the verse 30.
fn goes_over(reference: &str, nums: &[u32]) -> bool {
    let Some(((n, chapter), (before, last))) = nums.split_last().zip(reference.rsplit_once(' ').and_then(|r| r.1.rsplit_once('-'))) else { return false };
    let from = verse_cites::order(before);
    from.split_last().is_some_and(|(a, c)| c == chapter && last.parse().is_ok_and(|b: u32| (*a..=b).contains(n)))
}

/// Looks for some letters inside others, with a few of them changed, missing or too many (Myers: the whole index in some
/// hundredths of a second).
struct Near {
    /// where each letter is among the ones looked for
    peq: [u64; 256],
    len: usize,
    most: usize,
}

impl Near {
    fn new(q: &str) -> Near {
        let q = &q.as_bytes()[..q.len().min(64)];
        let mut peq = [0u64; 256];
        for (i, c) in q.iter().enumerate() {
            peq[*c as usize] |= 1 << i;
        }
        Near { peq, len: q.len(), most: (q.len() / 8).max(1) }
    }
    /// How many letters are wrong in the nearest place, if they are few.
    fn best(&self, text: &[u8]) -> Option<usize> {
        let top = 1u64 << (self.len - 1);
        let (mut pv, mut mv, mut score, mut best) = (!0u64, 0u64, self.len, usize::MAX);
        for c in text {
            let eq = self.peq[*c as usize];
            let xv = eq | mv;
            let xh = (((eq & pv).wrapping_add(pv)) ^ pv) | eq;
            let ph = mv | !(xh | pv);
            let mh = pv & xh;
            if ph & top != 0 {
                score += 1;
            }
            if mh & top != 0 {
                score -= 1;
            }
            // (it may begin anywhere: nothing is carried in)
            let ph = ph << 1;
            pv = (mh << 1) | !(xv | ph);
            mv = ph & xv;
            best = best.min(score);
        }
        (best <= self.most).then_some(best)
    }
}

/// A verse by its number in the index, as it is shown on its page.
pub fn one(conn: &Connection, id: i64) -> rusqlite::Result<Option<VerseHit>> {
    if ready(conn) == 0 { Ok(None) } else { card(conn, Some(id), None, "") }
}

/// A verse next to another one, to go to it.
#[derive(Serialize, Debug, PartialEq)]
pub struct VerseStep {
    pub id: i64,
    pub reference: String,
}

/// …read as one of a work that has it with another name («BRS 1.2.234», which is CC Madhya 17.136).
pub fn one_in(conn: &Connection, id: i64, work: Option<&str>) -> rusqlite::Result<Option<VerseHit>> {
    let Some(work) = work.filter(|_| ready(conn) > 0) else { return one(conn, id) };
    let reference: Option<String> = conn.prepare_cached("SELECT reference FROM verse_index_works WHERE verse_id = ?1 AND work = ?2 ORDER BY other, pos")?.query_row(params![id, work], |r| r.get(0)).optional()?;
    match reference {
        Some(r) => listed(conn, id, r),
        None => one(conn, id),
    }
}

/// The verses before and after one, in the work it is of, or in the one it is being read in.
pub fn steps_in(conn: &Connection, id: i64, work: Option<&str>) -> rusqlite::Result<(Option<VerseStep>, Option<VerseStep>)> {
    if ready(conn) == 0 {
        return Ok((None, None));
    }
    let next = |than: &str, order: &str| {
        conn.prepare_cached(&format!(
            "SELECT w.verse_id, w.reference FROM verse_index_works w
             JOIN (SELECT work, min(pos) pos FROM verse_index_works WHERE verse_id = ?1 AND NOT other AND work = COALESCE(?2, (SELECT work FROM verse_index WHERE id = ?1))) o
             WHERE w.work = o.work AND NOT w.other AND (w.pos, w.verse_id) {than} (o.pos, ?1) ORDER BY w.pos {order}, w.verse_id {order} LIMIT 1"
        ))?
        .query_row(params![id, work], |r| Ok(VerseStep { id: r.get(0)?, reference: r.get(1)? }))
        .optional()
    };
    Ok((next("<", "DESC")?, next(">", "ASC")?))
}
#[cfg(test)]
fn steps(conn: &Connection, id: i64) -> rusqlite::Result<(Option<VerseStep>, Option<VerseStep>)> {
    steps_in(conn, id, None)
}

/// A work whose verses are known by the texts that quote them, or by the book itself.
#[derive(Serialize)]
pub struct VerseWork {
    pub work: String,
    pub verses: i64,
    /// its chapters, with how many verses of each there are («1», «10.14»); empty: it is not divided
    pub chapters: Vec<(String, i64)>,
}

/// The works that are not whole in «Versos»: those with some verses in the index, the ones with more of them first.
pub fn works(conn: &Connection) -> rusqlite::Result<Vec<VerseWork>> {
    if ready(conn) == 0 {
        return Ok(vec![]);
    }
    let mut st = conn.prepare("SELECT work, pos FROM verse_index_works WHERE NOT other ORDER BY work, pos")?;
    let mut rows = st.query([])?;
    let mut out: Vec<VerseWork> = vec![];
    while let Some(r) = rows.next()? {
        let (work, pos): (String, String) = (r.get(0)?, r.get(1)?);
        if out.last().is_none_or(|w| w.work != work) {
            out.push(VerseWork { work, verses: 0, chapters: vec![] });
        }
        let w = out.last_mut().unwrap();
        w.verses += 1;
        let chapter = chapter_of(&w.work, &pos);
        // (those with no number of their own may be in several places: «Lalita-mādhava 5», said of the whole act)
        match w.chapters.iter_mut().rev().find(|c| c.0 == chapter) {
            Some(c) => c.1 += 1,
            None => w.chapters.push((chapter, 1)),
        }
    }
    for w in &mut out {
        // (some of its verses said by chapter and some not: it is read in one go)
        if w.verses < 40 || w.chapters.iter().filter(|c| c.0.is_empty()).map(|c| c.1).sum::<i64>() * 3 > w.verses {
            w.chapters.clear();
        }
    }
    out.retain(|w| w.verses >= 3 && verse_cites::is_known(&w.work));
    out.sort_by(|a, b| b.verses.cmp(&a.verses).then(a.work.cmp(&b.work)));
    Ok(out)
}

/// «0013.0081» → «13», «0088» → «», and in the works of three numbers (the Bhakti-rasāmṛta-sindhu) «0001.0002.0234» → «1.2»
fn chapter_of(work: &str, pos: &str) -> String {
    // (a verse and the one it goes up to, «0013.0081.0083», is of chapter 13: only «10.14.8» has three numbers here)
    let n: Vec<String> = pos.split('.').filter(|p| !p.is_empty()).map(|p| p.trim_start_matches('0').to_string()).collect();
    match n.len() {
        0 | 1 => String::new(),
        2 => n[0].clone(),
        _ if work == "BRS" || work == "Bṛhad-bhāgavatāmṛta" => format!("{}.{}", n[0], n[1]),
        _ => n[0].clone(),
    }
}

/// A verse as it is called in the work that is being read («Brahma-saṁhitā 5.29», that in «Versos» is CC Ādi 5.22).
fn listed(conn: &Connection, id: i64, reference: String) -> rusqlite::Result<Option<VerseHit>> {
    let v = card(conn, Some(id), None, "")?;
    Ok(v.map(|v| VerseHit { called: (v.reference.as_deref() != Some(&reference)).then_some(reference), ..v }))
}

/// The verses of a work, or of one of its chapters, in order.
pub fn of_work(conn: &Connection, work: &str, chapter: Option<&str>) -> rusqlite::Result<Vec<VerseHit>> {
    if ready(conn) == 0 {
        return Ok(vec![]);
    }
    let all: Vec<(i64, String, String)> = conn
        .prepare("SELECT verse_id, pos, reference FROM verse_index_works WHERE work = ?1 AND NOT other ORDER BY pos, verse_id")?
        .query_map([work], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?
        .collect::<Result<_, _>>()?;
    let mut out = vec![];
    for (id, _, reference) in all.into_iter().filter(|(_, pos, _)| chapter.is_none_or(|c| chapter_of(work, pos) == c)).take(700) {
        out.extend(listed(conn, id, reference)?);
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_translation_ends_where_it_ends() {
        let of = |end: &str| Seed::read(1, 1, &format!("::: verse SB 10.14.5\npureha bhūman\n:::\n\n**Translation.** {end}\n\n*Synonyms.* purā — previously")).unwrap().translation.unwrap();
        assert_eq!(of("Your supreme abode.Text 4Text 6"), "Your supreme abode.");
        assert_eq!(of("He is the winner!”Texts 13-14Text 17"), "He is the winner!”");
        assert_eq!(of("The last of the chapter.Text 60"), "The last of the chapter.");
        assert_eq!(of("The first of the chapter.CHAPTER TWENTY-EIGHTText 2"), "The first of the chapter.");
        assert_eq!(of("To Arjuna.TEXT 8TEXTS 10-11"), "To Arjuna.");
        assert_eq!(of("As was said in Text 4"), "As was said in Text 4");
    }
    #[test]
    fn folds_to_letters() {
        assert_eq!(letters("Kṛṣṇa, bhaktyā-vihīnā!"), "krsnabhaktyavihina");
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

    /// The Gauḍīya Kaṇṭhahāra has whole passages in one block: what another book has of one of them does not go away with the
    /// verse that it begins with, that more texts have (29-12-2026: Prema-vivarta 6.3-6, that could not be found).
    #[test]
    fn a_passage_does_not_take_its_verses_away() {
        let mut conn = quoted();
        let first = "kṛṣṇa-bahirmukha hañā bhoga-vāñchā kare\nnikaṭa-stha māyā tāre jāpaṭiyā dhare";
        let rest = "piśācī pāile yena mati-cchanna haya\nmāyā-grasta jīvera haya se bhāvodaya\nāmi nitya kṛṣṇa-dāsa ei kathā bhūle\nmāyāra naphara hañā cira-dina būle";
        let text = |of: &str, v: &str| format!("### The jīva\n\n::: verse {of}\n{v}\n:::\n\n**Translation.** As soon as the jīva forgets.");
        for (id, source, text) in [
            (11, "calibre:1234", text("Prema-vivarta", &format!("{first}\n{rest}"))),
            (12, "x:1", text("Prema-vivarta 6.3-6", rest)),
            (13, "x:2", text("Prema-vivarta 6.2", first)),
            (14, "x:3", text("Prema-vivarta 6.2", first)),
            (15, "x:4", text("Prema-vivarta 6.2", first)),
        ] {
            conn.execute("INSERT INTO docs(id, collection, dir, title, stem, kind, source) VALUES (?1, 'Libros', 'Libros', ?2, ?2, 'md', ?2)", params![id, source]).unwrap();
            conn.execute("INSERT INTO sections(doc_id, ordinal, heading, text) VALUES (?1, 0, 'Jīva-tattva', ?2)", params![id, text]).unwrap();
        }
        build(&mut conn).unwrap();
        let of = |q: &str| search(&conn, q, 5).unwrap().into_iter().next().map(|v| (v.best, v.reference));
        assert_eq!(of("pisaci paile yena mati cchanna haya"), Some((rest.to_string(), Some("Prema-vivarta 6.3-6".to_string()))));
        assert_eq!(of("nikata stha maya tare japatiya dhare"), Some((first.to_string(), Some("Prema-vivarta 6.2".to_string()))));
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
        assert!(st.stale && st.age_hours >= 24 && st.verses == 0);
        // and nothing fails in the meantime, though it lacks some of the tables (0.27.0: nothing was found until it was made again)
        conn.execute_batch("DROP TABLE verse_index_works; DROP TABLE verse_index_notes; DROP TABLE verse_index_purports").unwrap();
        assert!(search(&conn, "sarva dharman parityajya", 5).unwrap().is_empty());
        assert_eq!(at(&conn, &[(2, 0)]).unwrap()[0].reference.as_deref(), Some("BG 18.66"));
        assert!(typed(&conn, "brs 1.1.11").unwrap().is_none() && works(&conn).unwrap().is_empty() && of_work(&conn, "BRS", None).unwrap().is_empty());
        assert!(of_day(&conn, None, 1).unwrap().is_none() && one(&conn, 1).unwrap().is_none() && steps(&conn, 1).unwrap() == (None, None));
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
    fn several_verses_one_by_one() {
        assert_eq!(one_by_one("BRS 1.2.255-6"), Some(vec!["0001.0002.0255".into(), "0001.0002.0256".into()]));
        assert_eq!((one_by_one("BRS 1.2.234"), one_by_one("Caitanya-candrāmṛta 88")), (None, None));
        assert!(goes_over("Vraja-vilāsa-stava 29-30", &[30]) && goes_over("Saṅkalpa-kalpavṛkṣa 2.10-12", &[2, 11]));
        assert!(!goes_over("Vraja-vilāsa-stava 29-30", &[31]) && !goes_over("Saṅkalpa-kalpavṛkṣa 2.10-12", &[1, 11]) && !goes_over("Navāṣṭaka 3", &[3]));
    }

    /// «Versos» has of the Manaḥ-śikṣā only what a purport quotes of it.
    #[test]
    fn a_piece_of_a_verse_is_shown_whole() {
        let mut conn = library();
        let piece = "guru-varaṁ mukunda-preṣṭhatve smara\nparam ajasraṁ nanu manaḥ";
        let whole = "na dharmaṁ nādharmaṁ śruti-gaṇa-niruktaṁ kila kuru\nvraje rādhā-kṛṣṇa-pracura-paricaryām iha tanu\nśacī-sūnuṁ nandīśvara-pati-sutatve guru-varaṁ\nmukunda-preṣṭhatve smara param ajasraṁ nanu manaḥ";
        for (doc, ord, heading, text) in [(1, 9, "Manaḥ-śikṣā 2", format!("::: verse Manaḥ-śikṣā 2\n{piece}\n:::\n\n**Translation.** Think of the spiritual master as dear to Mukunda.\n")), (5, 21, "", format!("He said:\n\n{whole}\n\n(Manaḥ-śikṣā 2)\n\nO my dear mind, please do not perform any dharma.")), (6, 21, "", format!("And again:\n\n{whole}\n\n"))] {
            conn.execute("INSERT INTO sections(doc_id, ordinal, heading, text) VALUES (?1, ?2, ?3, ?4)", params![doc, ord, heading, text]).unwrap();
        }
        build(&mut conn).unwrap();
        let t = typed(&conn, "manah siksa 2").unwrap().unwrap();
        assert_eq!((t.verses.len(), t.verses[0].best.as_str()), (1, whole));
        // with the translation of the whole, and that of the piece after it
        assert_eq!(t.verses[0].translation.as_deref(), Some("O my dear mind, please do not perform any dharma."));
        assert_eq!(t.verses[0].notes[0].text, "Think of the spiritual master as dear to Mukunda.");
    }

    /// SB 12.1.6-8 have one translation, that is in the first of them.
    #[test]
    fn verses_translated_together() {
        let conn = quoted();
        let lines = ["nandivardhana ājeyo\nmahānandiḥ sutas tataḥ", "samā bhokṣyanti pṛthivīṁ\nkuru-śreṣṭha kalau nṛpāḥ", "mahāpadma-patiḥ kaścin\nnandaḥ kṣatra-vināśa-kṛt", "sa eka-cchatrāṁ pṛthivīm\nanullaṅghita-śāsanaḥ"];
        for (i, l) in lines.iter().enumerate() {
            let tr = if i % 3 == 0 { format!("**Translation.** The translation of {}.\n", i + 6) } else { String::new() };
            conn.execute("INSERT INTO sections(doc_id, ordinal, heading, text) VALUES (2, ?1, ?2, ?3)", params![20 + i as i64, format!("SB 12.1.{}", i + 6), format!("::: verse SB 12.1.{}\n{l}\n:::\n\n{tr}", i + 6)]).unwrap();
        }
        conn.execute("INSERT INTO sections(doc_id, ordinal, heading, text) VALUES (4, 7, '', 'Of the four sons.')", []).unwrap();
        conn.execute("INSERT INTO verse_index_purports VALUES ('SB 12.1.6-8', 4, 7, 0, 7, 17)", []).unwrap();
        let v = at(&conn, &[(2, 20), (2, 21), (2, 22), (2, 23)]).unwrap();
        for x in &v[..3] {
            assert_eq!((x.translation.as_deref(), x.group.as_deref()), (Some("The translation of 6."), Some("SB 12.1.6-8")));
            assert!(x.comments.len() == 1 && x.comments[0].own);
        }
        assert_eq!((v[3].translation.as_deref(), v[3].group.as_deref(), v[3].comments.len()), (Some("The translation of 9."), None, 0));
    }

    /// The Bhakti-rasāmṛta-sindhu of a book that numbers its verses: one that the Caitanya-caritāmṛta quotes has both names.
    #[test]
    fn a_verse_with_the_name_a_book_gives_it() {
        let mut conn = library();
        let ukta = "ataḥ śrī-kṛṣṇa-nāmādi\nna bhaved grāhyam indriyaiḥ\nsevonmukhe hi jihvādau\nsvayam eva sphuraty adaḥ";
        let own = "yaḥ kenāpy atibhāgyena\njāta-śraddho ’sya sevane\nnātisakto na vairāgya-\nbhāg asyām adhikāry asau";
        conn.execute("INSERT INTO docs(id, collection, dir, title, stem, kind) VALUES (8, 'Libros', 'Libros', 'Bhakti Rasamrta Sindhu Vol. 1', 'brs', 'md')", []).unwrap();
        let brs = format!("**FIRST WAVE: ONE**\n\n**SECOND WAVE: TWO**\n\n*{}*\n\n**Translation:** One who has somehow faith is eligible. –1-\n\n*{}*\n\n**Translation:** The senses cannot grasp the name of Krsna. –2-", own.replace('\n', " "), ukta.replace('\n', " "));
        for (doc, ord, heading, text) in [(1, 9, "CC Madhya 17.136", format!("::: verse CC Madhya 17.136\n{ukta}\n:::\n\n**Translation.** Material senses cannot.\n")), (8, 0, "", brs)] {
            conn.execute("INSERT INTO sections(doc_id, ordinal, heading, text) VALUES (?1, ?2, ?3, ?4)", params![doc, ord, heading, text]).unwrap();
        }
        build(&mut conn).unwrap();
        let all = of_work(&conn, "BRS", Some("1.2")).unwrap();
        assert_eq!(
            all.iter().map(|v| (v.reference.as_deref().unwrap(), v.called.as_deref())).collect::<Vec<_>>(),
            [("BRS 1.2.1", None), ("CC Madhya 17.136", Some("BRS 1.2.2"))]
        );
        assert_eq!((all[0].sure, all[0].best.as_str(), all[0].translation.as_deref()), (1, own, Some("One who has somehow faith is eligible.")));
        assert_eq!(all[1].cited, ["BRS 1.2.2"]);
        // from one to the next one of the same work, whatever other name it has
        assert_eq!(steps_in(&conn, all[0].id, Some("BRS")).unwrap().1.unwrap().reference, "BRS 1.2.2");
        assert_eq!(steps_in(&conn, all[1].id, Some("BRS")).unwrap().0.unwrap().reference, "BRS 1.2.1");
        assert_eq!(one_in(&conn, all[1].id, Some("BRS")).unwrap().unwrap().called.as_deref(), Some("BRS 1.2.2"));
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

    /// A library with a verse of the Caitanya-candrāmṛta that a book explains, a mantra, and the Caitanya-bhāgavata.
    fn library() -> Connection {
        let mut conn = quoted();
        for (id, title) in [(5, "Slokamrtam"), (6, "Caitanya-bhagavata")] {
            conn.execute("INSERT INTO docs(id, collection, dir, title, stem, kind) VALUES (?1, 'Libros', 'Libros', ?2, ?2, 'md')", params![id, title]).unwrap();
        }
        // (each verse with other words)
        let words = ["prabhu", "āsiyā", "nityānanda", "bhakta-gaṇa", "śuni", "advaita", "hāsite", "kahena", "saṅkīrtana", "gauracandra", "navadvīpe", "śrīvāsa", "gadādhara", "premete", "kāndiyā", "murāri", "haridāsa", "dekhiyā", "vaikuṇṭha", "ānanda", "karilā"];
        let mut n = 5usize;
        let mut line = || (0..5).map(|_| (n = (n * 48271) % 2147483647, words[n % words.len()]).1).collect::<Vec<_>>().join(" ");
        let mut cb = String::new();
        for i in 1..=24 {
            let (a, b) = (line(), line());
            cb.push_str(&format!("CB Ādi khaṇḍa {}.{i}\n\nTEXT {i}\n\n{a}\n\n{b}\n\nThe devotees laughed for the {i}th time when they heard of it.\n\nWhat is said here is explained in many other places of this very book.\n\n", 1 + i / 13));
        }
        for (doc, ord, text) in [
            (5, 0, "yathā yathā gaura-padāravinde\nvindeta bhaktiṁ kṛta-puṇya-rāśiḥ\ntathā tathotsarpati hṛdy akasmād\nrādhā-padāmbhoja-sudhāmbu-rāśiḥ\n\n(Śrī Caitanya-candrāmṛta 88)\n\nAs much as one obtains devotion to the lotus feet of Gaura, so much the ocean of nectar rises in the heart.".to_string()),
            (5, 1, "idaṁ ācamanīyaṁ aiṁ gurave namaḥ\n\nOffer ācamana into the throw-out pot.".to_string()),
            (6, 0, cb),
        ] {
            conn.execute("INSERT INTO sections(doc_id, ordinal, heading, text) VALUES (?1, ?2, '', ?3)", params![doc, ord, text]).unwrap();
        }
        build(&mut conn).unwrap();
        conn
    }

    #[test]
    fn a_verse_of_no_book_of_verses_has_its_page() {
        let conn = library();
        let hits = search(&conn, "yatha yatha gaura padaravinde", 5).unwrap();
        assert_eq!(hits.len(), 1);
        let v = one(&conn, hits[0].id).unwrap().unwrap();
        assert_eq!(v.reference.as_deref(), Some("Caitanya-candrāmṛta 88"));
        assert!(v.translation.unwrap().starts_with("As much as one obtains"));
        assert_eq!(v.translation_from.unwrap().title, "Slokamrtam");
        assert_eq!(v.best.lines().count(), 4);
        assert!(one(&conn, 99_999).unwrap().is_none());
    }

    /// A book read from a photo of its pages only adds where a verse is: its slips are shown of no verse that others have, and what
    /// cannot be read in it is of none.
    #[test]
    fn a_book_read_from_a_photo() {
        let mut conn = quoted();
        let good = "yasya prasādād bhagavat-prasādo yasyāprasādān na gatiḥ kuto ’pi\ndhyāyan stuvaṁs tasya yaśas tri-sandhyaṁ vande guroḥ śrī-caraṇāravindam";
        let slips = good.replace("guroḥ śrī-caraṇāravindam", "guroḥ śrī-caranāravindaṁ").replace("tri-sandhyaṁ", "trī-sandhyāṁ");
        let new = "vande guroḥ prasādād yaśas tasya\nstuvaṁs tri-sandhyaṁ kuto ’pi yasya";
        let odd = "ṛdṁfcēāca ā a vmgāīt cōaīoī aaf̄\nṁjṁṁṣaaḵsā scāāa īrī srccīñīrṝ";
        let block = |v: &str| format!("::: verse\n{v}\n:::\n\n");
        for (id, source, text) in [(20, "calibre:1", block(good)), (21, "calibre:2", [slips.as_str(), new, odd].map(block).concat()), (22, "calibre:3", block(&slips))] {
            conn.execute("INSERT INTO docs(id, collection, dir, title, stem, kind, source) VALUES (?1, 'Libros', 'Libros', ?2, ?2, 'md', ?2)", params![id, source]).unwrap();
            conn.execute("INSERT INTO sections(doc_id, ordinal, heading, text) VALUES (?1, 0, '', ?2)", params![id, text]).unwrap();
        }
        crate::db::set_pref(&conn, "photoBooks", Some("[\"calibre:2\",\"calibre:3\"]")).unwrap();
        build(&mut conn).unwrap();
        let hit = search(&conn, "yasya prasadad bhagavat", 5).unwrap();
        assert_eq!((hit[0].best.as_str(), hit[0].docs), (good, 3));
        assert_eq!(search(&conn, "vande guroh prasadad yasas", 5).unwrap()[0].best, new);
        assert!(conn.query_row("SELECT COUNT(*) FROM verse_index WHERE best LIKE '%vmg%'", [], |r| r.get::<_, i64>(0)).unwrap() == 0);
    }

    /// A verse that many texts have is not lost because one of them has the half of another one after it: they are two, and each
    /// one is written as more texts write it.
    #[test]
    fn two_verses_that_a_text_has_half_together() {
        let mut conn = quoted();
        let guru = "ajñāna-timirāndhasya jñānāñjana-śalākayā\ncakṣur unmīlitaṁ yena tasmai śrī-gurave namaḥ";
        let (one_half, other) = ("vāñchā-kalpa-tarubhyaś ca kṛpā-sindhubhya eva ca", "patitānāṁ pāvanebhyo vaiṣṇavebhyo namo ");
        let block = |v: &str| format!("::: verse\n{v}\n:::\n");
        let mut texts = vec![block(guru), block(guru), block(&format!("{guru} {one_half}"))];
        texts.extend(["namaḥ", "nāmaḥ", "namaḥ", "namaḥ"].map(|n| block(&format!("{one_half}\n{other}{n}"))));
        for (i, text) in texts.iter().enumerate() {
            let id = 20 + i as i64;
            conn.execute("INSERT INTO docs(id, collection, dir, title, stem, kind) VALUES (?1, 'Libros', 'Libros', ?2, ?2, 'md')", params![id, format!("Book {id}")]).unwrap();
            conn.execute("INSERT INTO sections(doc_id, ordinal, heading, text) VALUES (?1, 0, '', ?2)", params![id, text]).unwrap();
        }
        build(&mut conn).unwrap();
        assert_eq!(search(&conn, "ajnana timirandhasya", 5).unwrap()[0].best, guru);
        assert_eq!(search(&conn, "vancha kalpa tarubhyas", 5).unwrap()[0].best, format!("{one_half}\n{other}namaḥ"));
    }

    /// A play is read by its acts, and what comes before the first scene goes before it; the number that another book gives to a
    /// verse finds it too, and it is not one verse more.
    #[test]
    fn a_play_with_two_numberings() {
        let mut conn = library();
        let first = "aṣṭau prokṣya dig-aṅganā ghana-rasaiḥ patrāṅkurāṇāṁ śriyā\nkurvan mañju latā-bharasya ca sadā rāmāvalī-maṇḍanam\nyaḥ pīne hṛdi bhānujām atula-bhāṁ candrākṛtiṁ cojjvalāṁ\nrundhānaḥ kramate tam atra mudiraṁ kṛṣṇaṁ namas kurmahe";
        let second = "śānta-śriyaḥ parama-bhāgavatāḥ samantād\ndvaiguṇya-puñjam api sad-guṇatāṁ nayanti\ndoṣāvalīm aparitāpatayā mṛdūṇi\njyotīṁṣi viṣṇu-pada-bhāni vibhūṣayanti";
        let third = "govardhana tvam iha gokula-saṅgi-bhūmau\ntuṅgaiḥ śirobhir abhipadya nabho vibhāsi\ntenāvalokya hariṇīṁ parito vadāśu\nkutrādya ballava-maṇiḥ khalu khelatīti";
        let gloss = "eka—one; dvi—two; tri—three; catur—four.";
        let play = format!("Act One\n\n### Text 2\n\n::: verse\n{first}\n:::\n\n{gloss}\n\nLet us offer our respectful obeisances to the dark cloud.\n\nScene 1\n\n### Text 1\n\n::: verse\n{second}\n:::\n\n{gloss}\n\nGreat devotees are peaceful and filled with spiritual opulences.\n\nScene 2\n\n### Text 1\n\n::: verse\n{third}\n:::\n\n{gloss}\n\nO Govardhana, you shine very splendidly in this land of Gokula.");
        for (id, title, text) in [(8, "Lalita-madhava", play), (9, "Nectar", format!("{second}\n\n(Lalita-mādhava 1.7)\n\nThe great devotees are full of peace, and they have all the spiritual opulences."))] {
            conn.execute("INSERT INTO docs(id, collection, dir, title, stem, kind) VALUES (?1, 'Libros', 'Libros', ?2, ?2, 'md')", params![id, title]).unwrap();
            conn.execute("INSERT INTO sections(doc_id, ordinal, heading, text) VALUES (?1, 0, '', ?2)", params![id, text]).unwrap();
        }
        build(&mut conn).unwrap();
        let names = |l: &[VerseHit]| l.iter().map(|v| v.called.clone().or(v.reference.clone()).unwrap()).collect::<Vec<_>>();
        let all = of_work(&conn, "Lalita-mādhava", None).unwrap();
        assert_eq!(names(&all), ["Lalita-mādhava 1.2", "Lalita-mādhava 1.1.1", "Lalita-mādhava 1.2.1"]);
        assert_eq!(all[1].cited, ["Lalita-mādhava 1.7"]);
        let at = |q: &str| typed(&conn, q).unwrap().unwrap().verses.iter().map(|v| v.id).collect::<Vec<_>>();
        assert_eq!((at("lalita madhava 1.2"), at("Lalita-mādhava 1.7"), at("lalita madhava 1.2.1")), (vec![all[0].id], vec![all[1].id], vec![all[2].id]));
        assert_eq!(steps(&conn, all[1].id).unwrap(), (Some(VerseStep { id: all[0].id, reference: "Lalita-mādhava 1.2".into() }), Some(VerseStep { id: all[2].id, reference: "Lalita-mādhava 1.2.1".into() })));
        // (what the user writes for a verse goes with it, also when the index is made again)
        crate::verse_own::set(&conn, Some(all[0].id), &all[0].best, all[0].reference.as_deref(), "Reverencias a la nube oscura.", "").unwrap();
        build(&mut conn).unwrap();
        let v = search(&conn, "kurvan manju lata bharasya", 3).unwrap();
        assert_eq!(v[0].own.as_ref().map(|o| o.text.as_str()), Some("Reverencias a la nube oscura."));
    }

    /// The Bhakti-rasāmṛta-sindhu: one verse of it is in «Versos», and the others are quoted by a book.
    #[test]
    fn a_work_is_all_together() {
        let mut conn = library();
        let said = [
            ("1.1.12", "sarvopādhi-vinirmuktaṁ\ntat-paratvena nirmalam\nhṛṣīkeṇa hṛṣīkeśa-\nsevanaṁ bhaktir ucyate", "Free from all designations, and pure by being given to Him."),
            ("1.1.17", "kleśa-ghnī śubhadā mokṣa-\nlaghutā-kṛt sudurlabhā\nsāndrānanda-viśeṣātmā\nśrī-kṛṣṇākarṣiṇī ca sā", "It destroys all miseries and gives all that is good."),
        ];
        for (i, (n, v, tr)) in said.iter().enumerate() {
            conn.execute("INSERT INTO sections(doc_id, ordinal, heading, text) VALUES (5, ?1, '', ?2)", params![10 + i as i64, format!("{v}\n\n(Bhakti-rasāmṛta-sindhu {n})\n\n{tr}")]).unwrap();
        }
        build(&mut conn).unwrap();
        assert_eq!(works(&conn).unwrap().iter().find(|w| w.work == "BRS").map(|w| w.verses), Some(3));
        let all = of_work(&conn, "BRS", None).unwrap();
        assert_eq!(all.iter().map(|v| (v.reference.as_deref().unwrap(), v.sure, v.work.as_deref())).collect::<Vec<_>>(), [("BRS 1.1.11", 2, Some("BRS")), ("BRS 1.1.12", 0, Some("BRS")), ("BRS 1.1.17", 0, Some("BRS"))]);
        assert_eq!(steps(&conn, all[0].id).unwrap().1.unwrap().reference, "BRS 1.1.12");
        let refs = |q: &str| typed(&conn, q).unwrap().map(|t| t.verses.into_iter().filter_map(|v| v.reference).collect::<Vec<_>>());
        assert_eq!(refs("brs 1.1.17"), Some(vec!["BRS 1.1.17".into()]));
        assert_eq!(refs("cb adi 2").map(|v| v.len()), Some(12));
        assert_eq!(refs("sb 10.14.8"), None);
        // the work is there, that verse is not
        assert_eq!(refs("brs 4.9.1"), Some(vec![]));
        // the Gītā, whole in «Versos», is read there
        assert_eq!(search(&conn, "sarva dharman parityajya", 1).unwrap()[0].work, None);
        assert!(!works(&conn).unwrap().iter().any(|w| w.work == "BG"));
    }

    /// The Caitanya-caritāmṛta quotes the Brahma-saṁhitā, and two other books say so.
    #[test]
    fn a_verse_is_also_in_the_work_it_comes_from() {
        let mut conn = library();
        let v = "cintāmaṇi-prakara-sadmasu kalpa-vṛkṣa-\nlakṣāvṛteṣu surabhīr abhipālayantam\nlakṣmī-sahasra-śata-sambhrama-sevyamānaṁ\ngovindam ādi-puruṣaṁ tam ahaṁ bhajāmi";
        let quoted = format!("{v}\n\n(Brahma-saṁhitā 5.29)\n\nI worship Govinda, the first Lord, who tends the cows.");
        for (doc, ord, heading, text) in [(1, 5, "CC Ādi 5.22", format!("::: verse CC Ādi 5.22\n{v}\n:::\n\n**Translation.** I worship Govinda.\n")), (5, 20, "", quoted.clone()), (6, 20, "", quoted)] {
            conn.execute("INSERT INTO sections(doc_id, ordinal, heading, text) VALUES (?1, ?2, ?3, ?4)", params![doc, ord, heading, text]).unwrap();
        }
        build(&mut conn).unwrap();
        let t = typed(&conn, "brahma samhita 5.29").unwrap().unwrap();
        assert_eq!(t.verses.iter().map(|v| (v.reference.as_deref(), v.called.as_deref())).collect::<Vec<_>>(), [(Some("CC Ādi 5.22"), Some("Brahma-saṁhitā 5.29"))]);
        assert_eq!(t.verses[0].cited, ["Brahma-saṁhitā 5.29"]);
        assert_eq!(of_work(&conn, "Brahma-saṁhitā", None).unwrap().len(), 1);
    }

    #[test]
    fn some_letters_may_be_wrong() {
        let conn = library();
        let refs = |q: &str| search(&conn, q, 5).unwrap().into_iter().map(|v| v.best).collect::<Vec<_>>();
        assert_eq!(refs("idam acamaniyam aim gurave namah"), refs("idam acamaniyam aim guruve namah"));
        assert_eq!(refs("idam acamaniyam aim guruve namah").len(), 1);
        assert!(refs("idam acamaniyam svaha ganapataye").is_empty());
    }

    #[test]
    fn the_works_by_chapters_and_from_verse_to_verse() {
        let conn = library();
        let all = works(&conn).unwrap();
        let cb = all.iter().find(|w| w.work == "CB Ādi").unwrap();
        assert_eq!(cb.verses, 24);
        let first = of_work(&conn, "CB Ādi", None).unwrap();
        assert_eq!((first.len(), first[0].reference.as_deref(), first[0].sure), (24, Some("CB Ādi 1.1"), 1));
        assert_eq!(of_work(&conn, "CB Ādi", Some("2")).unwrap().len(), 12);
        assert!(first[0].translation.as_deref().unwrap().starts_with("The devotees laughed"));
        let (before, after) = steps(&conn, first[1].id).unwrap();
        assert_eq!((before.unwrap().reference, after.unwrap().reference), ("CB Ādi 1.1".into(), "CB Ādi 1.3".into()));
        assert_eq!(steps(&conn, first[0].id).unwrap().0, None);
        // those said to be of a chapter, and not which one, are all together
        let more = (1..40).map(|i| format!("{:04}.{i:04}", 3 + i / 20)).chain(["", "0002", "0004"].map(String::from));
        for pos in more {
            conn.execute("INSERT INTO verse_index_works VALUES ('CB Ādi', ?1, 1, '', 0)", [pos]).unwrap();
        }
        let w = works(&conn).unwrap().into_iter().find(|w| w.work == "CB Ādi").unwrap();
        assert_eq!(w.chapters.iter().map(|c| c.0.as_str()).collect::<Vec<_>>(), ["", "1", "2", "3", "4"]);
        assert_eq!(w.chapters[0].1, 3);
        // its commentary, in the words of the book
        let c = &first[0].comments[0];
        assert!(c.own);
        let said = comment(&conn, c.from.doc_id, (c.from.ordinal, c.at), (c.ordinal_to, c.to)).unwrap();
        assert!(said.starts_with("What is said here") && said.ends_with("this very book."), "{said}");
    }

    /// Two verses of the same book that say nearly the same, or the very same, are two, each one in its place.
    #[test]
    fn nearly_the_same_verse_further_on() {
        let mut conn = library();
        let verse = |first: &str, n: u32| format!("::: verse\n{first} pīyūṣa-sindhoḥ |\nśrī-rādhāyāḥ padāmbhoruha-paricaraṇe yogyatām eva mṛgye ||{n}||\n:::\n\n**I seek the qualification for serving the lotus feet of Śrī Rādhā, for the time number {n}.**\n\n");
        let (one, other) = ("krīḍan-mīna-dvayākṣyāḥ vahala-hari-mahā-prema", "khelan-mugdhākṣi-mīnaḥ bahula-hari-mahā-prema");
        conn.execute("INSERT INTO docs(id, collection, dir, title, stem, kind) VALUES (7, 'Libros', 'Libros', 'Sankalpa Kalpavrksa', 'sk', 'md')", []).unwrap();
        conn.execute("INSERT INTO sections(doc_id, ordinal, heading, text) VALUES (7, 0, '', ?1)", [[verse(one, 1), verse(other, 2), verse(one, 3)].concat()]).unwrap();
        build(&mut conn).unwrap();
        let all = of_work(&conn, "Saṅkalpa-kalpavṛkṣa", None).unwrap();
        assert_eq!(all.iter().map(|v| v.reference.as_deref().unwrap()).collect::<Vec<_>>(), ["Saṅkalpa-kalpavṛkṣa 1.1", "Saṅkalpa-kalpavṛkṣa 1.2", "Saṅkalpa-kalpavṛkṣa 1.3"]);
        assert!(all.iter().zip(1..).all(|(v, n)| v.translation.as_deref().unwrap().ends_with(&format!("number {n}."))));
        assert_eq!(steps(&conn, all[2].id).unwrap().0.unwrap().reference, "Saṅkalpa-kalpavṛkṣa 1.2");
    }

    /// Two editions write a verse otherwise and are worth the same: always the same one of them, the one with all its letters.
    #[test]
    fn two_editions_that_are_worth_the_same() {
        let one = |v: &str, n: u32| format!("::: verse\n{v} ||{n}||\n:::\n\n**What it says, for the number {n}, is said here.**\n\n");
        let (before, after) = ("krīḍan-mīna-dvayākṣyāḥ vahala-hari-mahā-prema pīyūṣa-sindhoḥ |\nśrī-rādhāyāḥ padāmbhoruha-paricaraṇe yogyatām eva mṛgye", "surarṣe vihitā śāstre harim uddiśya yā kriyā |\nsaiva bhaktir iti proktā tayā bhaktiḥ parā bhavet");
        let of = |a: &str, b: &str| {
            let mut conn = library();
            for (id, title, v) in [(7, "Sankalpa Kalpavrksa", a), (8, "Sankalpa Kalpavrksa v.2", b)] {
                conn.execute("INSERT INTO docs(id, collection, dir, title, stem, kind) VALUES (?1, 'Libros', 'Libros', ?2, ?2, 'md')", params![id, title]).unwrap();
                conn.execute("INSERT INTO sections(doc_id, ordinal, heading, text) VALUES (?1, 0, '', ?2)", params![id, [one(before, 1), one(v, 2), one(after, 3)].concat()]).unwrap();
            }
            build(&mut conn).unwrap();
            let l: Vec<String> = conn.prepare("SELECT best FROM verse_index WHERE reference = 'Saṅkalpa-kalpavṛkṣa 1.2'").unwrap().query_map([], |r| r.get(0)).unwrap().map(Result::unwrap).collect();
            l.join(" + ")
        };
        let (slip, good) = ("catuḥṣaṣṭiḥ pṛthak sāṇgātik-abhedāt kramādināḥ", "catuḥṣaṣṭiḥ pṛthak sāṅghātika-bhedāt kramādināḥ");
        let (b, v) = ("kleśās tu pāpaṁ tad-bījam avidyā ceti te tridhā", "kleśāstu pāpaṁ tad vījam avidyā ceti te tridhā");
        let all: HashSet<[String; 4]> = (0..8).map(|_| [of(slip, good), of(good, slip), of(b, v), of(v, b)]).collect();
        assert_eq!(all, HashSet::from([[good, good, b, b].map(String::from)]));
    }

    /// A list of references is no verse; a verse with its own reference at its end is one.
    #[test]
    fn references_alone() {
        assert!(only_references("(Śrī Caitanya-caritāmṛta, Antya-līlā 15.6)"));
        assert!(only_references("Bhāg. 4.3.23\nBhāg. 10.13.58\nBahvṛca-pariśiṣṭa"));
        assert!(!only_references("bhayaṁ dvitīyābhiniveśataḥ syāt\nŚrīmad-Bhāgavatam (11.2.37)"));
        assert!(!only_references("yayātmā suprasīdati 2"));
    }

    #[test]
    fn works_in_their_order() {
        let mut refs = ["CC Antya 6.239", "CC Ādi 17.31", "BRS 1.2.10", "SB 10.14.8", "SB 2.9.33", "Śikṣāṣṭaka 3", "BG 18.66"];
        refs.sort_by_cached_key(|r| origin(r));
        assert_eq!(refs, ["BG 18.66", "SB 2.9.33", "SB 10.14.8", "Śikṣāṣṭaka 3", "BRS 1.2.10", "CC Ādi 17.31", "CC Antya 6.239"]);
    }

    /// What a real library gives: cargo test verses_real -- --ignored --nocapture (BIO_DB=<copy>, it writes the index there)
    #[test]
    #[ignore]
    fn verses_real() {
        let mut conn = crate::db::open(std::path::Path::new(&std::env::var("BIO_DB").unwrap())).unwrap();
        crate::db::init(&conn).unwrap();
        let t = std::time::Instant::now();
        let found = gather(&conn).unwrap();
        println!("read in {:.1} s: {} verses, {} purports", t.elapsed().as_secs_f32(), found.outs.len(), found.purports.len());
        let n = |f: &dyn Fn(&Out) -> bool| found.outs.iter().filter(|o| f(o)).count();
        for sure in [2u8, 1, 0] {
            println!(
                "sure {sure}: {} · reference {} · translation {} · word for word {} · comment {}",
                n(&|o| o.sure == sure),
                n(&|o| o.sure == sure && o.reference.is_some()),
                n(&|o| o.sure == sure && !o.translations.is_empty()),
                n(&|o| o.sure == sure && o.synonyms.is_some()),
                n(&|o| o.sure == sure && !o.comments.is_empty())
            );
        }
        let t = std::time::Instant::now();
        write(&mut conn, found).unwrap();
        println!("written in {:.1} s", t.elapsed().as_secs_f32());
        for w in works(&conn).unwrap().iter().take(60) {
            println!("  {} · {} · {} chapters", w.work, w.verses, w.chapters.len());
        }
        for q in ["ananda lila maya", "idam acamaniyam aim guruve namah", "namo maha vadanyaya", "sarva dharman parityajya"] {
            let t = std::time::Instant::now();
            let hits = search(&conn, q, 5).unwrap();
            println!("\n«{q}»: {} in {} ms", hits.len(), t.elapsed().as_millis());
            for h in hits {
                println!("{:?} sure {} docs {}\n{}\n  = {:?} ({:?})\n  notes {} comments {}", h.reference, h.sure, h.docs, h.best, h.translation, h.translation_from.map(|f| f.title), h.notes.len(), h.comments.len());
            }
        }
    }
}
