//! Reads the verses of a running text (Whisper, 25-12-2026: a data base of verses, as the Vedabase): where each one is,
//! and what the book says beside it — its reference, its word for word and its translation. The books are text taken out
//! of a PDF, so that all of it comes in one paragraph: «…prema-dīkṣām aśikṣayat CC Antya 16.1 vande--I offer my
//! respectful obeisances; … aśikṣayat--instructed. Let me offer my respectful obeisances unto…».

use crate::verse_cites::{self, Cite};
use crate::verse_index::{is_iast, letters};
use crate::verse_sets::{self, Said};
use regex::Regex;
use std::collections::{HashMap, HashSet};

const ENGLISH: &str = "the of and to in a is that for it as with was his her he she they them this are by on be at or from not have had has but which who whom what when where there their its we you your one all were been so if then than also can will would may shall should do does did no yes my me him us i an any these those into upon unto only more most such very because through about over again said say says like how why while without within between each other another both many much some own same too just now here out up down off after before however therefore thus even still must let make made take taken give given see seen know known come came go went gone get got called named lord sri srila chapter verse text purport translation";
/// Words without signs that end or begin many verses (when there are no books of verses to learn them from).
const PLAIN: &str = "namo namas te me ca na hi vai eva iti tu api sada yadi tatha yatha yada tada ha ko ye yo so sa mama tava";

pub fn is_capital(c: char) -> bool {
    c.is_uppercase()
}

#[derive(Clone, Copy, PartialEq, Debug)]
enum Sk {
    Null,
    /// with the signs of the transliteration
    Yes,
    /// a word of the books of verses
    Known,
    Maybe,
    No,
}

struct Tok<'a> {
    w: &'a str,
    s: usize,
    e: usize,
    /// new lines before it: 0, 1, 2 (a blank line)
    nl: u8,
    k: Sk,
}

/// A verse of a text and what is beside it. The places are in the text as it was given (NFC).
#[derive(Debug, Clone, PartialEq)]
pub struct Found {
    pub verse: String,
    pub start: usize,
    pub end: usize,
    pub cite: Option<Cite>,
    /// the other references that the book gives it
    pub more: Vec<Cite>,
    pub synonyms: Option<String>,
    pub translation: Option<String>,
    /// what the book goes on saying, up to the next verse
    pub comment: Option<(usize, usize)>,
}

pub struct Reader {
    english: HashSet<&'static str>,
    plain: HashSet<String>,
    not_sanskrit: Regex,
    dots: Regex,
    numbered1: Regex,
    numbered2: Regex,
    gloss: Regex,
    bare: Regex,
    paren: Regex,
    before: Regex,
    label: Regex,
    not_meaning: Regex,
    block: Regex,
}

/// (quicker than `is_iast`: any letter of those tables)
fn is_iast_small(c: char) -> bool {
    matches!(c, '\u{100}'..='\u{17F}' | '\u{1E00}'..='\u{1EFF}' | 'ñ' | 'Ñ')
}

/// syllables of some words, by their vowels (ai and au are one)
pub fn syllables(s: &str) -> usize {
    let mut n = 0;
    let mut last = ' ';
    for c in s.chars().flat_map(|c| c.to_lowercase()) {
        let v = matches!(c, 'a' | 'ā' | 'i' | 'ī' | 'u' | 'ū' | 'ṛ' | 'ṝ' | 'ḷ' | 'ḹ' | 'e' | 'o' | 'ã' | 'ẽ' | 'õ' | 'ĩ' | 'ũ');
        if v && !(last == 'a' && matches!(c, 'i' | 'u')) {
            n += 1;
        }
        last = c;
    }
    n
}

/// «||», «॥», «(5)», «|| 5 ||»: the end of a verse
fn is_marker(w: &str) -> bool {
    if w.contains("||") || w.contains('॥') || w.contains("।।") || matches!(w, "·" | "•" | "§" | "●" | "▪") {
        return true;
    }
    let inner = w.trim_matches(|c: char| "()[]{}".contains(c));
    inner.len() < w.len() && !inner.is_empty() && inner.len() <= 3 && inner.bytes().all(|b| b.is_ascii_digit())
}
fn ends_sentence(w: &str) -> bool {
    w.ends_with(['.', ':', ';', '!', '?', ')', ']', '”', '"', ',', '»'])
}
/// a word that is only what divides a word from its meaning
fn is_dash(w: &str) -> bool {
    matches!(w, "–" | "—" | "-" | "--" | "=")
}
fn squeeze(s: &str) -> String {
    s.split_whitespace().collect::<Vec<_>>().join(" ")
}
fn unmarked(s: &str) -> String {
    s.replace(['*', '_', '\\', '`', '|'], "").replace("<small>", "").replace("</small>", "")
}
/// the nearest place at or before `i` where a letter begins
fn floor(s: &str, mut i: usize) -> usize {
    i = i.min(s.len());
    while !s.is_char_boundary(i) {
        i -= 1;
    }
    i
}

