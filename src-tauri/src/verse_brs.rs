//! The editions of the Bhakti-rasāmṛta-sindhu that number its verses (Whisper, 25-12-2026: «hacemos lo que falta»). Three ways
//! of writing it: a whole one, «its lines ||3.1.8||» and its translation; the one of Śrīla Bon Mahārāja, each verse followed by
//! «**Translation:** … –14-» and «**Commentary:** … –14-»; and another one with «(14)» before the verse, its translation and
//! «Notes:». What they say of a verse is read by its number; a verse whose number is not sure is left to the reader of the
//! other books (nothing is made up).

use crate::verse_books::{in_english, paragraphs, Block, Spot};
use crate::verse_index::letters;
use crate::verse_read::{in_lines, syllables};
use crate::verse_tidy::is_colophon;
use regex::Regex;
use std::sync::LazyLock;

/// A verse of the work, with its places in the whole text of the book.
pub struct Numbered {
    pub reference: String,
    pub at: usize,
    pub verse_to: usize,
    pub verse: String,
    pub translation: Option<String>,
    pub comment: Option<(usize, usize)>,
}

static WAVE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?m)^\*\*(FIRST|SECOND|THIRD|FOURTH|FIFTH) WAVE:").unwrap());
static LABEL: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?i)^[>\s*]*(translation|commentary|translator[’']s note|text)\b\*{0,2}[ \t]*:?\*{0,2}:?[ \t]*").unwrap());
static TEXTS: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?i)^[>\s*]*text\*{0,2}\s+(\d{1,3})(?:\s?[-–,]\s?(\d{1,3}))?").unwrap());
/// «–14-», «–10-11–» at the end of a paragraph
static LAST: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"\s*[-–]\s?(\d{1,3})(?:\s?[-–,]\s?(\d{1,3}))?\s?[-–]\s*$").unwrap());
static BARS: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"\|\|\s?(\d{1,3})\s?\|\|?\s*$").unwrap());
static MARKS: LazyLock<Regex> = LazyLock::new(|| Regex::new(r":{3}(?: verse[^\n]*)?|</?small>|[>\\]|(?i:transliteration:|text:)|[⁰¹²³⁴⁵⁶⁷⁸⁹]+").unwrap());
static COUNT: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?m)(^|\s)\((\d{1,3})\)[ \t]").unwrap());
static PART: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?m)^## (?:First|Second|Third|Fourth|Fifth) Wave \(([^)\n]+)\)[ \t]*$").unwrap());
static NOTES: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?i)^notes?\s*:\s*").unwrap());

/// «||3.1.8||», «||1.3.25-26||»
static PLACE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"\|\|\s*\*?\s*(\d)\s*\.\s*(\d{1,2})\s*\.\s*(\d{1,3})(?:\s*[-–,]\s*(\d{1,3}))?\s*\*?\s*\|\|\*?").unwrap());

pub fn is_it(title: &str) -> bool {
    let t = letters(title);
    (t.contains("bhaktirasamrtasindhu") || t.contains("bhaktirasamritasindhu")) && !t.contains("bindu")
}

pub fn read(all: &str) -> Vec<Numbered> {
    if PLACE.find_iter(all).take(40).count() == 40 {
        return placed(all);
    }
    let waves: Vec<usize> = WAVE.find_iter(all).map(|m| m.start()).collect();
    if waves.len() >= 2 {
        // (its first volume: the four waves of the first part)
        return waves
            .iter()
            .enumerate()
            .flat_map(|(i, &from)| {
                let to = waves.get(i + 1).copied().unwrap_or(all.len());
                labelled(all, from, to, &format!("1.{}", i + 1))
            })
            .collect();
    }
    let parts: Vec<(usize, String)> = PART.captures_iter(all).map(|m| (m.get(0).unwrap().end(), letters(&m[1]))).collect();
    let mut out = vec![];
    for (i, (from, name)) in parts.iter().enumerate() {
        let of = [("bhava", "1.3"), ("vibhava", "2.1"), ("anubhava", "2.2"), ("sattvika", "2.3"), ("vyabhicari", "2.4"), ("sthayi", "2.5")];
        if let Some((_, chapter)) = of.iter().find(|(n, _)| name.starts_with(n)) {
            // (a chapter goes on under the same title: «Fourth Wave (Vyabhicari bhava)» is there only once)
            let to = parts.get(i + 1).map_or(all.len(), |p| p.0);
            out.extend(counted(all, *from, to, chapter));
        }
    }
    out
}

