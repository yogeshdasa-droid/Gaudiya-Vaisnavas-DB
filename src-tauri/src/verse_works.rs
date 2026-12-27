//! The other works of the library that number their verses, read whole (Whisper, 25-12-2026: «hacemos lo de otras obras que ya
//! tengo que también numeran sus versos»): the Stavāvalī, the Saṅkalpa-kalpavṛkṣa, the Vraja-rīti-cintāmaṇi… Each book has its
//! way: «Text 41» or «VERSE 41:», the verse, its word for word and its translation; or «its lines ||41||» and its translation;
//! or no numbers, and then the verses go in their order (the Rādhā-rasa-sudhā-nidhi, whose order is checked with the verses
//! that other books quote with their number).

use crate::verse_books::{in_english, paragraphs, Block, Spot};
use crate::verse_index::letters;
use crate::verse_read::{in_lines, syllables};
use regex::Regex;
use std::sync::LazyLock;

enum How {
    /// «Text 41», the verse, its word for word, its translation. `true`: with chapters, that begin again with 1
    Texts(bool),
    /// the same, in a book badly scanned: what cannot be read is left out
    Scanned,
    /// the same, in a book with several prayers: the letters of the title of each one, and its name («»: it is not read)
    Prayers(&'static [(&'static str, &'static str)]),
    /// «its lines ||41||» and its translation; the chapters, in their order
    Bars(&'static [&'static str]),
    /// «its lines (41)» and «its translation (41)»; two parts, that begin again with 1
    Brackets,
    /// verse, word for word and translation, one after another
    InOrder,
    /// a play: «Act One», «Scene 2», and in each one «Text 1», «Text 2»… of what is said and of its verses, that are the only ones read
    Acts,
    /// «TEXT 12», with chapters that begin again with 1, in a book that has only a piece of the work: what goes before the number of
    /// its chapters («2.»), and the first one that it has. In some of them the numbers were badly read: «TEXT IO», «TEXT II§»
    Cantos(&'static str, u32),
    /// a play with no scenes: «Act Two», and in it «Text 9 (a)», «Text 9 (b)»… of what is said around the verse 9
    Verses,
}

struct Book {
    /// letters of its title
    title: &'static str,
    work: &'static str,
    how: How,
}

const BOOKS: &[Book] = &[
    Book { title: "sankalpakalpavrksa", work: "Saṅkalpa-kalpavṛkṣa", how: How::Bars(&["1", "2", "3", "4", "5"]) },
    Book {
        title: "govindalilamrta",
        work: "Govinda-līlāmṛta",
        how: How::Bars(&["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "20", "21", "22", "23"]),
    },
    Book { title: "kathaupanishad", work: "Kaṭha Upaniṣad", how: How::Bars(&["1.1", "1.2", "1.3", "2.1", "2.2", "2.3"]) },
    // (its introduction and its end have numbers of their own)
    Book { title: "vishnusahasranama", work: "Viṣṇu-sahasranāma", how: How::Bars(&["", "·", ""]) },
    Book { title: "vilapakusumajali", work: "Vilāpa-kusumāñjali", how: How::Texts(false) },
    Book { title: "utkalikavallari", work: "Utkalikā-vallarī", how: How::Texts(false) },
    Book { title: "vrajaritic", work: "Vraja-rīti-cintāmaṇi", how: How::Texts(true) },
    Book { title: "lalitamadhava", work: "Lalita-mādhava", how: How::Acts },
    Book { title: "vidagdhamadhava", work: "Vidagdha-mādhava", how: How::Verses },
    // (the second title has in it all the letters of the third)
    Book { title: "thegloriesofgoloka", work: "Bṛhad-bhāgavatāmṛta", how: How::Cantos("2.", 5) },
    Book { title: "bhagavatamrtamcantopart", work: "Bṛhad-bhāgavatāmṛta", how: How::Cantos("2.", 1) },
    Book { title: "bhagavatamrtampart", work: "Bṛhad-bhāgavatāmṛta", how: How::Cantos("1.", 1) },
    Book { title: "gauraganoddesadipika", work: "Gaura-gaṇoddeśa-dīpikā", how: How::Scanned },
    Book { title: "radhakrishnaganoddesa", work: "Rādhā-kṛṣṇa-gaṇoddeśa-dīpikā", how: How::Brackets },
    Book { title: "vrajavilasastava", work: "Vraja-vilāsa-stava", how: How::Texts(false) },
    Book { title: "radharasasudhanidhi", work: "Rādhā-rasa-sudhā-nidhi", how: How::InOrder },
    Book {
        title: "stavavalipart",
        work: "Stavāvalī",
        how: How::Prayers(&[
            ("caitanyastakam", "Caitanyāṣṭaka (Stavāvalī)"),
            ("gaurangastavakalpa", "Gaurāṅga-stava-kalpataru"),
            ("manahsiksa", ""),
            ("govardhanasrayadasakam", "Govardhanāśraya-daśaka"),
            ("govardhanavasaprarthana", "Govardhana-vāsa-prārthanā-daśaka"),
            ("radhakundastakam", "Rādhā-kuṇḍāṣṭaka (Stavāvalī)"),
            ("premapurabhidha", "Prema-pūrābhidha-stotra"),
            ("granthakartuh", "Granthakartuḥ Prārthanā"),
            ("svaniyamadasakam", "Sva-niyama-daśaka"),
            ("radhikastottara", "Rādhikāṣṭottara-śata-nāma-stotra"),
            ("radhikastakam", "Rādhikāṣṭaka (Stavāvalī)"),
            ("premambhoja", "Premāmbhoja-maranda"),
            ("svasankalpaprakasa", "Sva-saṅkalpa-prakāśa-stotra"),
            ("ujjvalakusumakeli", "Ujjvala-kusuma-keli"),
            ("prarthanamrta", "Prārthanāmṛta-stotra"),
            ("navastakam", "Navāṣṭaka"),
            ("gopalarajastotra", "Gopāla-rāja-stotra"),
            ("madanagopalastotra", "Madana-gopāla-stotra"),
            ("visakhanandada", "Viśākhānandada-stotra"),
            ("mukundastakam", "Mukundāṣṭaka (Stavāvalī)"),
            ("utkanthadasakam", "Utkaṇṭhā-daśaka"),
            ("navayuvadvandva", "Nava-yuva-dvandva-didṛkṣāṣṭaka"),
            ("abhistaprarthana", "Abhīṣṭa-prārthanāṣṭaka"),
            ("dananirvartana", "Dāna-nirvartana-kuṇḍāṣṭaka"),
            ("prarthanasraya", "Prārthanāśraya-caturdaśaka"),
            ("abhistasucana", "Abhīṣṭa-sūcana"),
        ]),
    },
    Book {
        title: "stavamala",
        work: "Stava-mālā",
        how: How::Prayers(&[
            ("anandacandrika", "Ānanda-candrikā-stotra"),
            ("tennamesofradha", "Ānanda-candrikā-stotra"),
            ("108names", "Prema-sudhā-sattra"),
            ("premasudhasat", "Prema-sudhā-sattra"),
            ("prayersproclaiming", "Prema-sudhā-sattra"),
            ("radhastaka", "Rādhāṣṭaka (Stava-mālā)"),
            ("prarthanapaddhat", "Prārthanā-paddhati"),
            ("catupuspanjali", "Cāṭu-puṣpāñjali"),
            ("gandharvaprarthan", "Gāndharvā-prārthanāṣṭaka"),
        ]),
    },
];

/// A verse with its number, and where it and what goes with it begin and end in the whole text of the book.
#[derive(Debug, Default, Clone)]
pub struct Numbered {
    pub reference: String,
    pub at: usize,
    pub verse_to: usize,
    pub verse: String,
    pub synonyms: Option<String>,
    pub translation: Option<String>,
    pub comment: Option<(usize, usize)>,
}

/// «Text 41», «VERSES 20-21:», «**Text** 48»; and, in the middle of a line, «*VERSE 1:*»
static LABEL: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?m)(?:^[#*>\s]*(?:<small>)?[*]*(?:TEXTS?|Texts?|VERSES?|Verses?)[*]*\s+[*]*|\bVERSES?\s+)(\d{1,3})(?:\s*(?:[-–—]+|and)\s*(\d{1,3}))?[*]*(?:\s*:[*]*|\s|$)").unwrap()
});
static BARS: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"\|\|?\s?(\d{1,3})(?:\s?[-–]\s?(\d{1,3}))?\s?(?:\|\|?|$)").unwrap());
/// What begins the commentary: «**Stavāmṛta Kaṇā Vyākhyā:**», «**Explanations:**», «**Notes:**»
static COMMENTARY: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^(?:Commentary|COMMENTARY|Explanations?|Notes?|Purport|PURPORT|DIG-DARŚINĪ-ṬĪKĀ)\s*:|^[\p{L} -]{0,30}V[yv]ā?khy[āa]\b").unwrap());
static COMMENTARY_LABEL: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"^(?:<small>)?[#*_\s]*(?:Commentary|COMMENTARY|Explanations?|Notes?|Purport|PURPORT|DIG-DARŚINĪ-ṬĪKĀ|[\p{L}* -]{0,34}V[yv]ā?khy[āa])[*_\s]*:?[*_\s]*").unwrap());
static FENCE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r":{3}(?: ?verse[^\n]*)?|</?small>|[¹²³⁴⁵⁶⁷⁸⁹⁰]+").unwrap());
/// «## p. 76», «A Lamp to See the Associates of Lord Caitanya 69»
static PAGE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^(?:p{1,2}\. ?\d+(?:[–-]\d+)?|\d{1,3}|(?:\d{1,3}\s+)?A\s+Lamp\s+to\s+See\b.{0,60})$").unwrap());

pub fn is_one(title: &str) -> bool {
    book(title).is_some()
}

/// One of the works that are read here.
pub fn has(work: &str) -> bool {
    BOOKS.iter().any(|b| match b.how {
        How::Prayers(names) => names.iter().any(|n| n.1 == work && !work.is_empty()),
        _ => b.work == work,
    })
}

/// A play: its verses are «3.2.4» (act, scene and text), or «5.2» in an act with no scenes; and other books, that count only the
/// verses, give them other numbers.
pub fn is_play(work: &str) -> bool {
    BOOKS.iter().any(|b| b.work == work && matches!(b.how, How::Acts))
}

/// One whose pages were read by a machine that made slips in many verses: how another book writes them goes before.
pub fn is_scanned(title: &str) -> bool {
    let t = letters(title);
    book(title).is_some_and(|b| matches!(b.how, How::Cantos(..))) && (t.contains("thesearchofgopakumara") || t.contains("thegloriesofgoloka"))
}

fn book(title: &str) -> Option<&'static Book> {
    let t = letters(title);
    BOOKS.iter().find(|b| t.contains(b.title))
}

/// The words of a paragraph without the marks of the text, nor the number of a page in the middle of it.
fn bare(s: &str) -> String {
    let s = FENCE.replace_all(s, " ");
    let s = s.replace(['*', '_', '#', '>'], "");
    let s: String = s.chars().filter(|c| !matches!(c, '\u{30d}' | '\u{331}' | '\u{951}' | '\u{952}')).collect();
    looks(&s).split('\n').map(|l| l.split_whitespace().collect::<Vec<_>>().join(" ")).filter(|l| !l.is_empty() && !PAGE.is_match(l)).collect::<Vec<_>>().join("\n")
}

/// The letters that a scanned book has in the place of others that look like them: «vrkşāh», «sphațikā», «pańkaja».
fn looks(s: &str) -> String {
    if !s.contains(['ş', 'ș', 'ţ', 'ț', 'ņ', 'ń', 'ň', 'ä', 'ŗ', '¶', 'ß', 'Ḥ']) {
        return s.to_string();
    }
    let mut out = String::with_capacity(s.len());
    let mut before = ' ';
    for c in s.replace("ßṚ", "Ḷ").replace("ßṛ", "ḷ").chars() {
        let c = match c {
            'ş' | 'ș' => 'ṣ',
            'ţ' | 'ț' => 'ṭ',
            'ņ' => 'ṇ',
            'ń' | 'ň' => 'ṅ',
            'ä' => 'ā',
            'ŗ' => 'ṛ',
            '¶' => 'ū',
            'ß' => 'ṁ',
            'Ḥ' if before.is_lowercase() => 'ḥ',
            c => c,
        };
        out.push(c);
        before = c;
    }
    out.replace("nṇ", "ṇ").replace("ṇn", "ṇ").replace("iī", "ī").replace("uū", "ū").replace("üū", "ū").replace("aā", "ā")
}