impl Reader {
    /// `plain`: the words without signs of the books of verses
    pub fn new(plain: HashSet<String>) -> Self {
        let english: HashSet<&str> = ENGLISH.split(' ').collect();
        let mut plain: HashSet<String> = plain.into_iter().filter(|w| !english.contains(w.as_str())).collect();
        plain.extend(PLAIN.split(' ').filter(|w| !english.contains(w)).map(String::from));
        // «Caitanya-candrāmṛta», «Śrī», «Gopāla-tāpanī», «Bhag.»
        let name = r"\p{Lu}[\p{L}\p{M}’']*\.?(?:-[\p{L}\p{M}’']+)*";
        let num = r"\d{1,3}(?:\s?[.:]\s?\d{1,3}){0,3}(?:\s?[-–]\s?\d{1,3})?";
        Reader {
            english,
            plain,
            not_sanskrit: Regex::new(r"[aeiou]{3}|^th|th$|ther|thing|tho[rud]|thy|with|thm|ing$|tion|ly$|ed$|s$").unwrap(),
            dots: Regex::new(r"\.{4,}|…{2}|(?:\. ){4,}").unwrap(),
            numbered1: Regex::new(r"sakh[īi]s?\b.*\(\d\)").unwrap(),
            numbered2: Regex::new(r"\(\d\)\s.*\(\d\)\s.*\(\d\)").unwrap(),
            gloss: Regex::new(r"^\s*([^;–—=]{1,70}?)\s*(?:--|–|—|\s-\s|\s=\s)\s*(\S)").unwrap(),
            bare: Regex::new(&format!(
                r"^((?:{name}(?:[ ,]{{1,2}}(?:{name}|of|the|de|la)){{0,5}})[ ,]*\(?{num}\)?)((?:\s*/\s*[^/;\n]{{2,24}}?\d+(?:\.\d+)*)*)(?:\s*\(\p{{Lu}}[^()\n]{{2,40}}\))?(?:,\s*(?:by\s+)?Śrī(?:la|mad)?(?: {name}){{1,4}})?"
            ))
            .unwrap(),
            paren: Regex::new(r"^[(\[]([^()\[\]\n]{2,120}(?:\([^()\n]{1,25}\)[^()\[\]\n]{0,60})?)[)\]]").unwrap(),
            before: Regex::new(&format!(r"((?:{name}(?:[ ,]{{1,2}}(?:{name}|of|the)){{0,5}})[ ,]*\(?(?:[ÂĀAM]\p{{L}}+(?:-\p{{L}}+)?,? )?{num}\)?)[^\n.!?]{{0,40}}[:.,—–-]?\s*[“\x22‘]?\s*$")).unwrap(),
            label: Regex::new(r"(?i)^(?:translation|traducci[oó]n|anuv[aā]da|meaning)\s*[:.\n–—-]\s*").unwrap(),
            not_meaning: Regex::new(r"(?i)^(?:(?:this|that|these|the (?:above|following|previous|next|first|second|third|same|word)|in (?:this|the (?:above|following|previous)))\s+(?:verse|śloka|sloka|words?|stanza|statement|mantra|prayer|song|describes?|refers?|means?|is (?:from|the (?:first|second|third|verse|explanation))|kind|line)|here\b|see\b|note\b|chapter\b|text\b|purport\b|commentary\b|explanation\b|synonyms\b|thus ends|este verso|esta (?:estrofa|canción)|en este verso|aquí\b|comentario|significado|palabra por|śrīla [^.]{3,60}? (?:says|writes|explains|comments|has|states)\b)").unwrap(),
            block: Regex::new(r"(?m)^::: verse ?([^\n]*)\n([\s\S]*?)\n:::").unwrap(),
        }
    }

    fn kind(&self, w: &str) -> Sk {
        let b: String = w.chars().filter(|c| c.is_alphabetic() || *c == '-').collect();
        if b.is_empty() || b == "-" {
            return Sk::Null;
        }
        if b.chars().any(is_iast) {
            return Sk::Yes;
        }
        let low = b.to_lowercase();
        if self.english.contains(low.as_str()) {
            return Sk::No;
        }
        let small = b.chars().all(|c| c.is_lowercase() || c == '-');
        if small && (self.plain.contains(&low) || (low.contains('-') && low.split('-').all(|p| p.is_empty() || self.plain.contains(p)))) {
            return Sk::Known;
        }
        let n = b.chars().count();
        if b.chars().next().is_some_and(is_capital) && n > 3 && !b.contains('-') {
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

    fn tokens<'a>(&self, text: &'a str) -> Vec<Tok<'a>> {
        let mut out: Vec<Tok> = vec![];
        let mut seen: std::collections::HashMap<&'a str, Sk> = std::collections::HashMap::new();
        let mut start: Option<usize> = None;
        let mut nl = 2u8;
        for (i, c) in text.char_indices().chain(std::iter::once((text.len(), ' '))) {
            if c.is_whitespace() {
                if let Some(s) = start.take() {
                    let w = &text[s..i];
                    let k = *seen.entry(w).or_insert_with(|| self.kind(w));
                    out.push(Tok { w, s, e: i, nl, k });
                    nl = 0;
                }
                if c == '\n' && nl < 2 {
                    nl += 1;
                }
            } else if start.is_none() {
                start = Some(i);
            }
        }
        out
    }

    /// Is the line that begins at `j` all of Sanskrit, and short?
    fn sanskrit_line(&self, t: &[Tok], j: usize) -> bool {
        let mut e = j + 1;
        while e < t.len() && t[e].nl == 0 {
            e += 1;
            if e - j > 16 {
                return false;
            }
        }
        let yes = t[j..e].iter().filter(|x| x.k == Sk::Yes).count();
        let words = t[j..e].iter().filter(|x| x.k != Sk::Null).count();
        t[j..e].iter().all(|x| x.k != Sk::No) && yes > 0 && yes * 5 >= words * 2
    }

    /// runs of Sanskrit words: [from, to) of the words
    fn runs(&self, t: &[Tok]) -> Vec<(usize, usize)> {
        let mut out: Vec<(usize, usize)> = vec![];
        let n = t.len();
        let (mut i, mut free) = (0, 0);
        while i < n {
            if t[i].k != Sk::Yes {
                i += 1;
                continue;
            }
            // the plain words it begins with («namo mahā-vadānyāya», «yadi hari-smaraṇe»)
            let mut a = i;
            while a > free && i - a < 6 && t[a].nl == 0 && t[a - 1].k == Sk::Known && !ends_sentence(t[a - 1].w) {
                a -= 1;
            }
            let (mut j, mut last, mut lines, mut line, mut blanks) = (i + 1, i, 1, a, 0);
            while j < n {
                if is_marker(t[j].w) || t[j].k == Sk::No {
                    break;
                }
                if t[j].nl > 0 {
                    // a verse with a blank line between its lines: only if they are short ones, all of Sanskrit
                    if t[j].nl > 1 {
                        if blanks >= 5 || j - line > 16 || !self.sanskrit_line(t, j) || (a > 0 && t[line].nl == 0) {
                            break;
                        }
                        blanks += 1;
                    }
                    line = j;
                    lines += 1;
                    if lines > 8 {
                        break;
                    }
                }
                if t[j].k == Sk::Yes {
                    last = j;
                }
                j += 1;
            }
            // …and those it ends with («…candrāya namo namas te»)
            let mut b = last + 1;
            while b < n && b < last + 6 && t[b].k == Sk::Known && t[b].nl < 2 && !is_marker(t[b].w) && !ends_sentence(t[b - 1].w) {
                b += 1;
            }
            out.push((a, b));
            free = b;
            i = b.max(i + 1);
        }
        out
    }