/// «*its lines* | *its lines* ||3.1.8||», what introduces it in a paragraph of its own («*tatra caturbhujaḥ* —») and its translation,
/// that may be one for several verses in a row.
fn placed(all: &str) -> Vec<Numbered> {
    let mut out: Vec<Numbered> = vec![];
    // the verses that have no translation yet, what is said after them, and the beginning of a verse that goes on in the next page
    let mut first = 0;
    let mut said_after: Vec<(usize, usize)> = vec![];
    let mut begun: Option<(usize, usize)> = None;
    let close = |out: &mut Vec<Numbered>, first: &mut usize, after: &mut Vec<(usize, usize)>| {
        if after.is_empty() {
            return;
        }
        let several = out.len() - *first > 1;
        let mut end = 1;
        while end < after.len() {
            let so_far = &all[after[0].0..after[end - 1].1];
            let cut = !so_far.trim_end().trim_end_matches('*').ends_with(['.', '!', '?', '”', '"', ')', ']']);
            if !(cut || so_far.matches('“').count() > so_far.matches('”').count() || several && so_far.len() < 2500) {
                break;
            }
            end += 1;
        }
        let text = after[..end].iter().map(|p| &all[p.0..p.1]).collect::<Vec<_>>().join(" ");
        let translation = said(&text);
        let comment = (end < after.len()).then(|| (after[end].0, after[after.len() - 1].1)).filter(|c| c.1 > c.0 + 40);
        for v in &mut out[*first..] {
            (v.translation, v.comment) = (translation.clone(), comment);
        }
        *first = out.len();
        after.clear();
    };
    for (a, b) in paragraphs(all, 0) {
        let p = &all[a..b];
        // («<small>**Western Ocean**</small>», at the foot of a page)
        if p.starts_with("<small>") && p.ends_with("</small>") {
            continue;
        }
        let mut from = a;
        for m in PLACE.captures_iter(p) {
            close(&mut out, &mut first, &mut said_after);
            let mark = m.get(0).unwrap();
            let own = &all[from..a + mark.start()];
            let start = begun.map_or(from, |x| x.0);
            let whole = begun.take().map_or(own.to_string(), |x| format!("{} | {own}", all[x.0..x.1].trim_end_matches(['|', '*', ' '])));
            from = a + mark.end();
            let n = |i: usize| m.get(i).map(|x| x.as_str());
            let to = n(4).map_or(String::new(), |t| format!("-{t}"));
            let verse = verse_whole(&whole);
            if syllables(&verse) >= 8 {
                out.push(Numbered { reference: format!("BRS {}.{}.{}{to}", &m[1], &m[2], &m[3]), at: start, verse_to: from, verse, translation: None, comment: None });
            }
        }
        let rest = &all[from..b];
        if from > a {
            // (after its number, the beginning of the next one)
            begun = (syllables(rest) >= 8 && !in_english(rest) && !rest.contains("||")).then_some((from, b));
        } else if p.starts_with('#') {
            close(&mut out, &mut first, &mut said_after);
            first = out.len();
        } else if in_english(p) || p.starts_with(['“', '"']) || p.starts_with("**") {
            if first < out.len() {
                said_after.push((a, b));
            }
        } else {
            // («iti śrī-bhakti-rasāmṛta-sindhau … laharī prathamā ||» is the end of a chapter)
            begun = (p.contains('|') && !p.contains("||") && syllables(p) >= 12 && !is_colophon(p)).then_some((a, b));
        }
    }
    close(&mut out, &mut first, &mut said_after);
    out
}

/// The words of a verse that has nothing before it; or, if so it does not have the syllables of one, after what introduces it.
fn verse_whole(s: &str) -> String {
    let bare = s.replace(['*', '_'], "");
    let bare = MARKS.replace_all(&bare, " ");
    let halves: Vec<String> = bare.split('|').map(|h| h.split_whitespace().collect::<Vec<_>>().join(" ")).filter(|h| h.chars().any(char::is_alphabetic)).collect();
    let cut = verse_of(s);
    in_lines(&halves.join(" ")).unwrap_or_else(|| if in_lines(&cut).is_some() { cut } else { halves.join("\n") })
}

