//! The books in Spanish that say which verses each piece is of, with no more than its number: the Caitanya-bhāgavata, that is in
//! prose («<small>12–13</small> Otros pensaban que…», put there by comparing it with the English one: scripts/datos/taller/cb-versos.mjs),
//! and the two of the Bṛhad-bhāgavatāmṛta («::: verse 1.20–23», its lines and, in bold letters, the translation of all of them). What
//! they say goes to those verses by their number: the base of verses has them from the books in English.

use crate::verse_books::paragraphs;
use crate::verse_index::letters;
use regex::Regex;
use std::collections::{HashMap, HashSet};
use std::sync::LazyLock;

/// What a book says of one verse, or of several together.
#[derive(Debug, Clone, PartialEq)]
pub struct Told {
    pub from: u32,
    pub to: u32,
    pub section: i64,
    pub text: String,
}

/// By the work and the chapter: «CB Ādi 5», «Bṛhad-bhāgavatāmṛta 1.1».
pub type Chapters = HashMap<String, Vec<Told>>;

static CHAPTER: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^#+ (Ādi|Madhya|Antya) (\d{1,2})\. ").unwrap());
/// «<small>12</small>», «<small>12–13</small>»; and those that end what goes before and say nothing: «≈12» (a doubtful one), «·»
static MARK: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"<small>(?:([≈·])[^<]{0,9}|(\d{1,3})(?:[–-](\d{1,3}))?)</small>").unwrap());
static VERSE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?m)^::: verse (\d{1,2})\.(\d{1,3})(?:[–-](\d{1,3}))?[ \t]*\n(?:[\s\S]*?\n)??:::[ \t]*$").unwrap());

