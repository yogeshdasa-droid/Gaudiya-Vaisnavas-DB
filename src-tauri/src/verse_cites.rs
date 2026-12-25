//! The reference of a verse as the books write it («(Caitanya-candrāmṛta 88)», «Bhag. 10.14.8», «CC Antya 16.1»), read
//! into one way of saying it: its work and its numbers (Whisper, 25-12-2026: a data base of verses, as the Vedabase).

use crate::verse_index::letters;
use regex::Regex;
use std::sync::LazyLock;

#[derive(Clone, Debug, PartialEq)]
pub struct Cite {
    /// «Brahma-saṁhitā», «CC Ādi»…
    pub work: String,
    /// «5.29», «88», or nothing
    pub nums: String,
}

impl Cite {
    pub fn shown(&self) -> String {
        if self.nums.is_empty() { self.work.clone() } else { format!("{} {}", self.work, self.nums) }
    }
}

/// How each work is known: its letters (longer names before the ones inside them), and its name.
const WORKS: &[(&str, &str)] = &[
    ("caitanyacandramrta", "Caitanya-candrāmṛta"),
    ("caitanyabhagavat", "CB"),
    ("caitanyacaritamrta", "CC"),
    ("caitanyacandrodaya", "Caitanya-candrodaya-nāṭaka"),
    ("caitanyamangala", "Caitanya-maṅgala"),
    ("brhadbhagavatamrta", "Bṛhad-bhāgavatāmṛta"),
    ("brihadbhagavatamrita", "Bṛhad-bhāgavatāmṛta"),
    ("laghubhagavatamrta", "Laghu-bhāgavatāmṛta"),
    ("bhaktirasamrtasindhu", "BRS"),
    ("ujjvalanilamani", "Ujjvala-nīlamaṇi"),
    ("brahmasamhita", "Brahma-saṁhitā"),
    ("brahmasutra", "Vedānta-sūtra"),
    ("vedantasutra", "Vedānta-sūtra"),
    ("haribhaktivilasa", "HBV"),
    ("haribhaktisudhodaya", "Hari-bhakti-sudhodaya"),
    ("padyavali", "Padyāvalī"),
    ("stotraratna", "Stotra-ratna"),
    ("vilapakusumanjali", "Vilāpa-kusumāñjali"),
    ("radharasasudhanidhi", "Rādhā-rasa-sudhā-nidhi"),
    ("krsnakarnamrta", "Kṛṣṇa-karṇāmṛta"),
    ("krsnabhavanamrta", "Kṛṣṇa-bhāvanāmṛta"),
    ("govindalilamrta", "Govinda-līlāmṛta"),
    ("gitagovinda", "Gīta-govinda"),
    ("premasamputa", "Prema-sampuṭa"),
    ("premabhakticandrika", "Prema-bhakti-candrikā"),
    ("prematattva", "Prema-tattva"),
    ("manahsiksa", "Manaḥ-śikṣā"),
    ("manasiksa", "Manaḥ-śikṣā"),
    ("upadesamrta", "NOI"),
    ("nectarofinstruction", "NOI"),
    ("siksastaka", "Śikṣāṣṭaka"),
    ("isopanisad", "Īśopaniṣad"),
    ("mundaka", "Muṇḍaka Upaniṣad"),
    ("kathopanisad", "Kaṭha Upaniṣad"),
    ("kathaupanisad", "Kaṭha Upaniṣad"),
    ("svetasvatara", "Śvetāśvatara Upaniṣad"),
    ("taittiriya", "Taittirīya Upaniṣad"),
    ("chandogya", "Chāndogya Upaniṣad"),
    ("brhadaranyaka", "Bṛhad-āraṇyaka Upaniṣad"),
    ("gopalatapani", "Gopāla-tāpanī Upaniṣad"),
    ("kalisantarana", "Kali-santaraṇa Upaniṣad"),
    ("brhannaradiya", "Bṛhan-nāradīya Purāṇa"),
    ("naradiyapurana", "Nāradīya Purāṇa"),
    ("naradapancaratra", "Nārada-pañcarātra"),
    ("padmapurana", "Padma Purāṇa"),
    ("visnupurana", "Viṣṇu Purāṇa"),
    ("skandapurana", "Skanda Purāṇa"),
    ("garudapurana", "Garuḍa Purāṇa"),
    ("brahmavaivarta", "Brahma-vaivarta Purāṇa"),
    ("brahmandapurana", "Brahmāṇḍa Purāṇa"),
    ("varahapurana", "Varāha Purāṇa"),
    ("adipurana", "Ādi Purāṇa"),
    ("matsyapurana", "Matsya Purāṇa"),
    ("kurmapurana", "Kūrma Purāṇa"),
    ("agnipurana", "Agni Purāṇa"),
    ("vayupurana", "Vāyu Purāṇa"),
    ("harivamsa", "Hari-vaṁśa"),
    ("mahabharata", "Mahābhārata"),
    ("ramayana", "Rāmāyaṇa"),
    ("hitopadesa", "Hitopadeśa"),
    ("canakya", "Cāṇakya-nīti"),
    ("manusamhita", "Manu-saṁhitā"),
    ("satvatatantra", "Sātvata-tantra"),
    ("gautamiyatantra", "Gautamīya-tantra"),
    ("vrndavanamahimamrta", "Vṛndāvana-mahimāmṛta"),
    ("navadvipasataka", "Navadvīpa-śataka"),
    ("stavamrtalahari", "Stavāmṛta-laharī"),
    ("stavamala", "Stava-mālā"),
    ("stavavali", "Stavāvalī"),
    ("sankalpakalpadruma", "Saṅkalpa-kalpadruma"),
    ("camatkaracandrika", "Camatkāra-candrikā"),
    ("madhuryakadambini", "Mādhurya-kādambinī"),
    ("ragavartmacandrika", "Rāga-vartma-candrikā"),
    ("gauraganoddesa", "Gaura-gaṇoddeśa-dīpikā"),
    ("radhakrsnaganoddesa", "Rādhā-kṛṣṇa-gaṇoddeśa-dīpikā"),
    ("lalitamadhava", "Lalita-mādhava"),
    ("vidagdhamadhava", "Vidagdha-mādhava"),
    ("danakelikaumudi", "Dāna-keli-kaumudī"),
    ("muktacarita", "Muktā-carita"),
    ("hamsaduta", "Haṁsadūta"),
    ("uddhavasandesa", "Uddhava-sandeśa"),
    ("mukundamala", "Mukunda-mālā-stotra"),
    ("bhaktisandarbha", "Bhakti-sandarbha"),
    ("tattvasandarbha", "Tattva-sandarbha"),
    ("krsnasandarbha", "Kṛṣṇa-sandarbha"),
    ("bhagavatsandarbha", "Bhagavat-sandarbha"),
    ("pritisandarbha", "Prīti-sandarbha"),
    ("paramatmasandarbha", "Paramātma-sandarbha"),
    ("jaivadharma", "Jaiva-dharma"),
    ("bhajanarahasya", "Bhajana-rahasya"),
    ("dasamula", "Daśa-mūla-tattva"),
    ("saranagati", "Śaraṇāgati"),
    ("gitavali", "Gītāvalī"),
    ("gitamala", "Gīta-mālā"),
    ("kalyanakalpataru", "Kalyāṇa-kalpa-taru"),
    ("prarthana", "Prārthanā"),
    ("jagannathastaka", "Jagannāthāṣṭaka"),
    ("damodarastaka", "Dāmodarāṣṭaka"),
    ("gurvastaka", "Gurvaṣṭaka"),
    ("gurudevastaka", "Gurvaṣṭaka"),
    ("vrndadevyastaka", "Vṛndā-devy-aṣṭaka"),
    ("bhagavadg", "BG"),
    ("gitamahatmya", "Gītā-māhātmya"),
    ("srimadbhagavat", "SB"),
    ("shrimadbhagavat", "SB"),
];

