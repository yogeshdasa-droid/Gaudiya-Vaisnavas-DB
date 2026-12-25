//! The books that say which verse each one is: the Bhāgavatam and the Gītā with their purports («### SB 3.3.1»), the
//! Caitanya-bhāgavata («CB Ādi khaṇḍa 1.1 · TEXT 1 · …») and the Caitanya-caritāmṛta, that has no numbers but gives the
//! word for word of each verse (it is known by the verse itself). The Bhakti-rasāmṛta-sindhu has its own reader
//! (verse_brs.rs). What they say goes on from a part of the text to the
//! next one, so they are read as a whole.

use crate::{verse_brs, verse_works};
use crate::verse_index::letters;
use regex::Regex;
use std::collections::HashMap;
use std::sync::LazyLock;

/// A place in a text: its part, and how far into it (bytes, NFC).
pub type Spot = (i64, usize);

#[derive(Debug, Clone, PartialEq)]
pub struct Block {
    /// «SB 3.3.1», «CB Ādi 1.1»
    pub reference: String,
    pub at: Spot,
    pub verse_to: Spot,
    /// None: only its purport is here (the verse is one of the books of verses)
    pub verse: Option<String>,
    pub synonyms: Option<String>,
    pub translation: Option<String>,
    pub comment: Option<(Spot, Spot)>,
}

static LABEL: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?m)^(?:#{1,4} )?(SB|BG|CB)[ \t]+([^\n\d]{0,20}?)(\d{1,3}(?:\.\d{1,3}){1,2}(?:[ \t]*[-–, ][ \t]*\d{1,3})?)[ \t]*$").unwrap());
static HEADING: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?m)^#{1,2} ").unwrap());
static TEXT: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^TEXTS?\b[^\n]*").unwrap());
static ENGLISH: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?i)\b(?:the|of|and|is|was|were|with|his|that|when|from|as|by|they|had|who|this|then|my|your|you|in|to|for|are)\b").unwrap());
static PURPORT: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?m)^\*?\*?(?:Purport|PURPORT|COMMENTARY|Commentary)\b\*?\*?[.:]?\*?\*?\s*").unwrap());

/// the paragraphs of a text: [from, to)
pub fn paragraphs(s: &str, from: usize) -> Vec<(usize, usize)> {
    let mut out = vec![];
    let mut at = 0;
    for p in s.split("\n\n") {
        let lead = p.len() - p.trim_start().len();
        let body = p.trim();
        if !body.is_empty() {
            out.push((from + at + lead, from + at + lead + body.len()));
        }
        at += p.len() + 2;
    }
    out
}

/// `n` numbers of a verse as they are written in «Versos»: «04.030 31» → «4.30-31».
fn numbers(n: &str) -> String {
    let mut out = String::new();
    let mut gap = false;
    for part in n.split_inclusive(|c: char| !c.is_ascii_digit()) {
        let digits = part.trim_end_matches(|c: char| !c.is_ascii_digit());
        if digits.is_empty() {
            gap = true;
            continue;
        }
        if gap && !out.ends_with(['.', '-']) {
            out.push('-');
        }
        gap = false;
        out.push_str(digits.trim_start_matches('0'));
        match part.chars().last() {
            Some('.') => out.push('.'),
            Some(c) if !c.is_ascii_digit() => gap = true,
            _ => {}
        }
    }
    out
}

fn lila(s: &str) -> &'static str {
    let l = letters(s);
    if l.starts_with("adi") { "Ādi " } else if l.starts_with("madhya") { "Madhya " } else if l.starts_with("antya") { "Antya " } else { "" }
}

const WHOLE: usize = 20;