/// The words of a verse: without the marks of the text, its number and what introduces it («atha gītaṁ, yathā laiṅge: …»).
fn verse_of(s: &str) -> String {
    let s = s.replace(['*', '_'], "");
    let s = MARKS.replace_all(&s, " ");
    let s: String = s.chars().filter(|c| !c.is_ascii_digit()).collect();
    // («Here "Scriptures" mean those books, which establish Bhakti. yathā skānde …»)
    let from = s.rfind(". ").map(|i| i + 2).filter(|&i| (in_english(&s[..i]) || is_plain(&s[..i])) && syllables(&s[i..]) >= 14).unwrap_or(0);
    let s = &s[from..];
    let halves: Vec<String> = s.split('|').map(|h| h.split_whitespace().collect::<Vec<_>>().join(" ")).filter(|h| h.chars().any(char::is_alphabetic)).collect();
    let Some(first) = halves.first() else { return String::new() };
    let rest = &halves[1..];
    let first = &first[introduction(first, &rest.join(" "))..];
    let one = std::iter::once(first).chain(rest.iter().map(String::as_str)).collect::<Vec<_>>();
    let off = |c: char| c.is_whitespace() || "–—-:;,.".contains(c);
    // (a word cut at the end of its line keeps its hyphen: «vairāgya- / bhāg»)
    let tidy = |l: &str| {
        let t = l.trim_matches(off);
        if l.trim_end().strip_suffix('-').is_some_and(|b| b.ends_with(char::is_alphabetic)) { format!("{t}-") } else { t.to_string() }
    };
    // in its four lines, if its syllables are the ones; or in its two halves
    in_lines(&one.join(" ")).unwrap_or_else(|| one.join("\n")).lines().map(tidy).filter(|l| !l.is_empty()).collect::<Vec<_>>().join("\n").trim_end_matches('-').to_string()
}

/// Some words with no sign over any letter: in this edition, English.
fn is_plain(s: &str) -> bool {
    s.split_whitespace().count() >= 4 && s.chars().all(|c| !c.is_alphabetic() || c.is_ascii())
}

/// «itself differentiates Chaya Ratyabhasa from Prativimba Ratyabhasa.»: the end of a commentary.
fn is_a_sentence(s: &str) -> bool {
    is_plain(s) && s.split_whitespace().any(|w| matches!(w.to_lowercase().as_str(), "the" | "of" | "from" | "which" | "those" | "and" | "is" | "are" | "that" | "with" | "by"))
}

/// The end of the name of the book that a verse is from, as it is said: «yathā hari-bhakti-vilāse», «śrī-prathame ca».
const BOOKS: &[&str] = &[
    "purane", "skande", "padme", "karnamrte", "vilase", "pancaratre", "yamale", "samhitayam", "gitayam", "gitasu", "bhagavate", "prathame", "dvitiye", "trtiye", "caturthe",
    "pancame", "sasthe", "saptame", "astame", "navame", "dasame", "ekadase", "dvadase", "bharate", "tantre", "lainge", "laingge", "brahmande", "agame", "sudhodaye", "stotre",
    "srutau", "garude", "visnudharme", "dharmottare", "varahe", "kaurme", "vamane", "naradiye", "mahatmye", "rahasye", "ramayane", "vaivarte", "agneye", "candrikayam",
];

/// Where the verse begins, after what introduces it.
fn introduction(s: &str, rest: &str) -> usize {
    let after = syllables(rest);
    let enough = |t: &str| syllables(t) + after >= 14;
    // «tad-guṇākhyāne āsaktiḥ, yathā kṛṣṇa-karṇāmṛte …»: after the name of the book
    let mut at = 0;
    let (mut book, mut told) = (None, false);
    for w in s.split(' ').take(10) {
        let l = letters(w);
        at += w.len() + 1;
        if BOOKS.iter().any(|b| l.ends_with(b)) && (told || l.starts_with("yatha")) && at < s.len() && enough(&s[at..]) {
            book = Some(at);
        }
        told = told || matches!(l.as_str(), "yatha" | "atha" | "tatha" | "tatra" | "ca" | "tatraiva");
    }
    if let Some(i) = book {
        // («… yathā skānde ca», «… tatraiva»)
        let next = s[i..].split(' ').next().unwrap_or("");
        return if matches!(letters(next).as_str(), "ca" | "tatraiva") && i + next.len() < s.len() { i + next.len() + 1 } else { i };
    }
    // «tatra ādyaṁ yathā tantre – …», «yathā pādme: …»
    let cut = [" – ", " — ", " - ", "– ", "—", ": ", " -"].iter().filter_map(|m| s.rfind(m).map(|i| i + m.len())).filter(|&i| s[..i].split_whitespace().count() <= 12 && enough(&s[i..])).max();
    if let Some(i) = cut {
        return i;
    }
    let whole = matches!(syllables(s) + after, 32 | 44 | 48 | 56 | 60 | 64 | 68 | 76 | 84);
    // «atha śaraṇāpattiḥ, yathā hari-bhakti-vilāse …»: after the book it is of, where a whole verse is left
    let words: Vec<(usize, &str)> = s.split(' ').scan(0, |at, w| {
        let here = *at;
        *at += w.len() + 1;
        Some((here, w))
    }).collect();
    let opens = letters(words[0].1);
    let opens = ["atha", "yatha", "tatha", "tatra", "sri"].iter().any(|o| opens.starts_with(o)) || words.get(1).is_some_and(|w| letters(w.1) == "ca");
    let mut best: Option<(usize, usize)> = None;
    for k in 1..words.len().min(10) {
        let (at, last) = (words[k].0, letters(words[k - 1].1));
        let book = last.ends_with('e') || last.ends_with("yam") || matches!(last.as_str(), "ca" | "va" | "yatha" | "tatraiva" | "eva");
        let said = words[..k].iter().any(|w| matches!(letters(w.1).as_str(), "yatha" | "ca" | "yathaikadase")) || k == 1 && last == "yathaikadase";
        let left = syllables(&s[at..]) + after;
        // (a letter badly read makes one syllable more or less)
        let off = [16usize, 32, 44, 48, 56, 60, 68, 76, 84].iter().map(|n| n.abs_diff(left)).min().unwrap_or(9);
        if opens && (book && said && off <= 1 || last.ends_with(['h', 'm', 'e']) && off == 0 && letters(words[0].1) == "atha" && (2..=3).contains(&k)) && best.is_none_or(|b| off < b.1 || off == b.1 && book) {
            best = Some((at, off));
        }
    }
    // (with its introduction it may have the syllables of a longer verse: 16 + 32 = 48. Then only a sure one is cut)
    best.filter(|b| !whole || b.1 == 0 && words.iter().any(|w| w.0 < b.0 && matches!(letters(w.1).as_str(), "yatha" | "atha" | "yathaikadase"))).map_or(0, |b| b.0)
}