    /// Does a reference begin at `p`: «Caitanya-candrāmṛta (88)», «CC Antya 16.1», «Padma Purāṇa»?
    fn reference_at(&self, t: &[Tok], p: usize, b: usize) -> bool {
        if !t[p].w.trim_start_matches(['(', '[', '“', '"', '*']).starts_with(is_capital) {
            return false;
        }
        for (q, tok) in t.iter().enumerate().take((p + 7).min(b.max(p + 1) + 4)).skip(p) {
            let w = tok.w.trim_matches(|c: char| "()[],*".contains(c));
            if q > p && w.starts_with(|c: char| c.is_ascii_digit()) {
                return true;
            }
            if !w.starts_with(is_capital) && !matches!(w, "of" | "the" | "-" | "–" | "") {
                return false;
            }
        }
        false
    }

    /// The verse inside a run: without a title or a label before it, nor the reference and the word for word after it.
    fn trim(&self, t: &[Tok], (mut a, mut b): (usize, usize)) -> Option<(usize, usize, String)> {
        let first = a;
        // a label before it («dāsa: …», «Śikṣāṣṭaka: …»)
        if let Some(p) = (a..b.min(a + 4)).find(|&p| t[p].w.ends_with(':')) {
            a = p + 1;
        }
        // a title («Śrī Guru-paramparā kṛṣṇa hoite…»); but «Namo mahā-vadānyāya…» at the beginning of a line is the verse
        let caps = (a..b).take_while(|&p| t[p].w.starts_with(|c: char| is_capital(c) || c.is_ascii_digit() || c == '(' || c == '·' || c == '•')).count();
        if !(caps == 1 && t[a].nl > 0 && a == first && t[a].k != Sk::Null) {
            a += caps;
        }
        if a >= b {
            return None;
        }
        // the word for word («vande--I offer», «vande – I offer»)
        if let Some(p) = (a..b).find(|&p| is_dash(t[p].w) || t[p].w.trim_matches('-').contains("--") || t[p].w.trim_end_matches('-').contains('—')) {
            b = p;
            // …whose first words are those the verse begins with, once more
            let head = letters(t[a].w.split(['-', '—', '–']).next().unwrap_or(""));
            if head.len() >= 2 {
                let from = p.saturating_sub(5).max(a + 1);
                if let Some(q) = (from..p).find(|&q| letters(t[q].w).starts_with(&head)) {
                    b = q;
                }
            }
        }
        // the reference
        let mut syl = 0;
        for p in a..b {
            if syl >= 14 && (t[p].w.starts_with(['(', '[']) && t[p].w[1..].starts_with(is_capital) || self.reference_at(t, p, b)) {
                b = p;
                break;
            }
            syl += syllables(t[p].w);
        }
        while b > a && {
            let w = t[b - 1].w;
            !w.contains('|') && !w.contains('।') && (w.chars().all(|c| c.is_ascii_digit() || "()[]-–.,;:*".contains(c)) || w.starts_with(is_capital))
        } {
            b -= 1;
        }
        if b <= a {
            return None;
        }
        let words: Vec<&str> = t[a..b].iter().map(|x| x.w).filter(|w| w.chars().any(char::is_alphabetic)).collect();
        let n = words.len();
        let run = words.join(" ");
        let all = &run;
        if n == 0 || n > 90 || self.dots.is_match(all) || all.matches(';').count() >= 3 || self.numbered1.is_match(all) || self.numbered2.is_match(all) {
            return None;
        }
        // the first lines of many verses, as the index of a book has them: by the letters they begin with, or with its pages
        let firsts: Vec<String> = t[a..b].iter().enumerate().filter(|(i, x)| *i == 0 || x.nl > 0).map(|(_, x)| letters(x.w).chars().take(6).collect()).collect();
        let few = firsts.len() == 4 && firsts.iter().all(|f| f.get(..2) == firsts[0].get(..2));
        if (firsts.len() >= 5 || few) && firsts.windows(2).all(|w| w[0] <= w[1]) && firsts[0] != firsts[firsts.len() - 1] {
            return None;
        }
        if words.iter().any(|w| matches!(*w, "ii" | "iii" | "iv" | "vii" | "viii" | "ix" | "xi" | "xii" | "xiii" | "xiv" | "xv" | "xvi")) {
            return None;
        }
        // the printed index of a book («…nāma 75, dhāma 3, …»): numbers among the words
        if t[a..b].iter().filter(|x| x.w.starts_with(|c: char| c.is_ascii_digit())).count() * 6 > n {
            return None;
        }
        let dia = words.iter().filter(|w| w.chars().any(is_iast)).count();
        let known = dia + t[a..b].iter().filter(|x| x.k == Sk::Known).count();
        let upper = words.iter().filter(|w| w.trim_start_matches(['“', '"', '«', '‘']).starts_with(is_capital)).count();
        if upper * 5 > n.max(5) || (dia * 10 < n * 4 && !(dia * 4 >= n && known * 10 >= n * 7)) {
            return None;
        }
        // a list of names or terms («brahma-gāyatrī, guru-mantra, guru-gāyatrī, gaura-mantra, …»): five or more comma
        // pieces, 80 % of them of one or two words. Songs with commas («śrī rūpa mañjarī, saṅge jābo kabe, …») stay.
        let mut pieces: Vec<usize> = vec![0];
        for w in &words {
            *pieces.last_mut().unwrap() += 1;
            if w.ends_with(',') {
                pieces.push(0);
            }
        }
        pieces.retain(|n| *n > 0);
        if pieces.len() >= 4 && pieces.iter().filter(|n| **n <= 2).count() * 5 >= pieces.len() * 4 {
            return None;
        }
        let syl = syllables(all);
        let last = letters(words[n - 1]);
        let mantra = (3..=16).contains(&n) && syl >= 8 && (matches!(last.as_str(), "namah" | "svaha" | "namaha" | "phat" | "vasat") || letters(words[0]) == "om");
        if mantra && n > 4 {
            // («…into the snāna-pātra idaṁ ācamanīyaṁ aiṁ gurave namaḥ»: where the mantra begins)
            let from = (a + 1..b.saturating_sub(2)).rev().find(|&p| matches!(letters(t[p].w).as_str(), "idam" | "esa" | "esah" | "etat" | "ete" | "imani"));
            if let Some(p) = from {
                return self.trim(t, (p, b));
            }
        }
        // half a verse, only if it is by itself: in its own line, between quotes, or with its reference
        let next = t.get(b).map(|x| x.w).unwrap_or("");
        let whole = t[a].nl > 0 && t.get(b).is_none_or(|x| x.nl > 0);
        let quoted = t[a].w.starts_with(['“', '"', '«', '‘']) && t[b - 1].w.ends_with(['”', '"', '»', '’']);
        let half = n >= 2 && syl >= 14 && letters(all).len() >= 24 && pieces.len() < 3 && (whole || quoted || next.starts_with(['(', '[']) || t.get(b).is_some() && self.reference_at(t, b, b + 4) || is_marker(next));
        if !(n >= 8 || (n >= 3 && syl >= 24) || mantra || half) {
            return None;
        }
        // its lines, if it is written in lines
        let mut verse = String::new();
        for x in &t[a..b] {
            let w = unmarked(x.w);
            let w = w.trim_start_matches(['“', '"', '«', '‘', '•', '·']);
            if w.is_empty() || !w.chars().any(char::is_alphabetic) {
                continue;
            }
            if !verse.is_empty() {
                verse.push(if x.nl > 0 { '\n' } else { ' ' });
            }
            verse.push_str(w);
        }
        let verse = verse.trim_end_matches(['”', '"', '»', '.', ',', ';', ':', '(', '[', '-', '’']).trim().to_string();
        Some((a, b, verse))
    }