/// `seeds`: the verses of the books of verses, by their letters → their reference.
pub fn read<S: AsRef<str>>(title: &str, secs: &[(i64, S)], seeds: &HashMap<String, String>) -> Vec<Block> {
    let named = secs.iter().map(|s| LABEL.find_iter(s.1.as_ref()).count()).sum::<usize>() >= WHOLE;
    let glossed = !named && letters(title).contains("caitanyacaritam");
    let numbered = !named && verse_brs::is_it(title);
    let other = !numbered && verse_works::is_one(title);
    if !named && !glossed && !numbered && !other {
        return vec![];
    }
    let mut all = String::new();
    let mut starts: Vec<usize> = vec![];
    for (_, t) in secs {
        starts.push(all.len());
        all.push_str(t.as_ref());
        all.push_str("\n\n");
    }
    let spot = |p: usize| -> Spot {
        let i = starts.partition_point(|s| *s <= p).max(1) - 1;
        (secs[i].0, (p - starts[i]).min(secs[i].1.as_ref().len()))
    };
    // (the end of something is in the part of its last letter)
    let end = |p: usize| -> Spot {
        let i = starts.partition_point(|s| *s < p).max(1) - 1;
        (secs[i].0, (p - starts[i]).min(secs[i].1.as_ref().len()))
    };
    let trimmed = |a: usize, b: usize| -> Option<(usize, usize)> {
        let s = &all[a..b];
        let t = s.trim();
        (!t.is_empty()).then(|| {
            let from = a + (s.len() - s.trim_start().len());
            (from, from + t.len())
        })
    };
    if numbered {
        return verse_brs::blocks(&all, &spot, &end);
    }
    if other {
        return verse_works::blocks(title, &all, &spot, &end);
    }
    if glossed {
        return by_their_gloss(&all, seeds, &spot, &end, &trimmed);
    }
    let mut out = vec![];
    let labels: Vec<(usize, usize, String)> = LABEL
        .captures_iter(&all)
        .map(|m| (m.get(0).unwrap().start(), m.get(0).unwrap().end(), format!("{} {}{}", &m[1], if &m[1] == "CB" { lila(&m[2]) } else { "" }, numbers(&m[3]))))
        .collect();
    for (i, (_, from, reference)) in labels.iter().enumerate() {
        let next = labels.get(i + 1).map_or(all.len(), |l| l.0);
        // (or the title of the next chapter)
        let stop = HEADING.find(&all[*from..next]).map_or(next, |m| from + m.start());
        if reference.starts_with("CB") {
            out.extend(whole_verse(&all, reference, *from, stop, &spot, &end, &trimmed));
        } else if let Some(m) = PURPORT.find(&all[*from..stop]) {
            if let Some((a, b)) = trimmed(from + m.end(), stop) {
                out.push(Block { reference: reference.clone(), at: spot(*from), verse_to: spot(*from), verse: None, synonyms: None, translation: None, comment: Some((spot(a), end(b))) });
            }
        }
    }
    out
}

/// A line that is not of the verse: with words of English in it, or beginning as a sentence does (the verses of these
/// books are in small letters).
pub fn in_english(s: &str) -> bool {
    let words = s.split_whitespace().count();
    let n = ENGLISH.find_iter(s).count();
    let sentence = s.chars().find(|c| c.is_alphabetic()).is_some_and(char::is_uppercase) && words >= 4;
    n >= 2 && n * 7 >= words || n >= 1 && sentence
}

type At<'a> = &'a dyn Fn(usize) -> Spot;
type Trim<'a> = &'a dyn Fn(usize, usize) -> Option<(usize, usize)>;

/// «TEXT 81 · its lines · its translation · its commentary», with titles for each thing or without them.
fn whole_verse(all: &str, reference: &str, from: usize, stop: usize, spot: At, end: At, trimmed: Trim) -> Option<Block> {
    let mut ps = paragraphs(&all[from..stop], from);
    if ps.first().is_some_and(|p| TEXT.is_match(&all[p.0..p.1])) {
        let p = ps.remove(0);
        // («TEXT 12» and the verse in the same paragraph)
        let past = p.0 + TEXT.find(&all[p.0..p.1])?.end();
        if let Some(rest) = trimmed(past, p.1) {
            ps.insert(0, rest);
        }
    }
    // (its translation goes on in the same paragraph, in the next line)
    let at = ps.iter().take(8).enumerate().find_map(|(i, p)| {
        let mut from = p.0;
        for (n, l) in all[p.0..p.1].split('\n').enumerate() {
            if n > 0 && i + n >= 2 && in_english(l) {
                return Some((i, from, from + l.len()));
            }
            from += l.len() + 1;
        }
        None
    });
    if let Some((i, a, b)) = at {
        let p = ps[i];
        let parts = [(p.0, a), (a, b), (b, p.1)].into_iter().filter_map(|(a, b)| trimmed(a, b));
        ps.splice(i..=i, parts);
    }
    let is = |p: &(usize, usize), name: &str| all[p.0..p.1].trim_end_matches([':', '.']).eq_ignore_ascii_case(name);
    let title = ps.iter().position(|p| is(p, "TRANSLATION"));
    // (the first lines are the verse, whatever they look like)
    let lines = (1..title.unwrap_or(ps.len())).find(|&i| in_english(&all[ps[i].0..ps[i].1])).or(title).unwrap_or(ps.len().min(2)).min(8);
    if lines == 0 || ps.is_empty() {
        return None;
    }
    let verse: Vec<String> = ps[..lines].iter().flat_map(|p| all[p.0..p.1].lines()).map(|l| l.split_whitespace().collect::<Vec<_>>().join(" ")).filter(|l| !l.is_empty()).collect();
    let mut k = title.filter(|i| *i == lines).map_or(lines, |i| i + 1);
    let translation = ps.get(k).filter(|p| !is(p, "COMMENTARY")).map(|p| all[p.0..p.1].split_whitespace().collect::<Vec<_>>().join(" "));
    k += usize::from(translation.is_some());
    if ps.get(k).is_some_and(|p| is(p, "COMMENTARY") || is(p, "PURPORT")) {
        k += 1;
    }
    let comment = ps.get(k).and_then(|p| trimmed(p.0, stop)).filter(|c| c.1 - c.0 > 40 && !all[c.0..c.1].starts_with("Thus ends")).map(|(a, b)| (spot(a), end(b)));
    let verse = verse.join("\n");
    let verse = verse.trim_matches(['“', '”', '"', '‘', '\'', '`', '-', '–']).to_string();
    Some(Block { reference: reference.to_string(), at: spot(ps[0].0), verse_to: end(ps[lines - 1].1), verse: Some(verse), synonyms: None, translation, comment })
}