fn plain(s: &str) -> String {
    s.replace(['*', '\\', '_'], "").split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Adds what the book says, if it is one of these.
pub fn read<S: AsRef<str>>(title: &str, secs: &[(i64, S)], out: &mut Chapters) {
    let t = letters(title);
    if t.contains("caitanyabhagavataespanol") {
        for (section, text) in secs {
            let text = text.as_ref();
            let Some(c) = CHAPTER.captures(text) else { continue };
            let list = out.entry(format!("CB {} {}", &c[1], &c[2])).or_default();
            let marks: Vec<_> = MARK.captures_iter(text).collect();
            for (i, m) in marks.iter().enumerate() {
                let Some(from) = m.get(2).and_then(|n| n.as_str().parse().ok()) else { continue };
                let to = m.get(3).and_then(|n| n.as_str().parse().ok()).unwrap_or(from);
                let text = plain(&text[m.get(0).unwrap().end()..marks.get(i + 1).map_or(text.len(), |n| n.get(0).unwrap().start())]);
                if !text.is_empty() {
                    list.push(Told { from, to, section: *section, text });
                }
            }
        }
    }
    let canto = if t.contains("bhagavatamrtaprimercanto") { 1 } else if t.contains("bhagavatamrtasegundocanto") { 2 } else { return };
    for (section, text) in secs {
        let text = text.as_ref();
        for m in VERSE.captures_iter(text) {
            let end = m.get(0).unwrap().end();
            let said: Vec<&str> = paragraphs(&text[end..], end).into_iter().map(|(a, b)| &text[a..b]).take_while(|p| p.starts_with("**") && p.ends_with("**") && p.len() > 4).collect();
            let (Ok(from), false) = (m[2].parse(), said.is_empty()) else { continue };
            let to = m.get(3).and_then(|n| n.as_str().parse().ok()).unwrap_or(from);
            out.entry(format!("Bṛhad-bhāgavatāmṛta {canto}.{}", &m[1])).or_default().push(Told { from, to, section: *section, text: plain(&said.join(" ")) });
        }
    }
}

/// What is said of a verse («CB Ādi 5.12»), or of the several of a group («CB Ādi 5.12-13»): its section and its text, that begins with
/// «[12–14]» when it is of more verses than that.
pub fn of(told: &Chapters, reference: &str) -> Option<(i64, String)> {
    let (chapter, numbers) = reference.rsplit_once('.')?;
    let (a, b) = numbers.split_once('-').unwrap_or((numbers, numbers));
    let (a, b): (u32, u32) = (a.parse().ok()?, b.parse().ok()?);
    let mut seen = HashSet::new();
    let l: Vec<&Told> = told.get(chapter)?.iter().filter(|t| t.from <= b && t.to >= a && seen.insert((t.from, t.to, &t.text))).collect();
    let (from, to) = (l.iter().map(|t| t.from).min()?, l.iter().map(|t| t.to).max()?);
    let text = l.iter().map(|t| t.text.as_str()).collect::<Vec<_>>().join(" ");
    Some((l[0].section, if from < a || to > b { format!("[{from}–{to}] {text}") } else { text }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_prose_with_the_numbers_of_its_verses() {
        let text = "## Ādi 9. La infancia y las peregrinaciones (1–99)\n\n<small>9</small> El sonido de ese rugido llenó el universo.\n\nAlgunos especulaban: “Un trueno”. <small>10–11</small> Otros pensaban *que era* un desastre. <small>≈12</small> Dudoso. <small>13</small> El Señor <small>·</small> Nada.";
        let mut told = Chapters::new();
        read("Caitanya Bhagavata - Espanol", &[(1, "## Introducción\n\n<small>9</small> Nada."), (21, text)], &mut told);
        assert_eq!(told.len(), 1);
        assert_eq!(of(&told, "CB Ādi 9.9"), Some((21, "El sonido de ese rugido llenó el universo. Algunos especulaban: “Un trueno”.".into())));
        // of several verses together: each one of them has it, and it says so
        assert_eq!(of(&told, "CB Ādi 9.11"), Some((21, "[10–11] Otros pensaban que era un desastre.".into())));
        assert_eq!(of(&told, "CB Ādi 9.10-11"), Some((21, "Otros pensaban que era un desastre.".into())));
        assert_eq!(of(&told, "CB Ādi 9.12"), None);
        assert_eq!(of(&told, "CB Ādi 9.13"), Some((21, "El Señor".into())));
        assert_eq!(of(&told, "CB Madhya 9.9"), None);
    }

    #[test]
    fn several_verses_with_one_translation() {
        let text = "## 1. Bhauma (1.20–39)\n\n::: verse 1.20–21\nmātar yady api kale (20)\nguroḥ prasādatas tasya (21)\n:::\n\n**Śrī Parīkṣit dijo: “¡Oh, *madre*!”**\n\n**“Por favor escúchalo”.**\n\n**Dig-darśinī-ṭīkā:** “Aunque mi tiempo…\n\n::: verse 1.22\n\n:::\n\n**Oh Vaiṣṇavas, escuchad.**\n\n::: verse\nnigama-kalpa-taror\n:::\n\n**Título**";
        let mut told = Chapters::new();
        read("Sri brihad bhagavatamrta (Primer canto) - Español", &[(8, text)], &mut told);
        assert_eq!(of(&told, "Bṛhad-bhāgavatāmṛta 1.1.21"), Some((8, "[20–21] Śrī Parīkṣit dijo: “¡Oh, madre!” “Por favor escúchalo”.".into())));
        assert_eq!(of(&told, "Bṛhad-bhāgavatāmṛta 1.1.22"), Some((8, "Oh Vaiṣṇavas, escuchad.".into())));
        assert_eq!(told["Bṛhad-bhāgavatāmṛta 1.1"].len(), 2);
    }

    #[test]
    fn the_other_books_say_nothing_here() {
        let mut told = Chapters::new();
        read("Sri Brihad Bhagavatamrtam, Canto 2, Part 1", &[(1, "::: verse 1.1\na\n:::\n\n**B.**")], &mut told);
        assert!(told.is_empty());
    }
}