/// Where the word for word begins in a paragraph, if it has it: «sapta - seven; ahaṁ - days; …». Before it there may be the verse.
fn gloss_at(s: &str) -> Option<usize> {
    let pieces: Vec<&str> = s.split(';').collect();
    if pieces.len() < 3 {
        return None;
    }
    let dash = |p: &str| {
        let i = p.rfind(['—', '–', '=']).or_else(|| p.rfind("- ")).or_else(|| p.rfind(" -")).or_else(|| p.rfind('-'))?;
        let (a, b) = (&p[..i], p[i..].trim_start_matches(['—', '–', '=', '-', ' ']));
        (a.chars().any(char::is_alphabetic) && b.chars().next().is_some_and(|c| c.is_alphabetic() || c == '(')).then_some(i)
    };
    let with = pieces.iter().filter(|p| dash(p).is_some()).count();
    if with * 10 < pieces.len() * 6 {
        return None;
    }
    // (the verse, in the same paragraph; or the word for word goes on from the page before)
    let Some(i) = dash(pieces[0]) else { return Some(0) };
    let word = pieces[0][..i].trim_end().rfind([' ', '\n']).map_or(0, |k| k + 1);
    if syllables(&pieces[0][..word]) >= 14 { Some(word) } else { Some(0) }
}

/// «sapta - seven; ahaṁ-days» → «sapta — seven; ahaṁ — days», as in «Versos»
fn synonyms(s: &str) -> Option<String> {
    let mut out: Vec<String> = vec![];
    for p in s.split(';').map(|p| p.split_whitespace().collect::<Vec<_>>().join(" ")).filter(|p| !p.is_empty()) {
        let cut = p.find(" - ").map(|i| (i, i + 3)).or_else(|| p.find('—').map(|i| (i, i + 3))).or_else(|| p.find('–').map(|i| (i, i + 3))).or_else(|| p.find(" = ").map(|i| (i, i + 3)));
        let cut = cut.or_else(|| p.find("- ").map(|i| (i, i + 2))).or_else(|| p.find(" -").map(|i| (i, i + 2))).or_else(|| p.rfind('-').map(|i| (i, i + 1)));
        match cut {
            Some((a, b)) if !p[b..].trim().is_empty() && !p[..a].trim().is_empty() => out.push(format!("{} — {}", p[..a].trim(), p[b..].trim_start_matches(['—', '–', '-', ' ']).trim())),
            _ => out.push(p),
        }
    }
    (out.len() >= 3).then(|| out.join("; ").trim_end_matches('.').to_string())
}

static UVACA: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^(?:[\p{Ll}\p{M}'’-]+ ){0,3}[\p{Ll}\p{M}'’-]*(?:[uo]vāca|ūcuḥ|ūcatuḥ)\s?[—–:|-]*\s+").unwrap());

/// The lines of a verse as they are in the other books: in small letters, without its number, four lines if it has the
/// syllables of one.
fn lines_of(ps: &[String]) -> String {
    let mut s = String::new();
    for l in ps.iter().flat_map(|p| p.split(['\n', '|'])).map(str::trim).filter(|l| l.chars().any(char::is_alphabetic) && !in_english(l)) {
        // (a compound that goes on in the next line)
        if !s.is_empty() {
            s.push(if s.ends_with('-') { '\u{1}' } else { '\n' });
        }
        s.push_str(l);
    }
    let up = s.chars().filter(|c| c.is_uppercase()).count();
    if up * 2 > s.chars().filter(|c| c.is_alphabetic()).count() {
        s = s.to_lowercase();
    }
    let s = s.replace("- ", "-");
    let one = s.replace('\u{1}', "").replace('\n', " ");
    // («śrī-parīkṣid uvāca—», who says it, is not of its syllables)
    let (who, rest) = one.split_at(UVACA.find(&one).map_or(0, |m| m.end()));
    let who = who.trim_end_matches([' ', '—', '–', '-', ':', '|']).to_string();
    let one = in_lines(rest).or_else(|| uneven(rest)).map(|l| if who.is_empty() { l } else { format!("{who}\n{l}") });
    let s = one.unwrap_or_else(|| s.replace('\u{1}', "\n"));
    s.trim_matches(|c: char| !c.is_alphabetic() && c != '\'' && c != '’' && c != '-').trim_end_matches('-').to_string()
}

/// The four lines of a verse whose second and fourth have a syllable more («puṣpitāgrā», «viyoginī»); or its two halves.
fn uneven(s: &str) -> Option<String> {
    let mut cuts: Vec<(usize, usize)> = vec![];
    let (mut n, mut from) = (0, 0);
    for (i, c) in s.char_indices().filter(|(_, c)| matches!(c, ' ' | '-')) {
        let to = if c == '-' { i + 1 } else { i };
        n += syllables(&s[from..to]);
        from = i + 1;
        cuts.push((to, n));
    }
    let all = n + syllables(&s[from..]);
    let at = |n: usize| cuts.iter().find(|c| c.1 == n).map(|c| c.0);
    let piece = |a: usize, b: usize| s[a..b].trim().to_string();
    if !(40..=84).contains(&all) || !all.is_multiple_of(2) {
        return None;
    }
    let half = at(all / 2)?;
    if all % 4 == 2 && all <= 54 {
        let short = all / 4;
        if let (Some(a), Some(b)) = (at(short), at(all / 2 + short)) {
            return Some([piece(0, a), piece(a, half), piece(half, b), piece(b, s.len())].join("\n"));
        }
    }
    Some([piece(0, half), piece(half, s.len())].join("\n"))
}

/// A translation ends where its sentence ends.
fn ends(s: &str) -> bool {
    s.trim_end().ends_with(['.', '!', '?', '”', '"', ')', ']', '’', '\''])
}

#[derive(Clone)]
struct Part {
    from: usize,
    to: usize,
    s: String,
    /// «## …»: in some books, the first line of a translation
    head: bool,
}

/// «ITI VIŚĀKHĀ … ŚRĪ KṚṢṆAḤ PUNAḤ PRĀHA-»: who says the next verse
static SPEAKS: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?is)^.*\b(?:uvāca|prāha|āha|[uū]cuḥ)\s*[-–:]+\s*").unwrap());

/// In capitals: so are the verses in some books.
fn capitals(s: &str) -> bool {
    let (up, l) = (s.chars().filter(|c| c.is_uppercase()).count(), s.chars().filter(|c| c.is_alphabetic()).count());
    up * 10 > l * 8 && l > 2 && !s.ends_with(':') && !in_english(s)
}

/// A verse without what is said in English after it, in its paragraph: «… prasīda (Having pleased Vṛndā-devī, she now prays…)».
fn without_aside(mut p: String) -> String {
    if let Some(i) = p.find(" (").filter(|&i| p[i..].find(')').is_none_or(|to| i + to + 3 >= p.len()) && in_english(&p[i + 2..]) && !in_english(&p[..i]) && syllables(&p[..i]) >= 30) {
        p.truncate(i);
    }
    p
}

/// The paragraphs of a verse and of what goes with it, without the numbers of the pages nor the title that each page repeats.
fn parts(all: &str, from: usize, to: usize, running: &str) -> Vec<Part> {
    paragraphs(&all[from..to], from)
        .into_iter()
        .filter(|&(a, b)| !(all[a..b].starts_with("<small>") && all[a..b].chars().nth(7).is_some_and(|c| c.is_numeric())))
        .map(|(from, to)| Part { from, to, s: without_aside(bare(&all[from..to])), head: all[from..to].starts_with('#') })
        .filter(|p| !p.s.is_empty() && !PAGE.is_match(&p.s) && (running.is_empty() || p.s.len() > 80 || !letters(&p.s).contains(running)))
        .collect()
}

/// Verse, word for word, translation and commentary, of the paragraphs of a verse.
fn unit(all: &str, ps: &[Part]) -> Option<Numbered> {
    let gloss = ps.iter().take(14).enumerate().find_map(|(i, p)| gloss_at(&p.s).map(|at| (i, at)));
    let (mut verse, mut syn): (Vec<String>, Vec<&str>) = (vec![], vec![]);
    let mut k;
    if let Some((i, at)) = gloss {
        verse.extend(ps[..i].iter().map(|p| p.s.clone()));
        if at > 0 {
            verse.push(ps[i].s[..at].to_string());
        }
        syn.push(&ps[i].s[at..]);
        k = i + 1;
        // (the word for word goes on in the next page)
        while k < ps.len() && k < i + 6 && gloss_at(&ps[k].s) == Some(0) {
            syn.push(&ps[k].s);
            k += 1;
        }
    } else {
        k = ps.iter().position(|p| in_english(&p.s)).unwrap_or(ps.len());
        verse.extend(ps[..k].iter().map(|p| p.s.clone()));
    }
    // («(śrī-rādhā-…)», «atha …:» and what is said in English before it is not of the verse)
    verse.retain(|p| !in_english(p) && !(p.starts_with('(') && p.ends_with(')')) && !p.ends_with(':') && syllables(p) >= 3);
    if verse.iter().any(|p| capitals(p) && syllables(p) >= 14) {
        verse.retain(|p| capitals(p));
    }
    if verse.is_empty() || k == 0 {
        return None;
    }
    let mut out = Numbered { at: ps[0].from, verse_to: ps[k - 1].to, verse: lines_of(&verse), ..Numbered::default() };
    if syllables(&out.verse) < 14 || out.verse.len() > 700 {
        return None;
    }
    out.synonyms = synonyms(&syn.join(" "));
    let heads = ps[k..].iter().position(|p| COMMENTARY.is_match(&p.s)).map(|i| k + i);
    // (a note, or the end of the page before, between the verse and its translation)
    if let Some(h) = heads {
        k = (k..h).find(|&i| ps[i].head && !ps[i].s.ends_with(':') && in_english(&ps[i].s)).unwrap_or(k);
    }
    let mut said: Vec<&str> = vec![];
    let mut end = k;
    while end < heads.unwrap_or(ps.len()) && end < k + 12 {
        let p = &ps[end].s;
        // («ŚRĪ RĀDHĀ'S COOLING LOTUS-FEET:» is the title of the commentary)
        let title = p.ends_with(':') && p.chars().filter(|c| c.is_uppercase()).count() * 2 > p.chars().filter(|c| c.is_alphabetic()).count();
        if title || !said.is_empty() && heads.is_none() && ends(said[said.len() - 1]) {
            break;
        }
        said.push(p);
        end += 1;
    }
    let t = said.join(" ").split_whitespace().collect::<Vec<_>>().join(" ");
    // (one that begins in the middle of a sentence is a piece of something else)
    let whole = !t.starts_with(char::is_lowercase);
    out.translation = (whole && in_english(&t) && t.len() < 3000).then_some(t);
    if out.translation.is_some() {
        let from = heads.unwrap_or(end);
        // (what is said of it, without the word «Commentary:»)
        if let Some(p) = ps.get(from) {
            let label = if heads.is_some() { COMMENTARY_LABEL.find(&all[p.from..p.to]).map_or(0, |m| m.end()) } else { 0 };
            let (at, to) = (p.from + label, ps[ps.len() - 1].to);
            out.comment = (to > at + 60).then_some((at, to));
        }
    }
    Some(out)
}