/// Verse, word for word, translation and purport, with no numbers: the word for word is what gives it away.
fn by_their_gloss(all: &str, seeds: &HashMap<String, String>, spot: At, end: At, trimmed: Trim) -> Vec<Block> {
    let ps = paragraphs(all, 0);
    let text = |i: usize| &all[ps[i].0..ps[i].1];
    let glosses: Vec<usize> = (1..ps.len()).filter(|&i| text(i).matches("--").count() >= 2 && text(i).matches(';').count() >= 1).collect();
    // where each verse begins (one paragraph, or its lines in several), and which one it is
    let verses: Vec<(usize, usize, Option<&String>)> = glosses
        .iter()
        .enumerate()
        .map(|(n, &g)| {
            let least = if n == 0 { 0 } else { glosses[n - 1] + 1 };
            let mut f = String::new();
            for k in (least.max(g.saturating_sub(4))..g).rev() {
                f = letters(text(k)) + &f;
                if let Some(r) = seeds.get(&f) {
                    return (k, g, Some(r));
                }
            }
            (g - 1, g, None)
        })
        .collect();
    let mut out = vec![];
    for (n, (_, g, reference)) in verses.iter().enumerate() {
        let Some(reference) = reference else { continue };
        let next = verses.get(n + 1).map_or(ps.len(), |v| v.0);
        // after the word for word, the translation; the rest is the purport
        if g + 2 >= next {
            continue;
        }
        if let Some((a, b)) = trimmed(ps[g + 2].0, ps[next - 1].1) {
            if b - a > 60 {
                out.push(Block { reference: reference.to_string(), at: spot(ps[g - 1].0), verse_to: spot(ps[*g].0), verse: None, synonyms: None, translation: None, comment: Some((spot(a), end(b))) });
            }
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_translation_in_the_next_line_is_not_of_the_verse() {
        let mut s = String::from("CB Madhya khaṇḍa 1.13\n\nTEXT 13\n\naguvadi’ sabe anilena nija ghare\ntīrtha katha sabāre kahena visvambhare\nThey all greeted the Lord and accompanied Him home.\nThe word aguvadi’ means “coming before to greet” or “arriving before.\n\n");
        for i in 14..40 {
            s.push_str(&format!("CB Madhya khaṇḍa 1.{i}\n\nTEXT {i}\n\nśrī kṛṣṇa caitanya nityānanda canda jana\n\nvṛndāvana dāsa tachu pada yuge gana\n\nBaladeva is the dearest personality to Caitanyacandra.\n\n"));
        }
        let b = read("Caitanya-bhagavata", &[(0, s)], &HashMap::new());
        assert_eq!(b[0].verse.as_deref(), Some("aguvadi’ sabe anilena nija ghare\ntīrtha katha sabāre kahena visvambhare"));
        assert_eq!(b[0].translation.as_deref(), Some("They all greeted the Lord and accompanied Him home."));
        assert!(b[0].comment.is_some());
        assert_eq!(b[1].verse.as_deref(), Some("śrī kṛṣṇa caitanya nityānanda canda jana\nvṛndāvana dāsa tachu pada yuge gana"));
        assert_eq!(b[1].translation.as_deref(), Some("Baladeva is the dearest personality to Caitanyacandra."));
    }

    fn filler(label: &str) -> String {
        (100..130).map(|n| format!("### {label}{n}\n\nWords.\n\n")).collect()
    }
    fn cut(secs: &[(i64, String)], (a, b): (Spot, Spot)) -> Vec<&str> {
        secs.iter()
            .filter(|s| s.0 >= a.0 && s.0 <= b.0)
            .map(|s| &s.1[if s.0 == a.0 { a.1 } else { 0 }..if s.0 == b.0 { b.1 } else { s.1.len() }])
            .collect()
    }

    /// A purport that goes on in the next part of the text.
    #[test]
    fn the_purport_of_a_named_verse() {
        let secs = vec![
            (0, "## Chapter 3\n\n### SB 3.3.1\n\nŚrī Uddhava said: Thereafter.\n\n*Purport.* King Kaṁsa’s death is described.".to_string()),
            (1, format!("And it goes on.\n\n### SB 3.3.2-3\n\nHe learned.\n\n## Chapter 4\n\nAnother thing.\n\n{}", filler("SB 9.9."))),
        ];
        let b = read("Śrīmad-Bhāgavatam", &secs, &HashMap::new());
        assert_eq!(b.len(), 1, "{b:#?}");
        assert_eq!(b[0].reference, "SB 3.3.1");
        assert_eq!(cut(&secs, b[0].comment.unwrap()), ["King Kaṁsa’s death is described.", "And it goes on."]);
    }

    #[test]
    fn a_book_with_its_verses() {
        let text = format!(
            "CB Madhya khaṇḍa 13.081\n\nTEXT 81\n\ntathapiha dui jana kṛṣṇa kṛṣṇa bali\n\nnikate calilā donhe maha kutuhali\n\nNevertheless the two Prabhus chanted the name of Kṛṣṇa and joyfully went before the two.\n\nBy the order of Śrī Mahāprabhu, Śrī Nityānanda went before them.\n\nCB Ādi khaṇḍa 4.30 31\n\nTEXTS 30 31\n\nye samaya, yakhana na thake keha ghare\nye kichu thakaye ghare, sakala vithare\n\nTRANSLATION\n\nWhenever there was no one home, the Lord would scatter things.\n\nCOMMENTARY\n\nThe word vithare is a corruption of the word vistara.\n\n{}",
            (1..30).map(|n| format!("CB Antya khaṇḍa 1.{n}\n\nTEXT {n}\n\n")).collect::<String>()
        );
        let b = read("Śrī Caitanya-bhāgavata", &[(7, text)], &HashMap::new());
        assert_eq!(b.len(), 2, "{b:#?}");
        assert_eq!((b[0].reference.as_str(), b[1].reference.as_str()), ("CB Madhya 13.81", "CB Ādi 4.30-31"));
        assert_eq!(b[0].verse.as_deref(), Some("tathapiha dui jana kṛṣṇa kṛṣṇa bali\nnikate calilā donhe maha kutuhali"));
        assert!(b[0].translation.as_deref().unwrap().starts_with("Nevertheless") && b[0].comment.is_some());
        assert_eq!(b[1].translation.as_deref(), Some("Whenever there was no one home, the Lord would scatter things."));
    }

    #[test]
    fn a_book_with_no_numbers_is_read_by_its_verses() {
        let seeds: HashMap<String, String> = [("kabhunabadhibetomaravisayatarangapunarapieithanipabemorasanga".to_string(), "CC Madhya 7.129".to_string())].into();
        let text = "One can also produce many nice preparations.\n\nkabhu na badhibe tomara visaya-taranga punarapi ei thani pabe mora sanga\"\n\nkabhu--at any time; na--not; badhibe--will obstruct; sanga--association.\n\nSri Caitanya Mahaprabhu further advised the brahmana Kurma.\n\nThis is an opportunity for everyone. If one simply follows the instructions of Sri Caitanya Mahaprabhu, he is saved.\n\nei mata yanra ghare kare prabhu bhiksa\n\nei mata--in this way; yanra--of whom; ghare--at the home.\n\nIn this way.";
        let secs = vec![(3, text.to_string())];
        let b = read("Caitanya-caritamrita Madhya Lila", &secs, &seeds);
        assert_eq!(b.len(), 1, "{b:#?}");
        assert_eq!(b[0].reference, "CC Madhya 7.129");
        assert_eq!(cut(&secs, b[0].comment.unwrap()), ["This is an opportunity for everyone. If one simply follows the instructions of Sri Caitanya Mahaprabhu, he is saved."]);
    }

    #[test]
    fn numbers_as_in_the_books_of_verses() {
        assert_eq!(numbers("13.081"), "13.81");
        assert_eq!(numbers("4.30 31"), "4.30-31");
        assert_eq!(numbers("6.19.26-28"), "6.19.26-28");
        assert_eq!(numbers("6.19.26 – 28"), "6.19.26-28");
        assert_eq!(numbers("10.20"), "10.20");
    }
}