    /// The verses of a text, in order.
    #[cfg(test)]
    pub fn read(&self, text: &str) -> Vec<Found> {
        self.read_of(text, None)
    }

    /// The same, of a section that is a work by itself («Dāmodarāṣṭaka»): the number of each stanza is its number in it.
    pub fn read_of(&self, text: &str, work: Option<&str>) -> Vec<Found> {
        let mut out: Vec<Found> = vec![];
        // (a book that gives its name to what goes with each verse may be typed with no signs at all)
        let named = verse_sets::is_named(text);
        if !named && !text.chars().any(is_iast_small) {
            return out;
        }
        let t = self.tokens(text);
        let mut at: Vec<(usize, usize, String)> = self.runs(&t).into_iter().filter_map(|r| self.trim(&t, r)).map(|(a, b, v)| (t[a].s, t[b - 1].e, v)).collect();
        // those written as a block («::: verse … :::») are verses whatever they look like
        // (and in the books that give its name to what goes with each one, it is that and nothing else)
        let mut said: HashMap<usize, Said> = HashMap::new();
        for m in self.block.captures_iter(text) {
            let (s, e) = (m.get(0).unwrap().start(), m.get(0).unwrap().end());
            let own = if named { verse_sets::said(&text[e..]) } else { Said::default() };
            at.retain(|(a, _, _)| *a < s || *a >= e + own.len);
            if named {
                said.insert(s, own);
            }
            // (some have prose in them; in a book of songs «he», «more» and «to» are Bengali)
            let words: Vec<&str> = m[2].split_whitespace().collect();
            if !named && words.iter().filter(|w| self.english.contains(w.to_lowercase().as_str())).count() * 6 > words.len() {
                continue;
            }
            let lines: Vec<String> = m[2].lines().map(|l| squeeze(&unmarked(l)).trim_matches(['“', '”', '"', '«', '»', '‘']).to_string()).filter(|l| !l.is_empty()).collect();
            if !lines.is_empty() {
                at.push((s, e, lines.join("\n")));
            }
        }
        at.sort_by_key(|x| x.0);
        for (i, (start, end, verse)) in at.iter().enumerate() {
            let stop = at.get(i + 1).map_or(text.len(), |x| x.0).max(*end);
            if let Some(own) = said.get(start) {
                // (its reference is the one it is known by; the others are those of the books that quote it)
                let label = self.block.captures(&text[*start..*end]).map(|m| m.get(1).unwrap().as_str().to_string()).unwrap_or_default();
                let mut cites: Vec<Cite> = vec![];
                if let Some(w) = work.filter(|_| !label.is_empty() && label.bytes().all(|b| b.is_ascii_digit())) {
                    cites.push(Cite { work: w.to_string(), nums: label.clone() });
                }
                for c in std::iter::once(label.as_str()).chain(own.refs.unwrap_or_default().split(" · ")).filter_map(verse_cites::read) {
                    if !cites.contains(&c) {
                        cites.push(c);
                    }
                }
                let clean = |s: Option<&str>| s.map(|s| squeeze(&unmarked(s)));
                let mut cites = cites.into_iter();
                // what it goes on saying, up to the next topic
                let from = (*end + own.len).min(stop);
                let to = text[from..stop].find("\n#").map_or(stop, |i| from + i);
                let comment = (own.translation.is_some() && text[from..to].trim().chars().count() >= 300).then_some((from, to));
                out.push(Found { verse: verse.clone(), start: *start, end: *end, cite: cites.next(), more: cites.collect(), synonyms: clean(own.synonyms), translation: clean(own.translation), comment });
                continue;
            }
            let mut pos = *end;
            let (cite, used) = self.cite_after(&text[pos..stop]);
            pos += used;
            let (synonyms, used) = self.glosses(&text[pos..stop]);
            pos += used;
            let cite = cite
                .or_else(|| self.block.captures(&text[*start..*end]).and_then(|m| verse_cites::read(&m[1])))
                .or_else(|| self.cite_before(&text[floor(text, start.saturating_sub(180))..*start]));
            let mantra = !verse.contains('\n') && syllables(verse) < 24 && ["namah", "svaha", "namaha"].iter().any(|e| letters(verse).ends_with(e));
            let (translation, used) = if mantra { self.what_for(&text[*end..stop]) } else { self.meaning(&text[pos..stop], verse.chars().count()) };
            let from = pos + used;
            let comment = (translation.is_some() && !mantra && text[from..stop].trim().chars().count() >= 300).then_some((from, stop));
            out.push(Found { verse: verse.clone(), start: *start, end: *end, cite, more: vec![], synonyms, translation, comment });
        }
        out
    }