/// A translation in one line, without its number at the end nor those of the footnotes.
fn said(s: &str) -> Option<String> {
    let s = s.replace(['*', '_'], "");
    let s = MARKS.replace_all(&s, " ");
    let s = s.split_whitespace().collect::<Vec<_>>().join(" ");
    let s = LAST.replace(&s, "");
    let mut out = String::with_capacity(s.len());
    for c in s.trim().trim_end_matches([' ', '–', '-']).chars() {
        // («Bhagavatam60 …»)
        if c.is_ascii_digit() && out.ends_with(|p: char| p.is_alphabetic() || p == '”' || p == '\u{1}') {
            if !out.ends_with('\u{1}') {
                out.push('\u{1}');
            }
            continue;
        }
        out.push(c);
    }
    let out = out.replace('\u{1}', "");
    (out.split(' ').count() >= 3).then_some(out)
}

struct Unit {
    /// its paragraphs: of the verse, of the translation; and where the commentary begins and ends
    at: usize,
    verse_to: usize,
    verse: String,
    translation: Option<String>,
    comment: Option<(usize, usize)>,
    /// the numbers it may have, the surest first
    nums: Vec<(u32, u32)>,
}

/// Each verse, its «Translation» and its «Commentary».
fn labelled(all: &str, from: usize, to: usize, chapter: &str) -> Vec<Numbered> {
    let ps = paragraphs(&all[from..to], from);
    let text = |i: usize| &all[ps[i].0..ps[i].1];
    let label = |i: usize| LABEL.captures(text(i)).map(|m| m[1].to_lowercase());
    let two = |m: &regex::Captures| {
        let a: u32 = m[1].parse().unwrap_or(0);
        let b = m.get(2).and_then(|b| b.as_str().parse().ok()).unwrap_or(a);
        // («252-53»)
        (a, if b < a && b > 0 { a - a % if b < 10 { 10 } else { 100 } + b } else { b })
    };
    let translations: Vec<usize> = (0..ps.len()).filter(|&i| label(i).as_deref() == Some("translation")).collect();
    // where each verse begins: the paragraphs in Sanskrit before its translation
    let mut verses: Vec<(usize, Option<(u32, u32)>)> = vec![];
    for (n, &k) in translations.iter().enumerate() {
        let least = if n == 0 { 0 } else { translations[n - 1] + 1 };
        let (mut a, mut named) = (k, None);
        while a > least && k - a < 14 {
            if let Some(m) = TEXTS.captures(text(a - 1)) {
                named = Some(two(&m));
                a -= usize::from(text(a - 1).len() > 24);
                break;
            }
            let p = text(a - 1);
            // («**SECOND WAVE: SADHANA**-**BHAKTI**»)
            let title = p.starts_with('#') || p.chars().filter(|c| c.is_uppercase()).count() >= 4 && !p.chars().any(char::is_lowercase);
            if label(a - 1).is_some() || in_english(p) || is_a_sentence(p) || LAST.is_match(p) || title {
                break;
            }
            a -= 1;
        }
        verses.push((a, named));
    }
    let mut units: Vec<Unit> = vec![];
    for (n, (&k, &(a, named))) in translations.iter().zip(&verses).enumerate() {
        if a == k {
            continue;
        }
        let next = verses.get(n + 1).map_or(ps.len(), |v| v.0);
        let mut nums: Vec<(u32, u32)> = named.into_iter().collect();
        let whole = &all[ps[a].0..ps[k - 1].1];
        nums.extend(BARS.captures(whole.trim_end_matches(['*', ' ', '>'])).map(|m| two(&m)));
        // its translation: the paragraph, with the next one if it is cut («(50) OFFERING OF ONE’S DEAR OBJECTS:»)
        let mut end = k + 1;
        while end < next && label(end).is_none() && !LAST.is_match(text(end - 1)) {
            let p = text(end - 1).trim_end();
            if p.len() > 90 && p.ends_with(['.', '!', '?', '”', '"', '’', ')']) {
                break;
            }
            end += 1;
        }
        nums.extend(LAST.captures(text(end - 1)).map(|m| two(&m)));
        nums.extend((end..next).filter_map(|i| LAST.captures(text(i))).map(|m| two(&m)));
        let body = ps[k].0 + LABEL.find(text(k)).map_or(0, |m| m.end());
        let comment = (end < next).then(|| {
            let first = ps[end].0 + if label(end).as_deref() == Some("commentary") { LABEL.find(text(end)).map_or(0, |m| m.end()) } else { 0 };
            (first, ps[next - 1].1)
        });
        units.push(Unit {
            at: ps[a].0,
            verse_to: ps[k - 1].1,
            verse: verse_of(BARS.replace(whole, "").as_ref()),
            translation: said(&all[body..ps[end - 1].1]),
            comment: comment.filter(|c| c.1 > c.0 + 40),
            nums,
        });
    }
    in_order(units, chapter)
}