/// The verses of a book, with their references. `known`: the verses that other books quote with their number.
pub fn read(title: &str, all: &str) -> Vec<Numbered> {
    let Some(b) = book(title) else { return vec![] };
    let mut out = match b.how {
        How::Texts(chapters) => texts(all, b.work, chapters, &[]),
        How::Cantos(before, first) => {
            let marks = canto_marks(all);
            let mut out = numbered(&without_noise(all, &marks), &marks, b.work, true, &[]);
            for v in &mut out {
                v.verse = without_slips(&v.verse);
                if let Some((c, n)) = v.reference.rsplit(' ').next().and_then(|r| r.split_once('.')) {
                    let c = c.parse::<u32>().unwrap_or(1) - 1 + first;
                    v.reference = format!("{} {before}{c}.{n}", b.work);
                }
            }
            out
        }
        How::Scanned => texts(all, b.work, false, &[]).into_iter().filter_map(legible).collect(),
        How::Prayers(names) => {
            // (some prayers have no numbers: the way that reads more of each one)
            let mut out = texts(all, b.work, true, names);
            let count = |l: &[Numbered], name: &str| l.iter().filter(|v| v.reference.starts_with(&format!("{name} "))).count();
            let other = prayers_in_order(all, names);
            for name in names.iter().map(|n| n.1).filter(|n| !n.is_empty()).collect::<std::collections::BTreeSet<_>>() {
                if count(&other, name) > count(&out, name) {
                    out.retain(|v| !v.reference.starts_with(&format!("{name} ")));
                    out.extend(other.iter().filter(|v| v.reference.starts_with(&format!("{name} "))).cloned());
                }
            }
            out.sort_by_key(|v| v.at);
            out
        }
        How::Bars(chapters) => bars(all, b.work, chapters),
        How::Brackets => brackets(all, b.work),
        How::InOrder => in_order(all, (0, all.len()), b.work),
        // (the few texts that the book gives the same number are of the same page: their number is good for both)
        How::Acts => return acts(all, b.work, false),
        How::Verses => one_each(acts(all, b.work, true)),
    };
    // (the same number twice: it is not known which one is the verse)
    let mut seen = std::collections::HashMap::new();
    for v in &out {
        *seen.entry(v.reference.clone()).or_insert(0) += 1;
    }
    out.retain(|v| seen[&v.reference] == 1);
    out
}