    /// The reference written after a verse, and how much of the text it takes (with the signs before it).
    fn cite_after(&self, s: &str) -> (Option<Cite>, usize) {
        let mut pos = 0;
        loop {
            let rest = &s[pos..];
            let skip = rest.len() - rest.trim_start_matches(|c: char| c.is_whitespace() || "|।॥\"”»’'.,;:*_—–-".contains(c)).len();
            pos += skip;
            let rest = &s[pos..];
            // its number in the text: «(3)», «5 ||»
            let w = rest.split_whitespace().next().unwrap_or("");
            if is_marker(w) || (!w.is_empty() && w.len() <= 3 && w.bytes().all(|b| b.is_ascii_digit())) {
                pos += w.len();
                continue;
            }
            break;
        }
        let rest = &s[pos..];
        let rest = &rest[..floor(rest, 260)];
        if let Some(m) = self.paren.captures(rest) {
            if let Some(c) = verse_cites::read(&m[1]) {
                return (Some(c), pos + m.get(0).unwrap().end());
            }
        }
        if let Some(m) = self.bare.captures(rest) {
            if let Some(c) = verse_cites::read(&m[1]) {
                return (Some(c), pos + m.get(0).unwrap().end());
            }
        }
        (None, pos)
    }

    /// The one said just before it: «As is said in Śrīmad-Bhāgavatam (1.2.6):»
    fn cite_before(&self, s: &str) -> Option<Cite> {
        let s = s.rsplit("\n\n").find(|p| !p.trim().is_empty())?;
        verse_cites::read(&self.before.captures(s)?[1])
    }

    /// The word for word («vande--I offer; śrī-guroḥ – of the guru; …»), and how much of the text it takes.
    fn glosses(&self, s: &str) -> (Option<String>, usize) {
        let mut pos = 0;
        let mut parts: Vec<String> = vec![];
        let entry = |seg: &str| -> Option<(String, usize)> {
            let m = self.gloss.captures(seg)?;
            let word = m[1].trim().trim_start_matches(['*', '_', '“', '"']);
            let no = word.split_whitespace().filter(|w| self.kind(w) == Sk::No).count();
            (!word.is_empty() && no * 2 <= word.split_whitespace().count()).then(|| (squeeze(&unmarked(word)), m.get(2).unwrap().start()))
        };
        loop {
            let seg = &s[pos..];
            let near = &seg[..floor(seg, 420)];
            let Some(semi) = near.find(';') else { break };
            let Some((word, at)) = entry(&near[..semi]) else { break };
            parts.push(format!("{word} — {}", squeeze(&unmarked(&near[at..semi]))));
            pos += semi + 1;
        }
        if parts.len() < 3 {
            return (None, 0);
        }
        // the last one ends in a full stop
        let seg = &s[pos..];
        let near = &seg[..floor(seg, 260)];
        if let Some((word, at)) = entry(near) {
            let rest = &near[at..];
            let mut deep = 0;
            let mut end = rest.len();
            for (i, c) in rest.char_indices() {
                match c {
                    '(' | '[' => deep += 1,
                    ')' | ']' => deep -= 1,
                    '.' if deep <= 0 && rest[i + 1..].chars().next().is_none_or(char::is_whitespace) => {
                        end = i + 1;
                        break;
                    }
                    '\n' if rest[i + 1..].starts_with('\n') => {
                        end = i;
                        break;
                    }
                    _ => {}
                }
            }
            parts.push(format!("{word} — {}", squeeze(&unmarked(rest[..end].trim_end_matches('.')))));
            pos += at + end;
        }
        (Some(parts.join("; ") + "."), pos)
    }

    /// What is done with a mantra of the worship: «… – offer water into the throw-out pot».
    fn what_for(&self, s: &str) -> (Option<String>, usize) {
        let s = &s[..floor(s, 220)];
        let past = s.trim_start_matches(|c: char| c.is_whitespace() || "–—-:.,)”\"’".contains(c));
        // (after a blank line it is of something else)
        if s[..s.len() - past.len()].contains("\n\n") {
            return (None, 0);
        }
        let end = past.char_indices().find(|(i, c)| matches!(c, '·' | '•' | '\n') || (matches!(c, '.' | '!') && past[i + 1..].chars().next().is_none_or(char::is_whitespace))).map(|(i, _)| i);
        let said = squeeze(&unmarked(&past[..end.unwrap_or(0)]));
        let said = said.trim_end_matches(|c: char| c.is_ascii_digit() || c == ' ').to_string();
        let words = said.split(' ').count();
        let small = said.split(' ').filter(|w| self.english.contains(w.to_lowercase().as_str()) || SPANISH.contains(w)).count();
        if words < 3 || small == 0 || small * 8 < words { (None, 0) } else { (Some(said), s.len() - past.len() + end.unwrap_or(0)) }
    }