/// The number of each verse: of the ones that the book gives it, the one that comes after the verse before. With none (or badly
/// read), only if as many verses as numbers are missing up to the next one that has it.
fn in_order(units: Vec<Unit>, chapter: &str) -> Vec<Numbered> {
    let mut given: Vec<Option<(u32, u32)>> = vec![];
    let mut last = 0;
    for u in &units {
        let n = u.nums.iter().copied().find(|n| n.0 > last && n.0 <= last + 12 && n.1 < n.0 + 9);
        if let Some(n) = n {
            last = n.1;
        }
        given.push(n);
    }
    let mut i = 0;
    while i < given.len() {
        if given[i].is_some() {
            i += 1;
            continue;
        }
        let end = (i..given.len()).find(|&k| given[k].is_some()).unwrap_or(given.len());
        let before = if i == 0 { 0 } else { given[i - 1].map_or(0, |n| n.1) };
        if end < given.len() && given[end].is_some_and(|n| n.0 as usize == before as usize + (end - i) + 1) {
            for (k, g) in given[i..end].iter_mut().enumerate() {
                *g = Some((before + 1 + k as u32, before + 1 + k as u32));
            }
        }
        i = end;
    }
    units
        .into_iter()
        .zip(given)
        .filter_map(|(u, n)| {
            let (a, b) = n?;
            let reference = if a == b { format!("BRS {chapter}.{a}") } else { format!("BRS {chapter}.{a}-{b}") };
            Some(Numbered { reference, at: u.at, verse_to: u.verse_to, verse: u.verse, translation: u.translation, comment: u.comment })
        })
        .collect()
}