/// The abbreviations: a word that is only that.
const SHORT: &[(&str, &str)] = &[
    ("cc", "CC"), ("cb", "CB"), ("sb", "SB"), ("bhag", "SB"), ("bhagavatam", "SB"), ("bhagavata", "SB"), ("bg", "BG"), ("gita", "BG"), ("brs", "BRS"),
    ("bs", "Brahma-saṁhitā"), ("noi", "NOI"), ("hbv", "HBV"), ("un", "Ujjvala-nīlamaṇi"), ("ccm", "Caitanya-candrāmṛta"), ("bb", "Bṛhad-bhāgavatāmṛta"),
    ("isopanisad", "Īśopaniṣad"), ("mundaka", "Muṇḍaka Upaniṣad"), ("katha", "Kaṭha Upaniṣad"),
];

static NUMS: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"\d{1,3}(?:\s?[.:]\s?\d{1,3}){0,3}(?:\s?[-–]\s?\d{1,3})?").unwrap());

/// The work named in some words, and whether it is one of the known ones.
fn known(name: &str) -> Option<&'static str> {
    let l = letters(name);
    if let Some((_, shown)) = WORKS.iter().find(|(key, _)| l.contains(key)) {
        return Some(shown);
    }
    let mut words = name.split(|c: char| !(c.is_alphabetic() || c == '\u{301}')).filter(|w| !w.is_empty()).map(letters);
    words.find_map(|w| SHORT.iter().find(|(key, _)| *key == w).map(|(_, shown)| *shown))
}