/// Of a verse badly scanned: nothing, if there are signs in it that are no letters; its translation without the end of the word for
/// word before it; and no word for word, whose words cannot be trusted.
fn legible(mut v: Numbered) -> Option<Numbered> {
    static HEAD: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?:\d{1,3}\s+)?Śrī Gaura-gaṇoddeśa-dīpikā(?:\s+\d{1,3})?|[`@~{}|\\]").unwrap());
    static WORD: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"[\p{L})]\s?—\s?[\p{L}(][^;—]*").unwrap());
    let s = HEAD.replace_all(&v.verse, "").trim().to_string();
    // (the mark of a verse, in the text that the workshop of books leaves)
    let s = s.lines().filter(|l| l.trim() != "verse").collect::<Vec<_>>().join("\n");
    if s.contains(|c: char| c.is_ascii_digit() || matches!(c, '@' | '~' | '*' | '/' | '«' | '»' | '$' | ';' | '^' | '£')) || in_english(&s) || syllables(&s) < 14 {
        return None;
    }
    v.verse = lines_of(&[s.to_lowercase()]);
    v.translation = v.translation.and_then(|t| {
        let t = HEAD.replace_all(&t, " ").to_string();
        let from = match WORD.find_iter(&t).last().filter(|m| t[..m.end()].contains(';') || t[m.end()..].starts_with(';')) {
            Some(m) => m.start() + t[m.start()..].find(". ")? + 2,
            None => 0,
        };
        let t = t[from..].trim_start_matches(|c: char| !c.is_alphabetic() && c != '“' && c != '"').split_whitespace().collect::<Vec<_>>().join(" ");
        (in_english(&t) && t.starts_with(|c: char| c.is_uppercase() || !c.is_alphabetic())).then_some(t)
    });
    (v.synonyms, v.comment) = (None, None);
    v.translation.is_some().then_some(v)
}

fn range(m: &regex::Captures) -> (u32, u32) {
    let a: u32 = m[1].parse().unwrap_or(0);
    let b = m.get(2).and_then(|b| b.as_str().parse().ok()).unwrap_or(a);
    (a, if b > a && b < a + 12 { b } else { a })
}

fn reference(work: &str, chapter: &str, (a, b): (u32, u32)) -> String {
    let dot = if chapter.is_empty() { "" } else { "." };
    if b > a { format!("{work} {chapter}{dot}{a}-{b}") } else { format!("{work} {chapter}{dot}{a}") }
}

fn texts(all: &str, work: &str, chapters: bool, names: &[(&str, &str)]) -> Vec<Numbered> {
    let mut marks: Vec<(usize, usize, (u32, u32))> = LABEL.captures_iter(all).map(|m| (m.get(0).unwrap().start(), m.get(0).unwrap().end(), range(&m))).collect();
    // («Text 3» twice, and then «Text 5»)
    for i in 2..marks.len() {
        if marks[i - 1].2 == marks[i - 2].2 && marks[i].2.0 == marks[i - 1].2.0 + 2 {
            let n = marks[i - 1].2.1 + 1;
            marks[i - 1].2 = (n, n);
        }
    }
    numbered(all, &marks, work, chapters, names)
}

/// Where each number of a book by chapters is, and which one it is. The ones badly read («IO», «II§», «12.7») are what they look
/// like, when they come after the one before; and the table of the contents («1–24») has none.
fn canto_marks(all: &str) -> Vec<(usize, usize, (u32, u32))> {
    static LABEL: LazyLock<Regex> = LazyLock::new(|| {
        Regex::new(r"(?m)^[#*>\s]*(?:TEXTS?|VERSES?)\s+([0-9IlOo§.]{1,5})(?:\s*[-–—]+\s*([0-9IlOo§.]{1,5}))?[*]*(?:[ :][^\n]{0,40})?$").unwrap()
    });
    let number = |s: &str| {
        let s: String = s.chars().filter_map(|c| match c { 'I' | 'l' => Some('1'), 'O' | 'o' => Some('0'), '§' => Some('5'), '.' => None, c => Some(c) }).collect();
        s.parse::<u32>().unwrap_or(0)
    };
    let found: Vec<(usize, usize, u32, u32)> = LABEL
        .captures_iter(all)
        .map(|m| (m.get(0).unwrap().start(), m.get(0).unwrap().end(), number(&m[1]), m.get(2).map_or(0, |b| number(b.as_str()))))
        .filter(|m| !(m.3 > m.2 + 12 && m.3 < 300))
        .collect();
    let mut out: Vec<(usize, usize, (u32, u32))> = vec![];
    let mut last = 0;
    for (i, &(start, end, n, to)) in found.iter().enumerate() {
        let next = found.get(i + 1).map_or(0, |m| m.2);
        let follows = n > last && n <= last + 12;
        let begins = (1..=3).contains(&n) && last > 20 && (n + 1..=n + 6).contains(&next);
        let n = if follows || begins {
            n
        } else if next == last + 2 {
            last + 1
        } else {
            continue;
        };
        let to = if to > n && to <= n + 12 { to } else { n };
        last = to;
        out.push((start, end, (n, to)));
    }
    out
}

/// The verses that are in the letters of India before their own lines, read by a machine that did not know them: «GGS GGTṇḍ-JH] SīTāī».
/// They are left blank, in the same places, from each number to the word for word of its verse.
fn without_noise(all: &str, marks: &[(usize, usize, (u32, u32))]) -> String {
    const SHORT: [&str; 26] = ["ca", "na", "tu", "hi", "te", "me", "vā", "sa", "tā", "sā", "mā", "ye", "ke", "no", "vo", "su", "kā", "yā", "vi", "ni", "ā", "ha", "u", "vai", "sā", "ko"];
    let noise = |l: &str| {
        let words: Vec<&str> = l.split([' ', '-']).filter(|w| !w.is_empty()).collect();
        let bad = |w: &&&str| {
            let w = w.trim_matches(|c: char| matches!(c, ',' | '.' | '’' | '\'' | '‘' | '“' | '”' | '"'));
            w.chars().any(|c| !(c.is_lowercase() && !matches!(c, 'f' | 'q' | 'w' | 'x' | 'z' | 'ē' | 'ō' | 'ã') || matches!(c, '’' | '\'' | '‘')))
                || w.chars().count() < 3 && !SHORT.contains(&w)
                || syllables(w) == 0
        };
        !l.starts_with(":::") && !words.is_empty() && words.iter().filter(bad).count() * 5 >= words.len() * 2
    };
    let mut out = String::with_capacity(all.len());
    let mut at = 0;
    for (i, m) in marks.iter().enumerate() {
        let stop = marks.get(i + 1).map_or(all.len(), |m| m.0);
        let glosses: Vec<usize> = paragraphs(&all[m.1..stop], m.1).into_iter().filter(|p| gloss_at(&bare(&all[p.0..p.1])).is_some()).map(|p| p.0).collect();
        let (Some(first), Some(&to)) = (glosses.first(), glosses.last()) else { continue };
        out.push_str(&all[at..m.1]);
        // (after the first one, only in the boxes of the verses whose number was not read)
        let mut boxed = false;
        for l in all[m.1..to].split_inclusive('\n') {
            boxed = if l.starts_with(":::") { l.contains("verse") } else { boxed };
            if (out.len() < *first || boxed) && noise(l.trim_end()) {
                out.push_str(&" ".repeat(l.trim_end_matches('\n').len()));
                out.push_str(if l.ends_with('\n') { "\n" } else { "" });
            } else {
                out.push_str(l);
            }
        }
        at = to;
    }
    out.push_str(&all[at..]);
    out
}

/// «viprāán gaṅgā-tāáṭe śśrotuṁ Śṛṇu»: a letter read twice, once with another sign.
fn without_slips(s: &str) -> String {
    let mut out = s.to_lowercase();
    for (a, b) in [("á", "ā"), ("à", "ā"), ("â", "ā"), ("í", "ī"), ("ì", "ī"), ("î", "ī"), ("ú", "ū"), ("ù", "ū"), ("û", "ū"), ("āā", "ā"), ("aā", "ā"), ("āa", "ā"), ("īī", "ī"), ("iī", "ī"), ("īi", "ī"), ("ūū", "ū"), ("uū", "ū"), ("ūu", "ū"), ("ssś", "ś"), ("sś", "ś"), ("śś", "ś"), ("ssr", "śr")] {
        out = out.replace(a, b);
    }
    out
}

/// «… gopīṣu nityam All glories to…»: the last line of a verse, that was left in the paragraph of its translation.
fn last_line_apart(all: &str, ps: Vec<Part>) -> Vec<Part> {
    let mut out = Vec::with_capacity(ps.len() + 1);
    let mut done = false;
    for p in ps {
        done |= gloss_at(&p.s).is_some();
        if !done && in_english(&p.s) {
            done = true;
            let cut = p.s.char_indices().zip(p.s.chars().skip(1)).find(|((_, a), b)| *a == ' ' && (b.is_ascii_uppercase() || matches!(b, '“' | '"' | '(' | '[' | '‘' | 'Ś')));
            if let Some(((i, _), _)) = cut.filter(|((i, _), _)| (7..=22).contains(&syllables(&p.s[..*i])) && !in_english(&p.s[..*i]) && p.s.starts_with(char::is_lowercase)) {
                let begins: String = p.s[i + 1..].chars().take(8).collect();
                let at = all[p.from..p.to].find(&begins).map_or(p.to, |k| p.from + k);
                out.push(Part { from: p.from, to: at, s: p.s[..i].to_string(), head: false });
                out.push(Part { from: at, to: p.to, s: p.s[i + 1..].to_string(), head: false });
                continue;
            }
        }
        out.push(p);
    }
    out
}

/// The verses after each one of those numbers.
fn numbered(all: &str, marks: &[(usize, usize, (u32, u32))], work: &str, chapters: bool, names: &[(&str, &str)]) -> Vec<Numbered> {
    let mut out = vec![];
    let (mut chapter, mut last) = (0, 0);
    let (mut name, mut key) = (work, "");
    let mut done = 0;
    for (i, &(start, from, n)) in marks.iter().enumerate() {
        if n.0 == 0 {
            continue;
        }
        if chapters && (last == 0 || n.0 < last && n.0 <= 3) {
            if names.is_empty() {
                chapter += 1;
            } else if let Some((k, found)) = title_before(&all[done..start], names) {
                (key, name) = (k, found);
            } else {
                name = "";
            }
        } else if n.0 < last || !chapters && n.0 > last + 12 {
            // (a number in the index of the book, or badly read)
            continue;
        }
        last = n.0;
        done = from;
        if name.is_empty() {
            continue;
        }
        let stop = marks.get(i + 1).map_or(all.len(), |m| m.0);
        let mut ps = last_line_apart(all, parts(all, from, stop, key));
        // (the title of the next prayer is after this verse)
        if marks.get(i + 1).is_some_and(|m| m.2.0 == 1) && !names.is_empty() {
            if let Some(k) = ps.iter().position(|p| p.s.len() < 160 && names.iter().any(|n| letters(&p.s).contains(n.0)) && !ends(&p.s)).filter(|&k| k > 1) {
                ps.truncate(k);
            }
        }
        let c = if chapter > 0 { chapter.to_string() } else { String::new() };
        if n.1 > n.0 {
            if let Some(l) = group(all, &ps, n) {
                for (x, mut v) in l {
                    v.reference = reference(name, &c, (x, x));
                    out.push(v);
                }
                continue;
            }
        }
        // («Text 5» that was not read: between the 4 and the 6 there is one verse more, and it is that one)
        let next = marks.get(i + 1).map_or(0, |m| m.2.0);
        let several = verses_in(&ps);
        let lost = next.saturating_sub(n.1.max(n.0) + 1) as usize;
        if several.len() > 1 && several.len() == lost + 1 {
            for (j, &a) in several.iter().enumerate() {
                let b = several.get(j + 1).copied().unwrap_or(ps.len());
                if let Some(mut v) = unit(all, &ps[a..b]) {
                    v.reference = reference(name, &c, if j == 0 { n } else { (n.1.max(n.0) + j as u32, 0) });
                    out.push(v);
                }
            }
        } else if let Some(mut v) = unit(all, &ps[..several.get(1).copied().unwrap_or(ps.len())]) {
            v.reference = reference(name, &c, n);
            out.push(v);
        }
    }
    out
}

/// The verses of a play: those that are apart in their lines. What is said in prose has its number too, and is not taken.
/// `pieces`: a play with no scenes, whose texts are in pieces («Text 9 (b)»).
fn acts(all: &str, work: &str, pieces: bool) -> Vec<Numbered> {
    // («Act To», «Act our»: their letters were lost in the book, and they are counted)
    static HEAD: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?m)^(?:(Act) \S{2,8}|Scene (\d)\b.{0,20}|Epilogue)$").unwrap());
    // («Act Four Venu-harana Theft of the Flute»: the «## Act Four» of the book comes before the end of the third)
    static NAMED: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?m)^(?:(Act) (?:[Oo]ne|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten)\b.{0,60}|## Epilogue(\d)?)$").unwrap());
    static LINES: LazyLock<Regex> = LazyLock::new(|| Regex::new(r":{3} ?verse[^\n]*\n([\s\S]+?)\n:{3}").unwrap());
    /// what is done in the middle of a verse: «(ity ardhokte)»
    static ASIDE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"\([^():]*\)").unwrap());
    static WHO: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^\p{L}+: ").unwrap());
    static ENDS: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^(?:Act [A-Z][a-z]+\. .{0,40}|Thus ends Act .{0,12})$").unwrap());
    // where each part begins: the act and its scene (the epilogue has no number)
    let mut act = 0;
    let mut heads: Vec<(usize, String)> = vec![];
    for m in (if pieces { &NAMED } else { &HEAD }).captures_iter(all) {
        let part = if m.get(1).is_some() {
            act += 1;
            act.to_string()
        } else {
            m.get(2).map_or(String::new(), |n| format!("{act}.{}", n.as_str()))
        };
        heads.push((m.get(0).unwrap().start(), part));
    }
    // (its number, and no more: after it there may be the «:::» of its verse)
    let mut marks: Vec<(usize, usize, u32)> = LABEL.captures_iter(all).map(|m| (m.get(0).unwrap().start(), m.get(1).unwrap().end(), range(&m).0)).collect();
    // («Text 67», «69», «69»: the first one is the 68)
    for i in 1..marks.len().saturating_sub(1) {
        if marks[i].2 == marks[i + 1].2 && marks[i].2 == marks[i - 1].2 + 2 {
            marks[i].2 -= 1;
        }
    }
    // («Text 30» between the 9 and the 10, «Text 9» between the 37 and the 39: a number that was badly read)
    if pieces {
        for i in 1..marks.len().saturating_sub(1) {
            let (a, n, b) = (marks[i - 1].2, marks[i].2, marks[i + 1].2);
            if n > 1 && (a..=a + 2).contains(&b) && !(a..=b).contains(&n) {
                marks[i].2 = if b == a + 2 { a + 1 } else { a };
            }
        }
    }
    let mut texts: Vec<(usize, usize, String)> = vec![];
    for (i, &(start, from, n)) in marks.iter().enumerate() {
        let Some((_, part)) = heads[..heads.partition_point(|h| h.0 <= start)].last() else { continue };
        let stop = marks.get(i + 1).map_or(all.len(), |m| m.0);
        let stop = heads.iter().map(|h| h.0).find(|h| (start..stop).contains(h)).unwrap_or(stop);
        // («### Text», that has lost its number)
        let stop = all[from..stop].find("\n### ").map_or(stop, |k| from + k);
        let reference = if part.is_empty() { work.to_string() } else { format!("{work} {part}.{n}") };
        // (a second verse, or prose in lines, after the translation of the first one)
        let mut from = from;
        while let Some(cut) = pieces.then(|| second(all, from, stop)).flatten() {
            texts.push((from, cut, reference.clone()));
            from = cut;
        }
        texts.push((from, stop, reference));
    }
    let mut out: Vec<Numbered> = vec![];
    // (the two lines of a text, that may be the half of a verse whose other half is in the next one)
    let mut halves: Vec<(String, Vec<String>, Vec<Part>, bool)> = vec![];
    for (from, stop, reference) in texts {
        // (its two halves may be apart, with what is done between one and the other)
        let mut lines: Vec<String> = vec![];
        let (mut a, mut b) = (0, 0);
        for m in LINES.captures_iter(&all[from..stop]) {
            lines.extend(ASIDE.replace_all(&bare(&m[1]), "").split('\n').map(|l| l.split_whitespace().collect::<Vec<_>>().join(" ")).filter(|l| !l.is_empty()));
            (a, b) = (if b == 0 { from + m.get(0).unwrap().start() } else { a }, from + m.get(0).unwrap().end());
        }
        // (who says it, and what is said before it in prose: «kṛṣṇaḥ: sakhe samyag attha. … tathā hi»)
        let prose = |l: &str| l.contains([':', '(', ')']) || !pieces && l.contains(';') || l.ends_with(';') && l.split(' ').count() < 3 || l.trim_end_matches('.').contains('.');
        if pieces {
            // («kṛṣṇaḥ: » and the first line of the verse)
            if let Some(to) = lines.first().and_then(|l| WHO.find(l)).filter(|m| lines.len() == 4 && syllables(&lines[0][m.end()..]) > 6).map(|m| m.end()) {
                lines[0].drain(..to);
            }
        }
        let said = lines.iter().enumerate().rposition(|(i, l)| prose(l) || l.ends_with('.') && i + 1 < lines.len()).map_or(0, |i| i + 1);
        lines.drain(..said);
        lines.iter_mut().for_each(|l| *l = l.replace(';', ""));
        if lines.len() == 4 {
            lines[3] = lines[3].trim_end_matches('.').to_string();
        }
        let (before, mut rest): (Vec<Part>, Vec<Part>) = parts(all, from, stop, "").into_iter().filter(|p| (p.from >= b || p.to <= a) && !ENDS.is_match(&p.s)).partition(|p| p.to <= a);
        let before = before.last().map_or("", |p| p.s.as_str());
        // (a line of it that was left out, after it or before it; or its first two, in one)
        let line = |s: &str| (7..=22).contains(&syllables(s)) && !s.contains([':', '—', '(', '.', ';']) && !s.contains(" - ") && !in_english(s);
        // (only two lines, with nothing that is of them)
        let mut alone = false;
        let three = lines.len();
        if lines.len() == 3 {
            if rest.first().is_some_and(|p| line(&p.s)) {
                lines.push(rest.remove(0).s);
            } else if let Some(l) = before.lines().last().filter(|l| line(l)) {
                lines.insert(0, l.to_string());
            }
        } else if lines.len() == 2 {
            let (l, n) = (before.lines().last().unwrap_or_default(), syllables(&lines.join(" ")));
            if n >= 28 && syllables(l) == n && !l.contains([':', '—', '(', '.', ';']) && !in_english(l) {
                lines.insert(0, l.to_string());
            } else if pieces {
                // (the first one before them and the last one after them; the last two; or two of them, in one)
                let after = rest.iter().take(2).take_while(|p| line(&p.s)).count();
                let two = |s: &str| syllables(s).abs_diff(n) <= 3 && !s.contains([':', '—', '(', '.', ';']) && !s.contains(" - ") && !in_english(s);
                if line(l) && after > 0 {
                    lines.insert(0, l.to_string());
                    lines.push(rest.remove(0).s);
                } else if after == 2 {
                    lines.extend(rest.drain(..2).map(|p| p.s));
                } else if n >= 14 && !line(l) && rest.first().is_some_and(|p| two(&p.s)) {
                    lines.push(rest.remove(0).s);
                } else if n >= 14 && after == 0 && two(l) {
                    lines.insert(0, l.to_string());
                } else {
                    alone = !line(l) && after == 0 && syllables(&lines[0]) != syllables(&lines[1]);
                }
            }
        }
        let whole = in_lines(&lines.join(" "));
        if lines.len() != 4 && !(pieces && three == 2 && lines.len() == 3) && (whole.is_none() || syllables(&lines.join(" ")) < 28) {
            if let Some(k) = rest.iter().position(|p| gloss_at(&p.s).is_some()).filter(|_| pieces && lines.len() == 2 && lines.iter().all(|l| line(l))) {
                let mut one = vec![Part { from: a, to: b, s: String::new(), head: false }];
                one.extend(rest.drain(k..));
                halves.push((reference, lines, one, alone));
            }
            continue;
        }
        let Some(k) = rest.iter().position(|p| gloss_at(&p.s).is_some()) else { continue };
        let mut one = vec![Part { from: a, to: b, s: lines.join("\n"), head: false }];
        one.extend(rest.drain(k..));
        let Some(mut v) = unit(all, &one) else { continue };
        // (a metre whose lines are not all of the same length is in the lines of the book)
        if whole.is_none() {
            v.verse = lines.join("\n");
        }
        v.translation = all_said(&one);
        v.comment = None;
        v.reference = reference;
        out.push(v);
    }
    let known: std::collections::HashSet<String> = out.iter().map(|v| v.reference.clone()).collect();
    halves.retain(|h| !known.contains(&h.0));
    for of_one in halves.chunk_by(|a, b| a.0 == b.0) {
        // (two halves; or the two lines of a «gāthā», that are longer)
        let lines: Vec<String> = of_one.iter().take(2).flat_map(|h| h.1.clone()).collect();
        if lines.len() == 2 && (!of_one[0].3 || lines.iter().any(|l| syllables(l) < 14)) || of_one.len() > 2 {
            continue;
        }
        let said: Vec<String> = of_one.iter().filter_map(|h| all_said(&h.2)).collect();
        let words: Vec<String> = of_one.iter().flat_map(|h| &h.2).filter(|p| gloss_at(&p.s).is_some()).map(|p| p.s.trim_end_matches(['.', ' ']).to_string()).collect();
        let (first, last) = (&of_one[0].2[0], &of_one[of_one.len() - 1].2[0]);
        out.push(Numbered {
            reference: of_one[0].0.clone(),
            at: first.from,
            verse_to: last.to,
            verse: lines.join("\n"),
            synonyms: synonyms(&words.join("; ")),
            translation: (!said.is_empty()).then(|| said.join(" ")),
            comment: None,
        });
    }
    out.sort_by_key(|v| v.at);
    out
}

/// All that is said in a text of a play, to its end: also «(Vṛndā enters.)» before it. One whose first words were lost begins
/// with «…».
fn all_said(ps: &[Part]) -> Option<String> {
    let gloss: Vec<bool> = ps.iter().map(|p| gloss_at(&p.s).is_some()).collect();
    let from = gloss.iter().position(|g| *g).map_or(1, |i| i + gloss[i..].iter().take_while(|g| **g).count());
    // (what is said in prose after it, with a word for word of its own, is another thing)
    let mut to = gloss[from..].iter().position(|g| *g).map_or(ps.len(), |k| from + k);
    while to < ps.len() && to > from + 1 && !in_english(&ps[to - 1].s) {
        to -= 1;
    }
    let t = ps[from..to].iter().map(|p| p.s.replace('\n', " ")).collect::<Vec<_>>().join(" ");
    in_english(&t).then(|| if t.starts_with(char::is_lowercase) { format!("… {t}") } else { t })
}

/// Where a second box of lines begins in a text of a play, with the lines before it that are not of the translation of the first.
fn second(all: &str, from: usize, to: usize) -> Option<usize> {
    let ps = paragraphs(&all[from..to], from);
    let boxed = |p: &(usize, usize)| all[p.0..].starts_with(":::") && all[p.0..p.1].contains("verse");
    let first = ps.iter().position(boxed)?;
    let gloss = first + ps[first..].iter().position(|p| gloss_at(&bare(&all[p.0..p.1])).is_some())?;
    let mut next = gloss + ps[gloss..].iter().position(boxed)?;
    while next > gloss + 1 && !in_english(&bare(&all[ps[next - 1].0..ps[next - 1].1])) {
        next -= 1;
    }
    Some(ps[next].0)
}

/// Of the pieces of a text, the one of its verse: the last one with four lines (the others are prose that was put in lines).
fn one_each(all: Vec<Numbered>) -> Vec<Numbered> {
    let mut out: Vec<Numbered> = vec![];
    for v in all {
        match out.last_mut() {
            Some(l) if l.reference == v.reference => {
                if v.verse.lines().count() >= l.verse.lines().count() {
                    *l = v;
                }
            }
            _ => out.push(v),
        }
    }
    out
}

/// «VERSES 3-5:», and three verses one after another: each one apart, and what is said of them is of all three.
fn group(all: &str, ps: &[Part], n: (u32, u32)) -> Option<Vec<(u32, Numbered)>> {
    let (i, at) = ps.iter().take(14).enumerate().find_map(|(i, p)| gloss_at(&p.s).map(|at| (i, at)))
        .or_else(|| ps.iter().position(|p| in_english(&p.s)).map(|i| (i, 0)))?;
    let mut verse: Vec<&str> = ps[..i].iter().map(|p| p.s.as_str()).collect();
    if at > 0 {
        verse.push(&ps[i].s[..at]);
    }
    verse.retain(|p| !in_english(p) && (!p.ends_with(':') || SPEAKS.is_match(p)) && syllables(p) >= 3);
    let to = if at > 0 { ps[i].to } else { ps[i.max(1) - 1].to };
    let mut rest = ps[i..].to_vec();
    rest[0].s = rest[0].s[at..].to_string();
    let mut out = vec![];
    for (x, s) in stanzas(&verse.join("\n"), n)? {
        let mut one = vec![Part { from: ps[0].from, to, s, head: false }];
        one.extend_from_slice(&rest);
        out.extend(unit(all, &one).map(|v| (x, v)));
    }
    (!out.is_empty()).then_some(out)
}

/// The verses of a group: each with its number at its end («… (3) … (4)»), or all of the same length.
fn stanzas(s: &str, (a, b): (u32, u32)) -> Option<Vec<(u32, String)>> {
    let mut out = vec![];
    let mut from = 0;
    for x in a..=b {
        let mark = format!("({x})");
        match s[from..].find(&mark) {
            Some(i) => {
                out.push((x, SPEAKS.replace(s[from..from + i].trim(), "").to_string()));
                from += i + mark.len();
            }
            // (the last one, without its number)
            None if x == b && x > a && !out.is_empty() => out.push((x, s[from..].trim().to_string())),
            None => {
                out.clear();
                break;
            }
        }
    }
    let fits = |v: &(u32, String)| (28..=84).contains(&syllables(&v.1));
    if out.len() as u32 == b - a + 1 {
        // (one that is not well written does not spoil the others)
        out.retain(fits);
        return (!out.is_empty()).then_some(out);
    }
    if out.is_empty() {
        let s = s.split_whitespace().collect::<Vec<_>>().join(" ").replace("- ", "-");
        let (all, count) = (syllables(&s), (b - a + 1) as usize);
        if all % count != 0 {
            return None;
        }
        let (mut from, mut word, mut n) = (0, 0, 0);
        for (i, _) in s.match_indices(' ').chain(std::iter::once((s.len(), ""))) {
            n += syllables(&s[word..i]);
            word = i;
            if n == all / count {
                out.push((a + out.len() as u32, s[from..i].trim().to_string()));
                (from, n) = (i, 0);
            } else if n > all / count {
                return None;
            }
        }
    }
    (out.len() as u32 == b - a + 1 && out.iter().all(fits)).then_some(out)
}

/// Where each verse begins in the paragraphs after a number: the ones before each word for word that are not in English.
fn verses_in(ps: &[Part]) -> Vec<usize> {
    let mut out = vec![0];
    let mut before = usize::MAX;
    for (i, _) in ps.iter().enumerate().filter(|(_, p)| gloss_at(&p.s).is_some()) {
        let least = if before == usize::MAX { i } else { before + 1 };
        let mut a = i;
        while a > least && !in_english(&ps[a - 1].s) && !COMMENTARY.is_match(&ps[a - 1].s) {
            a -= 1;
        }
        if before != usize::MAX && a < i && ps[a..i].iter().map(|p| syllables(&p.s)).sum::<usize>() >= 28 {
            out.push(a);
        }
        before = i;
    }
    out
}

/// The title of a prayer in what is written before its first verse: the last one said.
fn title_before<'a>(s: &str, names: &[(&'a str, &'a str)]) -> Option<(&'a str, &'a str)> {
    let tail: Vec<&str> = s.split("\n\n").map(str::trim).filter(|p| !p.is_empty()).collect();
    tail.iter().rev().take(14).filter(|p| p.len() < 260).find_map(|p| {
        let l = format!("{}{}", if p.contains("108 Names") { "108names" } else { "" }, letters(p));
        // («Thus ends …» is of the one before)
        names.iter().find(|n| l.contains(n.0) && !l.contains("thusends")).copied()
    })
}

/// A number of a verse: where it is, and the verses that it says, from the first one to the last one.
type Mark = (std::ops::Range<usize>, (u32, u32));

/// The numbers «||41||» of each paragraph. Between the 4 and the 7, a second «||5||» is the 6; and a verse that ends in «||» with
/// its number forgotten, between the 13 and the 15, is the 14.
fn bar_marks(all: &str, ps: &[(usize, usize)]) -> Vec<Vec<Mark>> {
    // (without the «:::» that ends a verse in the text)
    let unmarked = |p: &str| p.trim_end().trim_end_matches(':').trim_end().len();
    let mut out: Vec<Vec<Mark>> = vec![];
    let mut before = 0;
    let mut blank: Vec<usize> = vec![];
    for (i, &(a, b)) in ps.iter().enumerate() {
        let p = &all[a..b];
        let mut own = vec![];
        for m in BARS.captures_iter(p) {
            let mut n = range(&m);
            if n.0 == 0 {
                continue;
            }
            if n == (before, before) {
                n = (before + 1, before + 1);
            }
            if let ([k], true) = (&blank[..], before + 2 == n.0) {
                let p = &all[ps[*k].0..ps[*k].1];
                out[*k].push((p[..unmarked(p)].trim_end_matches('|').len()..p.len(), (n.0 - 1, n.0 - 1)));
            }
            blank.clear();
            before = n.1.max(n.0);
            own.push((m.get(0).unwrap().range(), n));
        }
        if own.is_empty() && p[..unmarked(p)].ends_with("||") && !in_english(p) && syllables(p) >= 28 {
            blank.push(i);
        }
        out.push(own);
    }
    out
}

fn bars(all: &str, work: &str, chapters: &[&str]) -> Vec<Numbered> {
    let ps = paragraphs(all, 0);
    let mut out: Vec<Numbered> = vec![];
    let (mut chapter, mut last) = (0, 0);
    // the first verse with no translation yet, and what is said after them
    let mut first = 0;
    let mut said: Vec<Part> = vec![];
    let mut begun: Option<(usize, String)> = None;
    fn close(out: &mut [Numbered], first: usize, said: &mut Vec<Part>) {
        if first < out.len() {
            let gloss: Vec<String> = said.iter().take_while(|p| gloss_at(&p.s) == Some(0)).map(|p| p.s.clone()).collect();
            // («14. (Naciketas said:) …»: after a piece of the word for word that did not look like it)
            let number = out[out.len() - 1].reference.rsplit([' ', '.', '-']).next().map(|n| format!("{n}. ")).unwrap_or_default();
            let k = said.iter().take(6).position(|p| p.s.starts_with(&number)).filter(|&k| k >= gloss.len()).unwrap_or(gloss.len());
            let mut end = k;
            let mut t = String::new();
            let listed = said.get(k).is_some_and(|p| p.s.starts_with(|c: char| c.is_ascii_digit())) && said.get(k + 1).is_some_and(|p| p.s.starts_with(|c: char| c.is_ascii_digit()));
            while end < said.len() && listed || end < said.len() && (t.is_empty() || !ends(&t) || t.matches('“').count() > t.matches('”').count()) && end < k + 6 {
                t = format!("{t} {}", said[end].s.replace('\n', " "));
                end += 1;
            }
            let t = t.split_whitespace().collect::<Vec<_>>().join(" ");
            let t = if listed { t } else { t.trim_start_matches(|c: char| c.is_ascii_digit() || c == '.' || c == ' ').to_string() };
            let to = said.last().map_or(0, |p| p.to);
            for v in &mut out[first..] {
                v.synonyms = synonyms(&gloss.join(" "));
                v.translation = in_english(&t).then(|| t.clone());
                v.comment = said.get(end).map(|p| (p.from, to)).filter(|c| c.1 > c.0 + 60);
            }
        }
        said.clear();
    }
    let marks = bar_marks(all, &ps);
    for ((a, b), marks) in ps.into_iter().zip(marks) {
        let p = &all[a..b];
        let mut from = a;
        for (mark, n) in marks {
            if n.0 == 0 {
                continue;
            }
            let own = bare(&all[from..a + mark.start]);
            let long = syllables(&own) + begun.as_ref().map_or(0, |b| syllables(&b.1));
            // (some metres are very short, «sā śrīḥ | tvat strī ||73||»: in its box, and with the number that comes)
            if in_english(&own) || long < 14 && !(long >= 4 && p.starts_with("::: verse") && n.0 == last + 1) {
                continue;
            }
            // («… līlām anu ||14||», at the end of a chapter: the number of the chapter)
            if n.0 < last && n.0 > 3 {
                continue;
            }
            if n.0 < last && n.0 <= 2 || last == 0 {
                chapter += 1;
            }
            if !said.is_empty() {
                close(&mut out, first, &mut said);
                first = out.len();
            }
            last = n.0;
            let (at, verse) = match begun.take() {
                Some((at, s)) => (at, vec![s, own]),
                None => (from, vec![own]),
            };
            from = a + mark.end;
            let c = chapters.get(chapter - 1).copied().unwrap_or("");
            if !c.is_empty() {
                let v = Numbered { reference: reference(work, c.trim_matches('·'), n), at, verse_to: from, verse: lines_of(&verse), ..Numbered::default() };
                out.push(v);
            }
        }
        let rest = Part { from, to: b, s: bare(&all[from..b]), head: false };
        if rest.s.is_empty() || PAGE.is_match(&rest.s) || p.starts_with("<small>") && p.chars().nth(7).is_some_and(|c| c.is_numeric()) {
            continue;
        }
        if p.starts_with('#') {
            close(&mut out, first, &mut said);
            first = out.len();
            begun = None;
        } else if in_english(&rest.s) || gloss_at(&rest.s) == Some(0) {
            begun = None;
            said.push(rest);
        } else if syllables(&rest.s) >= 12 {
            // (a verse in two pieces: its number is at the end of the second one)
            begun = Some((rest.from, rest.s));
        } else if !said.is_empty() {
            said.push(rest);
        }
    }
    close(&mut out, first, &mut said);
    out
}

/// The same, in a book with several prayers: each one from its title to the next one.
fn prayers_in_order(all: &str, names: &[(&str, &str)]) -> Vec<Numbered> {
    let titles: Vec<(usize, &str)> = paragraphs(all, 0).into_iter().filter(|&(a, b)| all[a..b].starts_with('#') && b - a < 160)
        .map(|(a, b)| (a, letters(&all[a..b]))).filter(|(_, l)| !l.contains("thusends"))
        .filter_map(|(a, l)| Some((a, names.iter().find(|n| l.contains(n.0))?.1))).collect();
    // (the name of a prayer said again inside it, or in the contents of the book: its longest part)
    let mut parts: Vec<Vec<Numbered>> = vec![];
    let starts: Vec<(usize, &str)> = titles.iter().enumerate().filter(|(i, t)| *i == 0 || titles[i - 1].1 != t.1).map(|(_, t)| *t).collect();
    for (i, &(a, name)) in starts.iter().enumerate().filter(|(_, t)| !t.1.is_empty()) {
        let l = in_order(all, (a, starts.get(i + 1).map_or(all.len(), |t| t.0)), name);
        match parts.iter_mut().find(|p| p.first().is_some_and(|v| v.reference.starts_with(&format!("{name} ")))) {
            Some(p) if p.len() < l.len() => *p = l,
            Some(_) => {}
            None => parts.push(l),
        }
    }
    parts.concat()
}

/// «(41)», «(23a)», «(22-23a)»
static BRACKET: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"\((\d{1,3})([ab]?)(?:-(\d{1,3})([ab]?))?\)").unwrap());
/// What a page of that book has on top, and its notes at the foot: «Bṛhad-bhāga», «5 Dakṣiṇā is a nāyikā who…»
static ON_TOP: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?:Bṛhad|Laghu)-bhāga|Śrī Rādhā-kṛṣṇa-?gaṇoddeśa-dīpikā").unwrap());
static AT_FOOT: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?m)(?:^|\s)\d{1,2} \p{Lu}.*$").unwrap());

/// «its lines (41)» and «its translation (41)»: the number that comes for the first time is of the verse, and the other one of
/// its translation, that may be of several («(40-41)»). A verse in two halves, «(23a)» and «(23b)», is one.
fn brackets(all: &str, work: &str) -> Vec<Numbered> {
    // («23a»)
    type Half = (u32, char);
    let number = |m: &regex::Captures, i: usize| -> Option<Half> { Some((m.get(i)?.as_str().parse().ok()?, m[i + 1].chars().next().unwrap_or('z'))) };
    let marks: Vec<(std::ops::Range<usize>, Half, Option<Half>)> =
        BRACKET.captures_iter(all).filter_map(|m| Some((m.get(0)?.range(), number(&m, 1)?, m.get(3).and_then(|_| number(&m, 3))))).collect();
    let mut out: Vec<(u32, u32, Numbered)> = vec![];
    let mut chapter = 0;
    let mut last = (0, 'z');
    let mut from = 0;
    for (i, (at, a, b)) in marks.iter().enumerate() {
        let again = marks.get(i + 1).is_some_and(|m| m.1.0 == 1 && m.2.is_none());
        if a.0 == 1 && b.is_none() && again && (last.0 == 0 || last.0 > 20) {
            (chapter, last) = (chapter + 1, (0, 'z'));
        }
        let new = b.is_none() && *a > last && a.0 <= last.0 + 1 && (a.1 != 'z' || a.0 > last.0);
        if chapter == 0 || !new && b.unwrap_or(*a).0 != last.0 {
            // (a list inside a note: «(1) sandhi – …»)
            continue;
        }
        if new {
            let begins = from + sanskrit_at_end(&all[from..at.start]);
            let words: Vec<&str> = all[begins..at.start].split_whitespace().collect();
            // («Peṭarī viṣa-kāṇḍopama-jaṭā peṭarī…»: the title and the verse)
            let title = |w: &str| {
                let l = letters(w);
                w.starts_with(char::is_uppercase) && l.len() >= 4 && words.iter().any(|o| *o != w && letters(o).starts_with(&l[..l.len().min(5) - 1]))
            };
            let verse = words.iter().filter(|w| !title(w)).copied().collect::<Vec<_>>().join(" ");
            let verse = in_metre(&verse);
            let lines = by_eights(&verse).unwrap_or_else(|| lines_of(&[verse]));
            last = *a;
            match out.last_mut().filter(|v| v.0 == chapter && v.1 == a.0) {
                Some(v) => {
                    let whole = format!("{} {lines}", v.2.verse).replace('\n', " ").replace("- ", "-");
                    v.2.verse = by_eights(&whole).unwrap_or_else(|| lines_of(&[whole]));
                    v.2.verse_to = at.end;
                }
                None => out.push((chapter, a.0, Numbered { reference: reference(work, &chapter.to_string(), (a.0, a.0)), at: begins, verse_to: at.end, verse: lines, ..Numbered::default() })),
            }
        } else {
            let said: Vec<String> = paragraphs(&all[from..at.start], from).iter()
                .map(|&(x, y)| AT_FOOT.replace_all(&ON_TOP.replace_all(&all[x..y], " "), "").to_string())
                .filter(|p| p.split_whitespace().count() > 3)
                .collect();
            let said = without_notes(&said.join(" "));
            if in_english(&said) {
                for v in out.iter_mut().rev().take_while(|v| v.0 == chapter && v.1 >= a.0) {
                    let t = v.2.translation.get_or_insert_with(String::new);
                    *t = format!("{t} {said}").trim().to_string();
                }
            }
        }
        from = at.end;
    }
    out.into_iter().map(|v| v.2).filter(|v| syllables(&v.verse) >= 14).collect()
}

/// «both a vāmā3 nāyikā» → «both a vāmā nāyikā»
fn without_notes(s: &str) -> String {
    static NOTE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(\p{L})\d{1,2}\b").unwrap());
    NOTE.replace_all(&s.split_whitespace().collect::<Vec<_>>().join(" "), "$1").to_string()
}

/// Where the last words in Sanskrit begin: a title or a sentence in English may be before them.
fn sanskrit_at_end(s: &str) -> usize {
    let mut at = s.len();
    let mut rest = s.trim_end();
    while !rest.is_empty() {
        let k = rest.rfind(char::is_whitespace).map_or(0, |i| i + rest[i..].chars().next().map_or(1, char::len_utf8));
        let w = &rest[k..];
        if in_english(&format!("{w} {w}")) || w.contains(|c: char| c.is_ascii_digit() || matches!(c, '.' | ',' | ':' | '(' | ')' | '[' | ']' | '!' | '?')) || w.starts_with(char::is_uppercase) && syllables(&s[at..]) >= 28 {
            break;
        }
        at = k;
        rest = rest[..k].trim_end();
    }
    at
}

/// The lines of an anuṣṭubh of four quarters, or of six: a word ends in each eighth syllable, or at least in each sixteenth.
fn by_eights(s: &str) -> Option<String> {
    let all = syllables(s);
    let every = |n: usize| -> Option<String> {
        let mut out: Vec<&str> = vec![];
        let (mut from, mut word, mut count) = (0, 0, 0);
        for (i, c) in s.char_indices().filter(|(_, c)| matches!(c, ' ' | '-')) {
            let to = if c == '-' { i + 1 } else { i };
            count += syllables(&s[word..to]);
            word = i + 1;
            if count == n {
                out.push(s[from..to].trim());
                (from, count) = (to, 0);
            } else if count > n {
                return None;
            }
        }
        out.push(s[from..].trim());
        (syllables(out[out.len() - 1]) == n).then(|| out.join("\n"))
    };
    if !all.is_multiple_of(16) || !(16..=80).contains(&all) { None } else { every(8).or_else(|| every(16)) }
}

/// A title in Sanskrit just before the verse («samāja», «Citrā») is one or two words too many for its metre.
fn in_metre(s: &str) -> String {
    let words: Vec<&str> = s.split(' ').collect();
    let fits = |s: &str| matches!(syllables(s), 16 | 32 | 48 | 64) || in_lines(s).is_some();
    (0..=3.min(words.len().saturating_sub(4))).map(|k| words[k..].join(" ")).find(|s| fits(s)).unwrap_or_else(|| s.to_string())
}

/// The verses one after another, with no number: in capitals, each before its word for word.
fn in_order(all: &str, (start, stop): (usize, usize), work: &str) -> Vec<Numbered> {
    static GROUP: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^VERSES?\s+(\d{1,3})(?:\s*-\s*(\d{1,3}))?\s*:\s*").unwrap());
    let mut ps = parts(all, start, stop, "");
    // («VERSES 12-14: HARIMAṆI KṚTA…», in the books that number only the verses that go together)
    let mut groups: std::collections::HashMap<usize, (u32, u32)> = std::collections::HashMap::new();
    for (i, p) in ps.iter_mut().enumerate() {
        if let Some(m) = GROUP.captures(&p.s) {
            let (n, rest) = (range(&m), p.s[m.get(0).unwrap().end()..].to_string());
            groups.insert(if rest.is_empty() { i + 1 } else { i }, n);
            if !rest.is_empty() {
                p.s = rest;
            }
        }
    }
    let mut begins: Vec<usize> = vec![];
    let mut i = 0;
    while i < ps.len() {
        let from = i;
        while i < ps.len() && (capitals(&ps[i].s) || SPEAKS.is_match(&ps[i].s)) {
            i += 1;
        }
        // (or the verse and its word for word in the same paragraph)
        let with_gloss = ps.get(i).and_then(|p| Some(&p.s[..gloss_at(&p.s)?])).filter(|s| capitals(s)).map_or(0, syllables);
        // (the titles of the commentaries, in Sanskrit too, are short)
        if with_gloss + ps[from..i].iter().map(|p| syllables(&p.s)).sum::<usize>() >= 30 {
            begins.push(from);
        }
        i += 1;
    }
    let mut out = vec![];
    let mut last = 0;
    for (i, &from) in begins.iter().enumerate() {
        let to = begins.get(i + 1).copied().unwrap_or(ps.len());
        // (its label; or the numbers after each verse, «… (1) … (2)»)
        let own = || {
            let said = ps[from..to].iter().take_while(|p| capitals(&p.s) || SPEAKS.is_match(&p.s)).map(|p| p.s.as_str()).collect::<Vec<_>>().join(" ");
            let last_one = said.rfind('(').and_then(|i| said[i + 1..].split(')').next()?.parse::<u32>().ok())?;
            said.contains(&format!("({})", last + 1)).then_some((last + 1, last_one.max(last + 1)))
        };
        // (two verses with nothing between them: too long for one)
        let two = || {
            let s = ps[from..to].iter().take_while(|p| capitals(&p.s)).map(|p| p.s.as_str()).collect::<Vec<_>>().join("\n");
            (syllables(&s) > 84).then(|| (1..3).map(|k| (last + 1, last + 1 + k)).find(|&n| stanzas(&s, n).is_some())).flatten()
        };
        let n = groups.get(&from).copied().filter(|g| g.0 > last).or_else(own).or_else(two).unwrap_or((last + 1, last + 1));
        last = n.1;
        if let Some(l) = group(all, &ps[from..to], n).filter(|_| n.1 > n.0) {
            for (x, mut v) in l {
                v.reference = reference(work, "", (x, x));
                out.push(v);
            }
            continue;
        }
        if let Some(mut v) = unit(all, &ps[from..to]) {
            v.reference = reference(work, "", n);
            out.push(v);
        }
    }
    out
}

pub fn blocks(title: &str, all: &str, spot: &dyn Fn(usize) -> Spot, end: &dyn Fn(usize) -> Spot) -> Vec<Block> {
    read(title, all)
        .into_iter()
        .map(|n| Block {
            reference: n.reference,
            at: spot(n.at),
            verse_to: end(n.verse_to),
            verse: Some(n.verse),
            synonyms: n.synonyms,
            translation: n.translation,
            comment: n.comment.map(|(a, b)| (spot(a), end(b))),
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn said(title: &str, all: &str) -> Vec<(String, String, Option<String>)> {
        read(title, all).into_iter().map(|v| (v.reference, v.verse, v.translation)).collect()
    }

    /// «VERSE 3:», the verse in capitals, its word for word, its translation in two pieces and its commentary.
    #[test]
    fn a_verse_with_its_label() {
        let all = "## Śrī Vraja-vilāsa-stava\n\n::: verse\nVERSE 1:\n:::\n\n## SADĀ RĀDHĀ KṚṢṆOCCHALAD ATULA KHELĀ STHALA YUJAṀ VRAJAṀ SAṀTYAJYAITAD YUGA VIRAHATO'PI TRUṬIM API PUNAR DVĀRĀVATYĀṀ YADUPATIM API PRAUḌHA VIBHAVAIḤ SPHURANTAṀ TAD VĀCĀPI HI NAHI CALĀMĪKṢITUM API\n\n*sadā* - always; *rādhā-Kṛṣṇa* - Rādhā-Kṛṣṇa; *ucchalad* - rising; *atula* - matchless; *khelā* - play; *sthala* - ground;\n\np. 47\n\n<small>night). \"Most affectionately he asked them about their welfare.</small>\n\n## Even if the greatly opulent Lord of the Yadus would invite\n\n**me to come and see Him in Dvārakā, I will not leave the land of Vraja!**\n\n**Stavāmṛta Kaṇā Vyākhyā** In the previous verse Śrī Raghunātha dāsa vowed that he does not desire to leave Vraja, not even for a moment.\n\n";
        let l = read("Sri Sri Stavavali - Part 2 - Śrī Śrī Vraja-Vilāsa-Stava", all);
        assert_eq!(l.len(), 1);
        let v = &l[0];
        assert_eq!((v.reference.as_str(), v.verse.lines().next()), ("Vraja-vilāsa-stava 1", Some("sadā rādhā kṛṣṇocchalad atula khelā sthala yujaṁ")));
        assert!(v.synonyms.as_deref().unwrap().starts_with("sadā — always; "));
        assert_eq!(v.translation.as_deref(), Some("Even if the greatly opulent Lord of the Yadus would invite me to come and see Him in Dvārakā, I will not leave the land of Vraja!"));
        assert!(all[v.comment.unwrap().0..].starts_with("In the previous verse"));
    }

    /// «… prasīda (Having pleased…)»: what the author does in that verse is not of the verse.
    #[test]
    fn what_is_said_after_a_verse() {
        let v = "hṛdi cira-vasad-āśā-maṇḍalālambi-pādau guṇavati tava nāthau nāthituṁ jantur eṣaḥ";
        assert_eq!(without_aside(format!("{v} (Having pleased the goddess of Vṛndāvana, he now prays to her for the sanction")), v);
        assert_eq!(without_aside(format!("{v} (Having pleased the goddess of Vṛndāvana, he now prays to her for the sanction.)")), v);
        let said = "He asked them about their welfare (and with all the love of his heart)";
        assert_eq!(without_aside(said.into()), said);
    }

    /// «… ||64||», with a number said twice and another one forgotten.
    #[test]
    fn numbers_between_bars() {
        let v = |n: &str| format!("::: verse\nyaḥ śrī-bhāṇḍīra-nāmānaṁ baṭaṁ śaśvad aṭann adhāt |\nnānā-krīḍam sa-nīḍānām adabhraṁ bibhrad utsavam {n}\n:::\n\n**He played in many ways in the nearby places and felt unlimited joy.**\n\n");
        let all = [v("||1||"), v("||2||"), v("||2||"), v("||4||"), v("||"), v("||6||")].concat();
        let l = said("Sankalpa Kalpavrksa", &all);
        assert_eq!(l.iter().map(|v| v.0.as_str()).collect::<Vec<_>>(), ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6"].map(|n| format!("Saṅkalpa-kalpavṛkṣa {n}")));
        assert_eq!(l[0].2.as_deref(), Some("He played in many ways in the nearby places and felt unlimited joy."));
    }

    /// A very short verse counts when it has its box and the number that comes next; the number of the chapter, in the
    /// line that closes it, is not the one of a verse.
    #[test]
    fn short_verses_and_the_end_of_a_chapter() {
        let v = |t: &str, n: u32| format!("::: verse\n{t} ||{n}||\n:::\n\nHe played in many ways and felt unlimited joy.\n\n");
        let long = "yaḥ śrī-bhāṇḍīra-nāmānaṁ baṭaṁ śaśvad aṭann adhāt |\nnānā-krīḍam sa-nīḍānām adabhraṁ bibhrad utsavam";
        let four: String = (1..=4).map(|n| v(long, n)).collect();
        let all = format!("## Govinda Līlāmṛta\n\n## Chapter One\n\n{four}{}{}::: verse\nśrī-caitanya-padāravinda-madhupa-śrī-rūpa-sevā-phale |\nsargo’yaṁ rajanī-vilāsa-valitaḥ pūrṇaḥ samāpto’bhavat ||4||\n:::\n\nThus the chapter is complete.\n\n", v("jaya jaya rādhe", 5), v(long, 6));
        let l = said("Govinda Līlāmṛta", &all);
        assert_eq!(l.iter().map(|v| v.0.as_str()).collect::<Vec<_>>(), (1..=6).map(|n| format!("Govinda-līlāmṛta 1.{n}")).collect::<Vec<_>>());
        assert_eq!((l[4].1.as_str(), l[4].2.as_deref()), ("jaya jaya rādhe", Some("He played in many ways and felt unlimited joy.")));
    }

    /// «its lines (72)» and «its translation (72)», also of two verses together and with a verse in two halves.
    #[test]
    fn numbers_between_brackets() {
        let all = "Bṛhad-bhāga Auspicious Invocation vande guru-pada-dvandvaṁ bhakta-vṛnda-samanvitam śrī-caitanya-prabhuṁ vande nityānanda-sahoditam (1)\n\nFirst of all, I offer homage to the lotus feet of my Holy Master. (1) śrī-nanda-nandanaṁ vande rādhikā-caraṇa-dvayam gopī-jana-samāyuktaṁ vṛndāvana-manoharam (2)\n\nI offer homage to the feet of Śrī Nanda-nandana, who is a hero3 of love. (2)\n\nviśākhātra dvitīyā syād ekācāra-guṇa-vratā (3a) priya-sakhyā janir yatra tatraiṣābhyuditā kṣaṇe (3b) samājaḥ parama-preṣṭha-sakhīnāṁ prathamo mataḥ vande guru-pada-dvandvaṁ bhakta-vṛnda-samanvitam (4)\n\nBṛhad-bhāga The second of the sakhīs is Viśākhā. (3-4)";
        let l = said("Sri Radha-Krishna-ganoddesa-dipika", all);
        assert_eq!(l.iter().map(|v| v.0.rsplit_once(' ').unwrap().1).collect::<Vec<_>>(), ["1.1", "1.2", "1.3", "1.4"]);
        assert_eq!(l[0].1, "vande guru-pada-dvandvaṁ\nbhakta-vṛnda-samanvitam\nśrī-caitanya-prabhuṁ vande\nnityānanda-sahoditam");
        assert_eq!(l[1].2.as_deref(), Some("I offer homage to the feet of Śrī Nanda-nandana, who is a hero of love."));
        assert_eq!(l[2].1, "viśākhātra dvitīyā syād\nekācāra-guṇa-vratā\npriya-sakhyā janir yatra\ntatraiṣābhyuditā kṣaṇe");
        assert_eq!((l[2].2.as_deref(), l[3].2.as_deref()), (Some("The second of the sakhīs is Viśākhā."), Some("The second of the sakhīs is Viśākhā.")));
    }

    /// The prayers with no numbers: one verse after another, and those that go together with their label.
    #[test]
    fn verses_in_their_order() {
        let verse = "BALABHID UPALA KĀNTI DROHIṆI ŚRĪMAD AṄGE GHUṢṚṆA RASA VILĀSAIḤ SUṢṬHU GĀNDHARVIKĀYĀḤ SVAMADANA NṚPA ŚOBHĀṀ VARDHAYAN DEHA RĀJYE PRAṆAYATU MAMA NETRĀBHĪṢṬA PŪRTIṀ MUKUNDAḤ";
        let gloss = "*balabhid* - indra; *upala* - stones; *kānti* - lustre; *drohiṇī* - defeating; *śrīmad* - beautiful; *aṅge* - on the body;";
        let after = "May Mukunda fulfil the desires of my eyes, and be the wealth of my heart!";
        let all = format!("## Śrī Mukundāṣṭakam\n\n## {verse}\n\n{gloss}\n\n**{after}**\n\n<small>***VERSES 2-3:* *{verse} (2)* *{verse}***</small>\n\n{gloss}\n\n**{after}**\n\n<small>***{verse}*** {gloss}</small>\n\n**{after}**\n\n## Thus ends the Mukundāṣṭakam\n\n");
        let l = said("Sri Sri Stavavali - Part 4", &all);
        assert_eq!(l.iter().map(|v| v.0.as_str()).collect::<Vec<_>>(), ["1", "2", "3", "4"].map(|n| format!("Mukundāṣṭaka (Stavāvalī) {n}")));
        for v in &l {
            assert_eq!((v.1.lines().next(), v.2.as_deref()), (Some("balabhid upala kānti drohiṇi śrīmad aṅge"), Some(after)));
        }
    }

    /// A book badly scanned: no verse with signs that are no letters, nor without its translation.
    #[test]
    fn what_cannot_be_read_is_left_out() {
        let all = "Text 3\n\ntasya sisyo ‘bhavac chriman isvarakhya-purī yatih kalayam asa srngaram yaḥ śṛṅgāra-phalatmakah\n\ntasya—his; sisyah—disciple; abhavat—was; chriman—glorious; yatih—sannyasi;\n\nMādhavendra Purī’s disciple was Śrīman Īśvara Purī Svāmī.\n\nText 4\n\nnilacale ye ye khyatas te hi jneyad mahattarah dak sinddi-disdm 1471 yair yaih\n\nnilacale—in Purī; ye—who; khyatah—famous; te—they; hi—certainly;\n\nThe next most exalted are the associates of the Lord at Jagannātha Purī.\n\n";
        let l = said("Śrī Gaura-gaṇoddeśa-dīpikā — English", all);
        assert_eq!(l.len(), 1);
        assert_eq!((l[0].0.as_str(), l[0].2.as_deref()), ("Gaura-gaṇoddeśa-dīpikā 3", Some("Mādhavendra Purī’s disciple was Śrīman Īśvara Purī Svāmī.")));
    }

    /// A play with its texts in pieces: one verse for each number, though some of its lines are out of the box, or it is in two pieces.
    #[test]
    fn a_play_in_pieces() {
        let g = "nādaḥ—the sound; kadamba—of the kadamba trees; visarpan—spreading; adya—now.\n\n";
        let all = format!(
            "## Act One. Veṇu-nāda-vilāsa\n\nAct one Venu-nāda-vilāsa Pastimes of Flute-music\n\nText 1 (a)\n\nkṛṣṇaḥ: sakhe madhumaṅgala, dūram anuyāto 'smi tātena.\n\n{g}Kṛṣṇa: Friend, my father has gone far away.\n\nText 1 (b)\n\nmamāsmin sandarbhe yad api kavitā nātilalitā\n\n::: verse\nmudaṁ dhāsyanty asyāṁ tad api hari-gandhād budha-gaṇāḥ\napaḥ śālagrāmāplavana-garimodgāra-sarasāḥ\n:::\n\nsudhīḥ ko vā kaupīr api namita-mūrdhā na pibati\n\n{g}The wise will take delight in it, for it bears the scent of Lord Hari.\n\n\
             Text 2 (a)\n\n::: verse\nvitanvānas tanvā marakata-rucīnāṁ ruciratāṁ\npaṭān niṣkrānto 'bhūd dhṛta-śikhi-śikhaṇḍo nava-yuvā\n:::\n\n{g}A teenage boy stepped out of the picture.\n\nText 2 (b)\n\n::: verse\nbhruvaṁ tena kṣiptvā kim api hasatonmādita-mateḥ\nśaśī vṛtto vahniḥ param ahaha vahnir mama śaśī\n:::\n\n{g}The moon has become a fire for Me.\n\n\
             ## Act Two. Manmatha-lekha\n\nThus ends Act One.\n\nAct Two Manmatha-lekhā The Love-letter\n\n### Text 1\n\n::: verse\nviśākhā: sahi, juttaṁ mantesi.\nakaruṇa mukki-a caṅgaṁ kuraṅga pemmena saṅgadaṁ hariṇīm\nvihalaṁ kūddana-cadulo tumaṁ bañado bāṇaṁ bhamasi\n:::\n\n{g}O merciless deer, you have abandoned your mate, who loved you.\n\n### Text 2\n\n::: verse\nkṛṣṇaḥ: mṛṣāśaṅkini vṛddhe, mā pralāpaṁ kṛthāḥ.\n:::\n\n{g}Kṛṣṇa: Old lady, do not speak in vain.\n"
        );
        let l = said("Sri Vidagdha-Madhava", &all);
        assert_eq!(l.iter().map(|v| v.0.as_str()).collect::<Vec<_>>(), ["Vidagdha-mādhava 1.1", "Vidagdha-mādhava 1.2", "Vidagdha-mādhava 2.1"]);
        assert!(l[0].1.starts_with("mamāsmin sandarbhe") && l[0].1.ends_with("namita-mūrdhā na pibati") && l[0].1.lines().count() == 4);
        assert!(l[1].1.starts_with("vitanvānas") && l[1].1.ends_with("vahnir mama śaśī"));
        assert_eq!(l[1].2.as_deref(), Some("A teenage boy stepped out of the picture. The moon has become a fire for Me."));
        assert_eq!(l[2].1.lines().count(), 2);
        assert!(!is_play("Vidagdha-mādhava"));
    }

    /// The second canto of a work, scanned: its numbers badly read, the verses in the letters of India before their own lines,
    /// and the ranges of the table of the contents, that are no verses.
    #[test]
    fn a_canto_badly_scanned() {
        let t = |label: &str, v: &str| format!("TEXT {label}\n\n1nṅ 3i ts n Fase ē (\n\n::: verse\nGGS GGTṇḍ-JH] SīTāī JŪĪTÉT fee⁵ |\n{v}\n:::\n\ntena— therefore; idam — this; janma — life; kāmaye— I long for.\n\nI therefore think my life worthless, and I simply want to die.\n\nCOMMENTARY: It was at Prayāga that the brāhmaṇa had reached this point of crisis in his life.\n\n");
        let v = "tenedam viphalaṁ janma\nmanvānaḥ kāmaye mṛtim\nparaṁ jīvāmi kṛpayā\nśivayor mādhavasya ca";
        let slips = "tenedam viphalaṁ janma\nmanvāánaḥ kāmaye mṛtim\nparaṁ jīvāmi kṛpayā\nŚśivayor mádhavasya ca";
        let mut all = "VERSES 1–24\n\nThe king asks.\n\nVERSES 25–53\n\nHe answers.\n\n".to_string();
        for n in 1..=30 {
            // («IO», «I2», «2§»; and the 13 that was read as «153»)
            let n = match n { 10 => "IO".to_string(), 12 => "I2".to_string(), 13 => "153".to_string(), 25 => "2§".to_string(), n => n.to_string() };
            all += &t(&n, if n == "7" { slips } else { v });
        }
        all += &format!("{}{}", t("I", &format!("śrī-brāhmaṇa uvāca\n{v}")), t("2", v));
        let l = read("Sri Brihad Bhagavatamrtam, Canto 2, Part 2: The Glories of Goloka", &all);
        let refs: Vec<&str> = l.iter().map(|v| v.reference.as_str()).collect();
        assert_eq!(refs, (1..=30).map(|n| format!("Bṛhad-bhāgavatāmṛta 2.5.{n}")).chain((1..=2).map(|n| format!("Bṛhad-bhāgavatāmṛta 2.6.{n}"))).collect::<Vec<_>>());
        assert!(l.iter().all(|x| x.verse.ends_with(v) && x.comment.is_some_and(|c| all[c.0..].starts_with("It was at Prayāga"))));
        assert_eq!((l[0].verse.as_str(), l[30].verse.lines().next()), (v, Some("śrī-brāhmaṇa uvāca")));
        assert_eq!(read("Sri Brihad Bhagavatamrtam, Canto 2, Part 1: The Search of Gopakumāra", &all)[0].reference, "Bṛhad-bhāgavatāmṛta 2.1.1");
        assert_eq!(read("Sri Brhad Bhagavatamrtam, Part 1", &all)[0].reference, "Bṛhad-bhāgavatāmṛta 1.1.1");
    }

    /// «… gopīṣu nityam All glories to…»: the last line of a verse is not of its translation.
    #[test]
    fn the_last_line_beside_the_translation() {
        let all = "### TEXT 1\n\njayati nija-padābja-prema-dānāvatīrṇo\n\n::: verse\nvividha-madhurimābdhiḥ ko ’pi kaiśora-gandhiḥ\ngata-parama-daśāntaṁ yasya caitanya-rūpād\n:::\n\nanubhava-padam āptaṁ prema gopīṣu nityam All glories to the Supreme Personality, Śrī Kṛṣṇa, who is ever-youthful.\n\n### TEXT 2\n\n[…]\n\n::: verse\nśrī-uttarovāca— yac chukenopadiṣṭaṁ te vatsa niṣkṛṣya tasya me sāraṁ prakāśaya kṣipraṁ kṣīrāmbhodher ivāmṛtam\n:::\n\nŚrī Uttarā said: O son, tell me the essence of what Śrī Śukadeva has said to you.\n\n";
        let l = said("Sri Brhad Bhagavatamrtam, Part 1", all);
        assert_eq!(l.len(), 2);
        assert!(l[0].1.ends_with("anubhava-padam āptaṁ prema gopīṣu nityam"));
        assert_eq!(l[0].2.as_deref(), Some("All glories to the Supreme Personality, Śrī Kṛṣṇa, who is ever-youthful."));
        assert_eq!(l[1].1.lines().collect::<Vec<_>>(), ["śrī-uttarovāca", "yac chukenopadiṣṭaṁ te", "vatsa niṣkṛṣya tasya me", "sāraṁ prakāśaya kṣipraṁ", "kṣīrāmbhodher ivāmṛtam"]);
    }

    /// What is read of a book of a copy of the library: BIO_DB, and BIO_BOOK with its number.
    #[test]
    #[ignore]
    fn book_real() {
        let conn = crate::db::open(std::path::Path::new(&std::env::var("BIO_DB").unwrap())).unwrap();
        let doc: i64 = std::env::var("BIO_BOOK").unwrap().parse().unwrap();
        let title: String = conn.query_row("SELECT title FROM docs WHERE id = ?1", [doc], |r| r.get(0)).unwrap();
        let mut q = conn.prepare("SELECT text FROM sections WHERE doc_id = ?1 ORDER BY ordinal").unwrap();
        let all = q.query_map([doc], |r| r.get::<_, String>(0)).unwrap().map(|t| t.unwrap()).collect::<Vec<_>>().join("\n\n");
        for v in read(&title, &all) {
            let short = |s: &Option<String>, n: usize| s.as_deref().map_or("-".to_string(), |t| format!("[{}] {}", t.len(), t.chars().take(n).collect::<String>()));
            println!("{}\t{}\t{}\t{}\t{}", v.reference, v.verse.replace('\n', " / "), short(&v.synonyms, 60), short(&v.translation, 240), v.comment.map_or("-".to_string(), |c| (c.1 - c.0).to_string()));
        }
    }

    #[test]
    fn letters_of_other_fonts() {
        assert_eq!(looks("bhūşaņa sphaţikā vapuḤ R¶PA KßṚPTA"), "bhūṣaṇa sphaṭikā vapuḥ RūPA KḶPTA");
        assert!(has("Rādhikāṣṭaka (Stavāvalī)") && has("Saṅkalpa-kalpavṛkṣa") && !has("Stavāvalī") && !has(""));
    }

    /// A play: only its verses, with their act and their scene; who speaks, what is done in the middle and the lines that were left out.
    #[test]
    fn the_verses_of_a_play() {
        let all = "Act One\n\nPrastavana (Introduction)\n\n### Text 1\n\n::: verse\naṣṭau prokṣya dig-aṅganā ghana-rasaiḥ patrāṅkurāṇāṁ śriyā\nkurvan mañju latā-bharasya ca sadā rāmāvalī-maṇḍanam\nyaḥ pīne hṛdi bhānujām atula-bhāṁ candrākṛtiṁ cojjvalāṁ\nrundhānaḥ kramate tam atra mudiraṁ kṛṣṇaṁ namas kurmahe\n:::\n\naṣṭau—the eight; prokṣya—sprinkling; dik—of the directions; kurvan—doing.\n\n(Bows down.)\n\nLet us offer our respectful obeisances to the dark cloud of Lord Kṛṣṇa.\n\n### Text 2\n\nkṛṣṇaḥ: sakhe samyag attha.\n\nsakhe—O friend; samyak—well; attha—You said.\n\nKṛṣṇa: O friend, You said it well.\n\nAct \u{f026}o\n\nScene 1 (viskambhakā)\n\n### Text 1\n\nnārada:\n\nkusuma-racana-cuñcur niṣkuṭānām akāle\n\n::: verse\npariṇata-matir āyur veda-tantre tarūṇām\nkalayitum api bhāvaṁ sthāvarāṇāṁ samārthā\nnivasati nava-vṛndā dvāravatyām prasiddhā\n:::\n\nkusuma—flowers; racana—arranging; cuñcuḥ—expert; nivasati—she lives.\n\nNārada: She is the famous Nava-vṛndā, and she lives in Dvārakā.\n\nScene 2\n\n### Text 1\n\n::: verse\nkṛṣṇaḥ: sakhe samyag attha. bahudhā samye 'pi. tathā hi\nnaṭatā kirāta-rājaṁ\nnihatya raṅga-sthale kalānidhinā\n:::\n\n(iti niṣkrāntaḥ)\n\n::: verse\nsamaye tena vidheyaṁ\nguṇavati (ity ardhokte) tārā-kara-grahaṇam\n:::\n\nnaṭatā—dancing; kirāta—of the hunters; rājam—the king; nihatya—having killed.\n\nhave killed the king of the hunters, and He will take the hand of the star.\n\nEpilogue\n\n### Text 1\n\n::: verse\nnāṭake samucitam apīśvaraḥ\nsvairam aprakaṭayann udāttatām\ntatra manmatha-manoharo harir\n:::\n\nlīlayā lalita-bhāvam ayayau\n\nnāṭake - in this way; samucitam - nicely; api - although; īśvaraḥ - the Lord.\n\nIn this play the Lord is the hero.\n";
        let l = said("Lalita-madhava", all);
        assert_eq!(l.iter().map(|v| v.0.as_str()).collect::<Vec<_>>(), ["Lalita-mādhava 1.1", "Lalita-mādhava 2.1.1", "Lalita-mādhava 2.2.1", "Lalita-mādhava"]);
        assert_eq!(l[0].2.as_deref(), Some("(Bows down.) Let us offer our respectful obeisances to the dark cloud of Lord Kṛṣṇa."));
        assert!(l[1].1.starts_with("kusuma-racana-cuñcur niṣkuṭānām akāle\npariṇata-matir"));
        assert_eq!(l[2].1, "naṭatā kirāta-rājaṁ\nnihatya raṅga-sthale kalānidhinā\nsamaye tena vidheyaṁ\nguṇavati  tārā-kara-grahaṇam".replace("  ", " "));
        assert_eq!(l[2].2.as_deref(), Some("… have killed the king of the hunters, and He will take the hand of the star."));
        assert!(l[3].1.ends_with("harir\nlīlayā lalita-bhāvam ayayau"));
        assert!(is_play("Lalita-mādhava") && !is_play("Stavāvalī"));
    }
}