    /// The translation after a verse of `len` letters, and how much of the text it takes.
    fn meaning(&self, s: &str, len: usize) -> (Option<String>, usize) {
        let mut pos = s.len() - s.trim_start_matches(|c: char| c.is_whitespace() || "|।॥*_>:.,;–—-)]".contains(c)).len();
        if let Some(m) = self.label.find(&s[pos..]) {
            pos += m.end();
        }
        let rest = &s[pos..];
        let body = rest.trim_start_matches(['“', '"', '«', '‘', '[', '(', ' ', '*', '_', '”', '\'']);
        if !body.starts_with(|c: char| is_capital(c) || c == '¡' || c == '¿') || self.not_meaning.is_match(body) {
            return (None, 0);
        }
        // its paragraph; with the next one, if a page of the book ended there
        let mut end = rest.find("\n\n").unwrap_or(rest.len());
        while end < rest.len() && end < 1500 {
            let said = rest[..end].trim_end();
            let next = rest[end..].trim_start();
            let goes_on = next.starts_with(char::is_lowercase) || (said.chars().count() < 60 && next.starts_with(is_capital));
            if said.ends_with(['.', '!', '?', '”', '"', ')', ']', '»']) || !goes_on {
                break;
            }
            let from = rest.len() - next.len();
            end = from + next.find("\n\n").unwrap_or(next.len());
        }
        // a translation is about so long: what comes after is what the book says about it
        let most = floor(rest, end.min(260 + len * 5).min(1600));
        if most < end {
            let cut = &rest[..most];
            let stop = cut
                .char_indices()
                .filter(|(i, c)| matches!(c, '.' | '!' | '?') && cut[i + c.len_utf8()..].starts_with(|n: char| n.is_whitespace() || matches!(n, '”' | '"' | ')' | ']' | '»')))
                .map(|(i, c)| {
                    let after = &cut[i + c.len_utf8()..];
                    i + c.len_utf8() + (after.len() - after.trim_start_matches(['”', '"', ')', ']', '»']).len())
                })
                .next_back();
            end = stop.unwrap_or(0);
        }
        let said = squeeze(&unmarked(&rest[..end]));
        let words: Vec<&str> = said.split(' ').collect();
        let dia = words.iter().filter(|w| w.chars().any(is_iast)).count();
        let small = words.iter().filter(|w| self.english.contains(w.to_lowercase().as_str()) || SPANISH.contains(&w.to_lowercase().as_str())).count();
        if words.len() < 5 || dia * 2 > words.len() || small * 8 < words.len() || self.dots.is_match(&said) {
            return (None, 0);
        }
        // quotes and brackets that are only on one side
        let mut said = said;
        for (o, c) in [('“', '”'), ('[', ']'), ('«', '»')] {
            if said.starts_with(o) && !said.contains(c) {
                said.remove(0);
            }
            if said.ends_with(c) && !said.contains(o) {
                said.pop();
            }
        }
        if said.matches('"').count() == 1 {
            said = said.replace('"', "");
        }
        (Some(said.trim().to_string()), pos + end)
    }
}

const SPANISH: &[&str] = &["de", "la", "el", "que", "los", "las", "en", "y", "del", "por", "con", "su", "una", "un", "es", "se", "al", "sus", "para", "como", "lo", "ha", "mi", "te", "tu"];

/// The language of a translation: «es» or «en».
pub fn lang_of(s: &str) -> &'static str {
    let (mut es, mut en) = (0, 0);
    for w in s.split(|c: char| !c.is_alphabetic()).filter(|w| !w.is_empty()).map(str::to_lowercase) {
        if SPANISH.contains(&w.as_str()) {
            es += 1;
        } else if matches!(w.as_str(), "the" | "of" | "and" | "to" | "is" | "that" | "with" | "his" | "are" | "who" | "in" | "by" | "you" | "all" | "for" | "i") {
            en += 1;
        }
    }
    if es > en { "es" } else { "en" }
}