/// Whether it is one of the works known by name, and not some words that looked like one.
pub fn is_known(work: &str) -> bool {
    work.starts_with("CB ") || WORKS.iter().chain(SHORT).any(|(_, shown)| *shown == work)
}

/// The part of the Caitanya-caritāmṛta, or of the Caitanya-bhāgavata.
fn lila(name: &str) -> Option<&'static str> {
    let l = letters(name);
    if l.contains("adi") { Some("Ādi") } else if l.contains("madhya") { Some("Madhya") } else if l.contains("antya") { Some("Antya") } else { None }
}

/// Words that have a number after them and are no work.
const NO_WORK: &[&str] = &[
    "chapter", "text", "texts", "verse", "verses", "page", "part", "volume", "vol", "canto", "lecture", "class", "note", "section", "capitulo", "verso", "texto", "pagina",
    "figure", "table", "day", "act", "january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december", "in", "on", "the",
    "edition", "song", "cancion", "number", "no", "phone", "tel", "circa", "born", "age",
];

/// «Śrī Caitanya-candrāmṛta (88), Śrī Prabodhānanda Sarasvatī» → Caitanya-candrāmṛta 88. None: it is no reference.
pub fn read(raw: &str) -> Option<Cite> {
    let raw = raw.trim();
    // several, one after another: «BRS 1.1.11/CC Madhya 19.167»
    let first = raw.split(['/', ';']).next().unwrap_or(raw).trim();
    let digits = first.find(|c: char| c.is_ascii_digit());
    let name = first[..digits.unwrap_or(first.len())].trim_matches(|c: char| !c.is_alphanumeric()).trim();
    let nums = digits
        .and_then(|d| NUMS.find(&first[d..]))
        .map(|m| m.as_str().chars().filter(|c| !c.is_whitespace()).map(|c| if c == ':' { '.' } else if c == '–' { '-' } else { c }).collect::<String>())
        // «13.081» → «13.81»
        .map(|n| n.split_inclusive(['.', '-']).map(|p| p.trim_start_matches('0')).collect::<String>())
        .unwrap_or_default();
    if let Some(work) = known(if name.is_empty() { first } else { name }) {
        let parts = nums.split('.').count();
        let chapter = order(&nums).first().copied().unwrap_or(0);
        return Some(match work {
            "CC" | "CB" => {
                let part = lila(first)?;
                if parts < 2 {
                    return None;
                }
                Cite { work: format!("{work} {part}"), nums }
            }
            "SB" if parts != 3 => return None,
            "BG" if parts != 2 => return None,
            // (it has four parts, and each one its chapters: «80.57» is a page of some book)
            "BRS" if parts < 3 || chapter > 4 => Cite { work: work.to_string(), nums: String::new() },
            "Manaḥ-śikṣā" if chapter > 12 => return None,
            _ => Cite { work: work.to_string(), nums },
        });
    }
    // another work: a name with its number
    let words: Vec<&str> = name.split_whitespace().collect();
    let l = letters(name);
    let no = words.iter().any(|w| NO_WORK.contains(&letters(w).as_str()));
    let year = first.split(|c: char| !c.is_ascii_digit()).any(|n| n.len() > 3);
    if nums.is_empty() || year || no || l.len() < 7 || words.len() > 6 || name.chars().count() > 60 || !(name.contains('-') || words.len() > 1) || !name.chars().all(|c| c.is_alphabetic() || " -’'.,\u{301}\u{303}".contains(c)) || !name.chars().any(|c| !c.is_ascii() || c == '-') {
        return None;
    }
    if !words.iter().all(|w| w.chars().next().is_some_and(|c| c.is_uppercase()) || matches!(*w, "of" | "the" | "de" | "la")) {
        return None;
    }
    let work = name.trim_start_matches("Śrīmad ").trim_start_matches("Śrī ").trim_start_matches("Śrīla ").to_string();
    Some(Cite { work, nums })
}