/// «(5) its lines», its translation and «Notes: …». Several verses in a row have one translation for all of them.
fn counted(all: &str, from: usize, to: usize, chapter: &str) -> Vec<Numbered> {
    let mut starts: Vec<(usize, usize, u32)> = vec![];
    let mut last = 0;
    for m in COUNT.captures_iter(&all[from..to]) {
        let (n, whole) = (m[2].parse::<u32>().unwrap_or(0), m.get(0).unwrap());
        let line = all[from + whole.end()..to].lines().next().unwrap_or("");
        let first = m[1].is_empty() || m[1].starts_with('\n');
        // (inside a paragraph, only the one that comes next, and if a verse follows: «(2) digdha (smeared)» is not one)
        let verse = !in_english(line) && syllables(line) >= 6;
        if n > last && verse && (first && n <= last + 200 || n == last + 1 && syllables(line) >= 14 && !line.contains('(')) {
            starts.push((from + whole.start() + m[1].len(), from + whole.end(), n));
            last = n;
        }
    }
    let mut out: Vec<Numbered> = vec![];
    let mut waiting = 0;
    for (i, &(at, body, n)) in starts.iter().enumerate() {
        let stop = starts.get(i + 1).map_or(to, |s| s.0);
        let ps = paragraphs(&all[body..stop], body);
        // (the lines of the verse, up to the first one in English)
        let Some(k) = (0..ps.len()).find(|&k| in_english(&all[ps[k].0..ps[k].1])).or(Some(ps.len())).filter(|&k| k > 0) else { continue };
        let lines: Vec<String> = ps[..k.min(6)]
            .iter()
            .flat_map(|p| all[p.0..p.1].lines())
            .filter(|l| !l.trim_end().ends_with([':', '-']) || out_of_title(l))
            .map(|l| l.trim().trim_end_matches([':', ';', ',']).to_string())
            .filter(|l| !l.is_empty())
            .collect();
        let verse_to = ps[k - 1].1;
        let mut translation = None;
        let mut comment = None;
        if let Some(p) = ps.get(k) {
            let mut end = k + 1;
            while end < ps.len() && !NOTES.is_match(&all[ps[end].0..ps[end].1]) && !all[ps[end - 1].0..ps[end - 1].1].trim_end().ends_with(['.', '!', '?', '”', '"', ')']) {
                end += 1;
            }
            translation = said(&all[p.0..ps[end - 1].1]);
            // (up to the title of the next verse: «Atha Sveda:-»)
            let mut z = ps.len();
            while z > end && !in_english(&all[ps[z - 1].0..ps[z - 1].1]) {
                z -= 1;
            }
            if z > end {
                let a = ps[end].0 + NOTES.find(&all[ps[end].0..ps[end].1]).map_or(0, |m| m.end());
                comment = Some((a, ps[z - 1].1)).filter(|c| c.1 > c.0 + 40);
            }
        }
        out.push(Numbered { reference: format!("BRS {chapter}.{n}"), at, verse_to, verse: lines.join("\n"), translation, comment });
        let l = out.len();
        if out[l - 1].translation.is_some() {
            let (tr, c) = (out[l - 1].translation.clone(), out[l - 1].comment);
            for o in &mut out[l - 1 - waiting..l - 1] {
                (o.translation, o.comment) = (tr.clone(), c);
            }
            waiting = 0;
        } else {
            waiting += 1;
        }
    }
    out
}

/// («vibhavair anubhavaish ca sattvikair vyabhicaribhih:» is a line of the verse, «Yatha va-» is not)
fn out_of_title(l: &str) -> bool {
    syllables(l) >= 14
}