/// The lines of a verse that is written in one: four parts with the same syllables (8, 11, 12, 14, 15, 17, 19 or 21),
/// or its two halves. None: it is not so.
pub fn in_lines(verse: &str) -> Option<String> {
    // where it may be cut: after a word, or after the hyphen of a compound
    let mut cuts: Vec<(usize, usize)> = vec![];
    let mut from = 0;
    let mut n = 0;
    for (i, c) in verse.char_indices() {
        if c == ' ' || c == '-' || c == '\n' {
            let to = if c == '-' { i + 1 } else { i };
            n += syllables(&verse[from..to]);
            from = i + 1;
            cuts.push((to, n));
        }
    }
    let all = n + syllables(&verse[from..]);
    let at = |s: usize| cuts.iter().find(|c| c.1 == s).map(|c| c.0);
    let cut = |places: Vec<usize>| {
        let mut out = vec![];
        let mut from = 0;
        for p in places.into_iter().chain(std::iter::once(verse.len())) {
            out.push(verse[from..p].trim());
            from = p;
        }
        out.join("\n")
    };
    if all.is_multiple_of(4) && matches!(all / 4, 8 | 11 | 12 | 14 | 15 | 17 | 19 | 21) {
        let q = all / 4;
        if let (Some(a), Some(b), Some(c)) = (at(q), at(2 * q), at(3 * q)) {
            return Some(cut(vec![a, b, c]));
        }
        if let Some(b) = at(2 * q) {
            return Some(cut(vec![b]));
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    fn reader() -> Reader {
        Reader::new("haya bhakti bhajana kare mora gati mati jaya sevana vande gopala anna malina mana haile nahe kohe tore boli kore nadera hoite nama".split(' ').map(String::from).collect())
    }
    fn one(text: &str) -> Found {
        let v = reader().read(text);
        assert_eq!(v.len(), 1, "{v:#?}");
        v.into_iter().next().unwrap()
    }

    /// As it is in the Ślokāmṛtam: reference, word for word and translation, all in one paragraph.
    /// The books made of verses give its name to what goes with each one: nothing else is taken.
    #[test]
    fn a_verse_with_everything_named() {
        let text = "### Śrī Nityānanda Prabhu (1)\n\n::: verse BRS 1.2.101\nśruti-smṛti-purāṇādi-\npañcarātra-vidhiṁ vinā\n:::\n\n<small>Brahma-yāmala 4 · SGG p. 9</small>\n\n*Synonyms.* śruti — the Vedas; smṛti — the corollaries; vinā — without.\n\n**Translation.** Devotion that is not as the *Vedas* say is only a disturbance.\n\n### Śrī Nityānanda Prabhu (2)\n\n::: verse 2\nnityānanda namas tubhyaṁ premānanda-pradāyine\n:::\n\nWhat the book says of both, and it is no translation of this one.";
        let l = reader().read(text);
        assert_eq!(l.len(), 2, "{l:#?}");
        assert_eq!((l[0].cite.as_ref().unwrap().shown(), l[0].more.iter().map(Cite::shown).collect::<Vec<_>>()), ("BRS 1.2.101".to_string(), vec!["Brahma-yāmala 4".to_string()]));
        assert_eq!(l[0].synonyms.as_deref(), Some("śruti — the Vedas; smṛti — the corollaries; vinā — without."));
        assert_eq!(l[0].translation.as_deref(), Some("Devotion that is not as the Vedas say is only a disturbance."));
        assert_eq!((&l[1].cite, &l[1].translation), (&None, &None));
    }

    /// A book of songs is of songs: neither its Bengali («he», «more») is English, nor it needs to have the signs.
    #[test]
    fn the_songs_of_a_book_of_songs() {
        let bengali = "::: verse 1\nkali-kukkura-kadana jadi chāo he\nśrī śachī-nandana gāo he\n:::\n\n**Translation.** Oh mind, sing the holy name.\n";
        assert_eq!(reader().read(bengali).iter().map(|x| x.verse.as_str()).collect::<Vec<_>>(), ["kali-kukkura-kadana jadi chāo he\nśrī śachī-nandana gāo he"]);
        let typed = "::: verse 1\nsri-gaura-suvani-supracaram divyam\n:::\n\n*Synonyms.* divyam—transcendental.\n\n**Translation.** who preached the message of Lord Caitanya.\n\n::: verse 2\nsri-sri-hari-namnam dataram\n:::\n";
        let l = reader().read(typed);
        assert_eq!(l.iter().map(|x| x.verse.as_str()).collect::<Vec<_>>(), ["sri-gaura-suvani-supracaram divyam", "sri-sri-hari-namnam dataram"]);
        assert_eq!(l[0].translation.as_deref(), Some("who preached the message of Lord Caitanya."));
        assert!(reader().read("::: verse 1\nsri-gaura-suvani-supracaram divyam\n:::\n").is_empty());
    }

    #[test]
    fn a_verse_with_all_its_parts() {
        let v = one("GAURA-TATTVA O my merciful Lord\n\nvande śrī-kṛṣṇa-caitanyaṁ kṛṣṇa-bhāvāmṛtaṁ hi yaḥ āsvādyāsvādayan bhaktān prema-dīkṣām aśikṣayat CC Antya 16.1 vande--I offer my respectful obeisances; śrī-kṛṣṇa-caitanyam--unto Lord Śrī Caitanya Mahāprabhu; kṛṣṇa-bhāva-amṛtam--the nectar of ecstatic love of Kṛṣṇa; aśikṣayat--instructed.\n\nLet me offer my respectful obeisances unto Śrī Caitanya Mahāprabhu, who personally tasted the nectar of ecstatic love for Kṛṣṇa.\n\nŚRĪ ŚLOKĀMṚTAM - SAMBANDHA");
        assert_eq!(v.verse, "vande śrī-kṛṣṇa-caitanyaṁ kṛṣṇa-bhāvāmṛtaṁ hi yaḥ āsvādyāsvādayan bhaktān prema-dīkṣām aśikṣayat");
        assert_eq!(v.cite.unwrap().shown(), "CC Antya 16.1");
        assert_eq!(v.synonyms.unwrap(), "vande — I offer my respectful obeisances; śrī-kṛṣṇa-caitanyam — unto Lord Śrī Caitanya Mahāprabhu; kṛṣṇa-bhāva-amṛtam — the nectar of ecstatic love of Kṛṣṇa; aśikṣayat — instructed.");
        assert_eq!(v.translation.unwrap(), "Let me offer my respectful obeisances unto Śrī Caitanya Mahāprabhu, who personally tasted the nectar of ecstatic love for Kṛṣṇa.");
    }

    /// Its last words have no signs, and it has few words with hyphens (Whisper: «ananda lila maya»).
    #[test]
    fn compounds_and_plain_words() {
        let v = one("One should pray:\n\nānanda-līlā-maya-vigrahāya hemābha-divya-cchavi-sundarāya tasmai mahā-prema-rasa-pradāya caitanya-candrāya namo namas te (Caitanya Candrāmṛta, Śrī Prabodhānanda Sarasvatī)\n\nO Caitanya-candra, I offer You obeisances again and again.");
        assert!(v.verse.starts_with("ānanda-līlā-maya-vigrahāya") && v.verse.ends_with("namo namas te"), "{}", v.verse);
        assert_eq!(v.cite.unwrap().shown(), "Caitanya-candrāmṛta");
        assert_eq!(v.translation.as_deref(), Some("O Caitanya-candra, I offer You obeisances again and again."));
        assert_eq!(in_lines(&v.verse).unwrap().lines().count(), 4);
    }

    #[test]
    fn the_reference_and_the_author_are_not_the_verse() {
        let v = one("Devotion to Gaurāṅga bestows devotion to Śrī Rādhā yathā yathā gaura-padāravinde vindeta bhaktiṁ kṛta-puṇya-rāśiḥ tathā tathotsarpati hṛdy akasmād rādhā-padāmbhoja-sudhāmbu-rāśiḥ Caitanya-candrāmṛta (88), Śrī Prabodhānanda Sarasvatī yathā yathā – to the extent; gaura – of the golden Lord; vindeta – one experiences; rāśiḥ – the ocean of nectar.\n\nTo the extent that a pious soul attains pure devotion to Gaurāṅga, to that extent the ocean of love floods his heart. **");
        assert!(v.verse.starts_with("yathā yathā gaura") && v.verse.ends_with("sudhāmbu-rāśiḥ"), "{}", v.verse);
        assert_eq!(v.cite.unwrap().shown(), "Caitanya-candrāmṛta 88");
        assert!(v.synonyms.unwrap().starts_with("yathā yathā — to the extent; gaura — of the golden Lord"));
        assert!(v.translation.unwrap().ends_with("floods his heart."));
    }

    #[test]
    fn the_mantras_of_the_worship() {
        let text = "· idaṁ ācamanīyaṁ aiṁ gurave namaḥ - discharge water into the throw-out pot · eṣaḥ madhuparkaḥ aiṁ gurave namaḥ - offer madhuparka into the snāna-pātra";
        let v = reader().read(text);
        assert_eq!(v.iter().map(|x| x.verse.as_str()).collect::<Vec<_>>(), ["idaṁ ācamanīyaṁ aiṁ gurave namaḥ", "eṣaḥ madhuparkaḥ aiṁ gurave namaḥ"]);
        assert_eq!(v[0].translation.as_deref(), Some("discharge water into the throw-out pot"));
        // (the word before it is of the sentence that ends there)
        let v = reader().read("offer it into the snāna-pātra idaṁ snānīyaṁ aiṁ gurave namaḥ Offer water. (6) eṣa gandhaḥ aiṁ gurave namaḥ");
        assert_eq!(v.iter().map(|x| x.verse.as_str()).collect::<Vec<_>>(), ["idaṁ snānīyaṁ aiṁ gurave namaḥ", "eṣa gandhaḥ aiṁ gurave namaḥ"]);
    }

    #[test]
    fn a_song_by_its_stanzas() {
        let text = "Bengali Songs Śrī Guru-Paramparā Śrīla Bhaktisiddhānta Sarasvatī Gosvāmī Prabhupāda kṛṣṇa hoite catur-mukha, hoy kṛṣṇa-sevonmukha, brahmā hoite nāradera mati nārada hoite vyāsa, madhva kohe vyāsa-dāsa, pūrṇaprajña padmanābha gati (1)\n\nIn the beginning of creation Śrī Kṛṣṇa spoke the science of devotional service to four-faced Lord Brahmā. nṛhari mādhava-baṁśe, akṣobhya paramahaṁse, śiṣya boli aṅgīkāra kore akṣobhyera śiṣya jaya-tīrtha nāme paricaya, tāra dāsye jñānasindhu tore (2)\n\nFollowing in the line of Madhvācārya were Nṛhari Tīrtha and Mādhava Tīrtha.";
        let v = reader().read(text);
        assert_eq!(v.len(), 2, "{v:#?}");
        assert!(v[0].verse.starts_with("kṛṣṇa hoite") && v[0].verse.ends_with("padmanābha gati"), "{}", v[0].verse);
        assert!(v[0].translation.as_deref().unwrap_or("-").starts_with("In the beginning of creation"), "{v:#?}");
        assert!(v[1].verse.starts_with("nṛhari mādhava") && v[1].translation.as_deref().unwrap().starts_with("Following in the line"));
    }

    #[test]
    fn a_verse_in_short_lines() {
        let v = one("The prayer is this.\n\nnamo mahā-vadānyāya\nkṛṣṇa-prema-pradāya te\nkṛṣṇāya kṛṣṇa-caitanya-\nnāmne gaura-tviṣe namaḥ\n\nO most munificent incarnation! I offer my obeisances unto You.");
        assert_eq!(v.verse.lines().count(), 4, "{}", v.verse);
        assert!(v.verse.starts_with("namo mahā-vadānyāya"));
        let v = one("ajñāna-timirāndhasya\n\njñānāñjana-śalākayā\n\ncakṣur unmīlitaṁ yena\n\ntasmai śrī-gurave namaḥ\n\nI was born in the darkest ignorance, and my guru opened my eyes with the torch of knowledge.");
        assert_eq!(v.verse.lines().count(), 4, "{}", v.verse);
        assert!(v.translation.unwrap().starts_with("I was born"));
    }

    #[test]
    fn the_reference_before_it() {
        let v = one("Śrī Caitanya-caritāmṛta (Antya-līlā 6.278) confirms this:\n\nviṣayīra anna khāile malina haya mana malina mana haile nahe kṛṣṇera smaraṇa [Śrī Caitanya Mahāprabhu said:] When one eats food offered by a materialistic man, one’s mind becomes contaminated.");
        assert_eq!(v.cite.unwrap().shown(), "CC Antya 6.278");
        assert!(v.verse.ends_with("smaraṇa"), "{}", v.verse);
    }

    #[test]
    fn what_is_no_verse() {
        let r = reader();
        for text in [
            "bhaktyā vihīnā aparādha-lakṣaiḥ........................ 219 bhāla nā khāibe āra paribe",
            "brahma-gāyatrī, guru-mantra, guru-gāyatrī, gaura-mantra, gaura-gāyatrī, kṛṣṇamantra, kāma-gāyatrī, pañca-tattva,",
            "ajñāna-timirāndhasya\nānanda-līlā-maya-vigrahāya\nbhaktyā vihīnā aparādha\ngurave gauracandrāya\nnamo mahā-vadānyāya",
            "sarva-bhūteṣu yaḥ paśyed\nsarva-dharmān parityajya\nsarva-sādhana-mukhyā hi\nsarva-vedānta-sāraṁ hi",
            "dhana jana āra, kobitā-sundarī āmi vipra āmi śūdra āmi pitā vii dharma-vrata-tyāga-hutādi-sarva anarpita-carīṁ cirāt",
            "He went with Śrī Rūpa Gosvāmī and Śrī Sanātana Gosvāmī to Śrī Vṛndāvana-dhāma and Śrī Govardhana.",
        ] {
            assert!(r.read(text).is_empty(), "{text}: {:#?}", r.read(text));
        }
        let v = one("uṭhe--arises; hātī--an elephant; mātā--mad. The verse: śrī rūpa mañjarī, saṅge jābo kabe, rasa-sevā-śikṣā-tare tad-anugā ha’ye, rādhā-kuṇḍa-taṭe, rahibo harṣitāntare");
        assert!(v.verse.starts_with("śrī rūpa mañjarī"));
    }

    #[test]
    fn a_comment_is_no_translation() {
        let v = one("ādāna pradāna prīte, gūḍha ālāpana āhāra bhojana chaya saṅgera lakṣaṇa This verse describes the visible symptoms of the affection that nourishes devotion.");
        assert_eq!(v.translation, None);
        // …and what comes after a translation is not part of it
        let long = "It is said in many places of the books that this is so, and the ācāryas say it again and again. ".repeat(14);
        let v = one(&format!("dadāti pratigṛhṇāti guhyam ākhyāti pṛcchati bhuṅkte bhojayate caiva ṣaḍ-vidhaṁ prīti-lakṣaṇam Offering gifts and accepting them are the symptoms of love. {long}"));
        let tr = v.translation.unwrap();
        assert!(tr.starts_with("Offering gifts") && tr.ends_with("again.") && tr.len() < 800, "{tr}");
        assert!(v.comment.is_some());
    }

    #[test]
    fn languages_and_lines() {
        assert_eq!(lang_of("Ofrezco mis reverencias a los pies de loto de mi maestro, que me dio la luz"), "es");
        assert_eq!(lang_of("I offer my obeisances to the lotus feet of my master, who gave me the light"), "en");
        assert_eq!(
            in_lines("anyābhilāṣitā-śūnyaṁ jñāna-karmādy-anāvṛtam ānukūlyena kṛṣṇānu-śīlanaṁ bhaktir uttamā").unwrap(),
            "anyābhilāṣitā-śūnyaṁ\njñāna-karmādy-anāvṛtam\nānukūlyena kṛṣṇānu-\nśīlanaṁ bhaktir uttamā"
        );
        assert_eq!(in_lines("kṛṣṇa hoite catur-mukha, hoy kṛṣṇa-sevonmukha"), None);
    }
}