/// How some works are called for short when they are looked for.
const TYPED: &[(&str, &str)] = &[
    ("vilapa", "Vilāpa-kusumāñjali"), ("vk", "Vilāpa-kusumāñjali"), ("pbc", "Prema-bhakti-candrikā"), ("gl", "Govinda-līlāmṛta"), ("rrs", "Rādhā-rasa-sudhā-nidhi"),
    ("rrsn", "Rādhā-rasa-sudhā-nidhi"), ("kk", "Kṛṣṇa-karṇāmṛta"), ("gg", "Gīta-govinda"), ("lbh", "Laghu-bhāgavatāmṛta"), ("brs", "BRS"), ("ms", "Manaḥ-śikṣā"),
];

static REFERENCE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^(\D{2,60}?)[\s,.]*(\d{1,3}(?:[\s.,:]+\d{1,3}){0,3})(?:\s?[-–]\s?\d{1,3})?$").unwrap());

/// A reference typed to go to it, in any spelling: «cb madhya 28.200», «brahma samhita 5.29», «vilapa 7», «brihad bhagavatamrita 2.3».
pub fn typed(q: &str) -> Option<(String, Vec<u32>)> {
    // («Krishna», «Chaitanya», «amrita»: as they are said in English)
    let plain = |s: &str| s.replace("sh", "s").replace("ch", "c").replace("ri", "r");
    let m = REFERENCE.captures(q.trim())?;
    let (name, nums) = (m[1].trim(), order(&m[2]));
    let l = plain(&letters(name));
    let words: Vec<String> = name.split(|c: char| !(c.is_alphabetic() || c == '\u{301}')).filter(|w| !w.is_empty()).map(letters).collect();
    // (the whole names first: «chaitanya bhagavata» is not the Bhāgavatam)
    let work = WORKS
        .iter()
        .find(|(key, _)| l.contains(&plain(key)))
        .map(|(_, shown)| *shown)
        .or_else(|| known(name))
        .or_else(|| TYPED.iter().find(|(key, _)| words.len() == 1 && words[0] == *key).map(|(_, shown)| *shown))?;
    match work {
        "CC" | "CB" => Some((format!("{work} {}", lila(name)?), nums)),
        w => Some((w.to_string(), nums)),
    }
}