/// As the other books that name their verses give them.
pub fn blocks(all: &str, spot: &dyn Fn(usize) -> Spot, end: &dyn Fn(usize) -> Spot) -> Vec<Block> {
    read(all)
        .into_iter()
        .map(|n| Block {
            reference: n.reference,
            at: spot(n.at),
            verse_to: end(n.verse_to),
            verse: Some(n.verse).filter(|v| !v.is_empty()),
            synonyms: None,
            translation: n.translation,
            comment: n.comment.map(|(a, b)| (spot(a), end(b))),
        })
        .filter(|b| b.verse.is_some())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    const BON: &str = "In the FIRST WAVE of the EASTERN DIVISION.\n\n\
**FIRST WAVE: A GENERIC CHARACTER OF BHAKTI**\n\n*hṛdi yasya preraṇayā pravartito 'ham varāka-rūpo 'pi | tasya hareḥ pada-kamalaṁ vande caitanya-devasya*\n\n**Translation:** I worship the lotus feet of Hari, as Caitanyadeva. –1-\n\n**Commentary:** The author bows down to his Lord, in whose hands he is only a tool, as he says himself. –1-\n\n\
**SECOND WAVE: SADHANA**-**BHAKTI**\n\n*pañcarātre ca* –\n\n*surarṣe vihitā śāstre hari muddiśya yā kriyā saiva bhaktir iti proktā tayā bhaktiḥ parā bhavet*\n\n**Translation:** Also in Pancaratra: Oh sage amongst gods! Whatever is done for Hari is called Bhakti. –1-\n\n\
tatra adhikārī –\n\nyaḥ kenāpy atibhāgyena jāta śraddho ‘sya sevane | nātisakto na vairāgya bhāga syām adhikāry asau ||2||\n\n**Translation:** Eligibility: one who has faith in Bhakti in the Lord and is neither too attached nor too detached.\n\n**Commentary:** Sri Jiva explains supreme fortune as a trait of character.\n\n\
*atha nija*-*priyopaharaṇaṁ, yathā ekādaśe*117 yad yad iṣṭatamaṁ loke yac cāti-priyam ātmanaḥ | tat tan nivedayen mahyaṁ tad ānantyāya kalpate\n\n**Translation:** (50) OFFERING OF ONE’S DEAR OBJECTS:\n\nLord Sri Krsna tells Sri Uddhava in the Bhagavatam60 that such gifts bear permanent fruits.\n\n\
*atha śaraṇāpattiḥ, yathā hari*-*bhakti*-*vilāse tavāsmīti vadan vācā tathaiva manasā vidan tat sthānam āśrītastanvā modate śaraṇāgataḥ*\n\n**Translation:** It is stated that one who says «I am Thine» and thinks so has true self-surrender. – 4-";

    #[test]
    fn each_verse_with_its_number() {
        let l = read(BON);
        assert_eq!(l.iter().map(|n| n.reference.as_str()).collect::<Vec<_>>(), ["BRS 1.1.1", "BRS 1.2.1", "BRS 1.2.2", "BRS 1.2.3", "BRS 1.2.4"]);
        assert_eq!(l[1].verse, "surarṣe vihitā śāstre\nhari muddiśya yā kriyā\nsaiva bhaktir iti proktā\ntayā bhaktiḥ parā bhavet");
        assert_eq!(l[1].translation.as_deref(), Some("Also in Pancaratra: Oh sage amongst gods! Whatever is done for Hari is called Bhakti."));
        // what introduces it is not of the verse, nor the footnotes
        assert!(l[2].verse.starts_with("yaḥ kenāpy atibhāgyena"), "{}", l[2].verse);
        assert!(l[3].verse.starts_with("yad yad iṣṭatamaṁ loke"), "{}", l[3].verse);
        assert_eq!(l[3].translation.as_deref(), Some("(50) OFFERING OF ONE’S DEAR OBJECTS: Lord Sri Krsna tells Sri Uddhava in the Bhagavatam that such gifts bear permanent fruits."));
        assert!(l[4].verse.starts_with("tavāsmīti vadan vācā"), "{}", l[4].verse);
        let c = l[0].comment.unwrap();
        assert!(BON[c.0..c.1].starts_with("The author bows down") && l[1].comment.is_none());
    }

    #[test]
    fn what_introduces_a_verse_is_not_of_it() {
        for (said, begins) in [
            ("tad-guṇākhyāne āsāktiḥ yathā kṛṣṇa-karṇāmṛte mādhuryād api madhuraṁ manmathatā tasya kim api kaiśoram", "mādhuryād api"),
            ("Here \"Scriptures\" mean those books, which establish Bhakti. yathā skānde vaiṣṇavāni tu śāstrāṇī ye śrīṇvanti paṭhanti ca", "vaiṣṇavāni tu"),
            ("atha śravaṇam śravaṇaṁ nāma-carita-guṇādīnāṁ śrutir-bhavet", "śravaṇaṁ nāma-carita"),
            ("atha japaḥ mantrasya sulaghūccāro japa ity abhidhīyate", "mantrasya"),
            ("śubhadatvam -śubhāni prīṇanaṁ sarva jagatām-anuraktatā | sadguṇāḥ sukham ity-ādīny ākhyātāni manīṣibhiḥ", "śubhāni prīṇanaṁ"),
            ("atha śri-kṛṣṇa-tad-bhakta-prasādajaḥ sādhanena vinā yastu sahasaivābhijāyate sa bhāvaḥ kṛṣṇa-tad-bhakta-prasādaja itīyate", "sādhanena vinā"),
            // and these ones begin so
            ("yathā vidhi-niṣedhau tu muktaṁ naivopasarpataḥ | tathā na spṛśato rāmopāsakaṁ viddhi-pūrvakam", "yathā vidhi-niṣedhau tu"),
            ("athāsaktis tato bhāvas tataḥ premābhyudañcati | sādhakānām ayaṁ premnaḥ prādurbhāve bhavet kramaḥ", "athāsaktis tato"),
        ] {
            let v = verse_of(said);
            assert!(v.starts_with(begins), "{said}\n→ {v}");
        }
    }

    #[test]
    fn the_edition_that_has_it_whole() {
        let more: String = (9..60).map(|n| format!("*śāntāḥ syuḥ kṛṣṇa-tat-preṣṭha-kāruṇyena ratiṁ gatāḥ* | *ātmārāmās tadīyādhva-baddha-śraddhāś ca tāpasāḥ* ||3.1.{n}||\n\n“The devotees are of two types.”\n\n")).collect();
        let text = format!(
            "## First Wave: Śānta-rasa\n\n*tatra śānta-bhakti-rasaḥ*—\n\n*vakṣyamāṇair vibhāvādyaiḥ śamināṁ svādyatāṁ gataḥ* | *sthāyī śānti-ratir dhīraiḥ śānta-bhakti-rasaḥ smṛtaḥ* ||3.1.4||\n\n<small>**Western Ocean**</small>\n\n“If the *sthāyī-bhāva* mixes with the others,\n\n<small>**Western Ocean**</small>\n\nthe wise call this *śānta-bhakti-rasa.*”\n\n**Alternate translation:**\n\n“The mellow that is relished by those who have peace is called so by the wise.”\n\n*tatra ālambanāḥ* —\n\n*caturbhujaś ca śāntāś ca asminn ālambanā matāḥ* ||3.1.5||\n\n*saccidānanda-sāndrāṅga ātmārāma-śiromaṇiḥ* | *paramātmā paraṁ brahma śamo dāntaḥ śucir vaśī* ||3.1.6|| *sadā svarūpa-samprāpto hatāri-gati-dāyakaḥ |*\n\n<small>**Western Ocean**</small>\n\n*vibhur ity ādi guṇavān asminn ālambano hariḥ* ||3.1.7-8||\n\n*iti śrī-śrī-bhakti-rasāmṛta-sindhau paścima-vibhāge śānta-bhakti-rasa-laharī prathamā* |\n\nThe four-armed form:\n\n“The object is the Lord with an eternal form.”\n\nAnd: “He is greater than the universe.”\n\n{more}"
        );
        let l = read(&text);
        assert_eq!(l[..5].iter().map(|n| n.reference.as_str()).collect::<Vec<_>>(), ["BRS 3.1.4", "BRS 3.1.5", "BRS 3.1.6", "BRS 3.1.7-8", "BRS 3.1.9"]);
        assert_eq!(l.len(), 55);
        assert_eq!(l[0].verse, "vakṣyamāṇair vibhāvādyaiḥ\nśamināṁ svādyatāṁ gataḥ\nsthāyī śānti-ratir dhīraiḥ\nśānta-bhakti-rasaḥ smṛtaḥ");
        assert_eq!(l[0].translation.as_deref(), Some("“If the sthāyī-bhāva mixes with the others, the wise call this śānta-bhakti-rasa.”"));
        assert!(text[l[0].comment.unwrap().0..].starts_with("**Alternate translation:**"));
        // a verse that goes on in the next page, and one translation for three of them
        assert_eq!(l[3].verse, "sadā svarūpa-samprāpto\nhatāri-gati-dāyakaḥ\nvibhur ity ādi guṇavān\nasminn ālambano hariḥ");
        assert!(text[l[3].at..].trim_start().starts_with("*sadā svarūpa"));
        for v in &l[1..4] {
            assert_eq!(v.translation.as_deref(), Some("“The object is the Lord with an eternal form.” And: “He is greater than the universe.”"));
        }
    }

    /// Two verses without a number where three are missing: it is not known which ones they are.
    #[test]
    fn a_number_that_is_not_sure_is_not_said() {
        let v = |n: &str| format!("*yaḥ kenāpy atibhāgyena jāta-śraddho ’sya sevane*\n\n**Translation:** One who has faith in the service of the Lord. {n}\n\n");
        let text = format!("**FIRST WAVE: ONE**\n\n{}{}{}{}**SECOND WAVE: TWO**\n\n{}{}{}", v("–1-"), v(""), v(""), v("–5-"), v("–1-"), v(""), v("–3-"));
        let l = read(&text);
        assert_eq!(l.iter().map(|n| n.reference.as_str()).collect::<Vec<_>>(), ["BRS 1.1.1", "BRS 1.1.5", "BRS 1.2.1", "BRS 1.2.2", "BRS 1.2.3"]);
    }

    #[test]
    fn a_book_with_the_number_before_the_verse() {
        let text = "## First Wave (Vibhava)\n\nMangalacarana:\n\n(2) rasamrtabdher-bhage'smin dvitiye dakshinabhidhe\n\nsamanya-bhagavad-bhakti-rasas-tavad-udiryyate\n\n(3) asya pancha laharyyah syur-vibhavakhya'grima mata\n\nIn the Southern division the general symptoms of the rasa are being explained: (1) vibhava, (2) anubhava.\n\nNotes: Affection for Krsna is of five types, and each one of them has been said before.\n\nAtha Sveda:-\n\n## Second Wave (Anubhava)\n\n(1) anubhavastu cittastha bhavanam-avabodhakah (2) te bahir-vikriya prayah proktah udbhasvarakhyaya\n\nThe symptoms that make known the emotions of the heart are (3) called anubhava.";
        let l = read(text);
        assert_eq!(l.iter().map(|n| n.reference.as_str()).collect::<Vec<_>>(), ["BRS 2.1.2", "BRS 2.1.3", "BRS 2.2.1", "BRS 2.2.2"]);
        assert_eq!(l[0].verse, "rasamrtabdher-bhage'smin dvitiye dakshinabhidhe\nsamanya-bhagavad-bhakti-rasas-tavad-udiryyate");
        // one translation for the two
        assert!(l[0].translation == l[1].translation && l[0].translation.as_deref().unwrap().starts_with("In the Southern division"));
        let c = l[1].comment.unwrap();
        assert_eq!(&text[c.0..c.1], "Affection for Krsna is of five types, and each one of them has been said before.");
        assert_eq!(l[2].verse, "anubhavastu cittastha bhavanam-avabodhakah");
    }
}