/// To put the verses of a work in order: its numbers.
pub fn order(nums: &str) -> Vec<u32> {
    nums.split(|c: char| !c.is_ascii_digit()).filter_map(|n| n.parse().ok()).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn shown(s: &str) -> Option<String> {
        read(s).map(|c| c.shown())
    }

    #[test]
    fn one_way_of_saying_each_reference() {
        for (raw, want) in [
            ("Caitanya-candrāmṛta (88), Śrī Prabodhānanda Sarasvatī", "Caitanya-candrāmṛta 88"),
            ("Caitanya-bhāgavata, Madhya-khaṇḍa (28.200)", "CB Madhya 28.200"),
            ("CB Madhya khaṇḍa 13.081", "CB Madhya 13.81"),
            ("CC Antya 16.1", "CC Antya 16.1"),
            ("Śrī Caitanya-caritāmṛta, Ādi-līlā 2.2", "CC Ādi 2.2"),
            ("BRS 1.1.11/CC Madhya 19.167/MS p. 32", "BRS 1.1.11"),
            ("Bhagavad-gītā 18.66", "BG 18.66"),
            ("Gītā 9:22", "BG 9.22"),
            ("Śrīmad-Bhāgavatam (10.14.8)", "SB 10.14.8"),
            ("Bhāg. 1.2.6", "SB 1.2.6"),
            ("Padyāvalī (74)", "Padyāvalī 74"),
            ("Stotra-Ratnam 5, Śrī Yamunācārya", "Stotra-ratna 5"),
            ("Bṛhan-nāradīya Purāṇa 38.126", "Bṛhan-nāradīya Purāṇa 38.126"),
            ("Śrī Vraja-vilāsa-stava 5", "Vraja-vilāsa-stava 5"),
            ("Padma Purāṇa", "Padma Purāṇa"),
            ("Bhakti-rasāmṛta-sindhu 80.57", "BRS"),
        ] {
            assert_eq!(shown(raw).as_deref(), Some(want), "{raw}");
        }
    }

    #[test]
    fn a_reference_that_is_typed() {
        let t = |q: &str| typed(q).map(|(w, n)| format!("{w} {}", n.iter().map(u32::to_string).collect::<Vec<_>>().join(".")));
        for (q, want) in [
            ("cb madhya 28.200", "CB Madhya 28.200"),
            ("Caitanya-bhāgavata Ādi 1.5", "CB Ādi 1.5"),
            ("chaitanya bhagavata antya 3 12", "CB Antya 3.12"),
            ("brahma samhita 5.29", "Brahma-saṁhitā 5.29"),
            ("vilapa 7", "Vilāpa-kusumāñjali 7"),
            ("brihad bhagavatamrita 2.3", "Bṛhad-bhāgavatāmṛta 2.3"),
            ("krishna-karnamrita 1", "Kṛṣṇa-karṇāmṛta 1"),
            ("brs 1.2.255-6", "BRS 1.2.255"),
            ("Padyāvalī 74", "Padyāvalī 74"),
        ] {
            assert_eq!(t(q).as_deref(), Some(want), "{q}");
        }
        for q in ["govardhana 5", "Kṛṣṇa 1", "cb 28.200", "#1139", "Vilāpa-kusumāñjali", "mathura 1994"] {
            assert_eq!(t(q), None, "{q}");
        }
    }

    #[test]
    fn what_is_no_reference() {
        for raw in ["Chapter 5", "He said 5 times", "Kṛṣṇa", "Lecture 12", "the holy name", "SB 10.14", "Caitanya-caritāmṛta", "Mathurā 23 May 1994"] {
            assert_eq!(shown(raw), None, "{raw}");
        }
    }
}
