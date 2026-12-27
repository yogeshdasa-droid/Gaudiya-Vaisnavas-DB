//! What the reader of verses finds in the texts and is not a verse, or not the whole of its translation (Whisper, 25-12-2026,
//! «hacemos lo que falta»): the contents page of a book, the list of the first lines of its verses, the word for word of a
//! verse that is in the page before, a sentence in Spanish or in English with some word in Sanskrit, and pieces of a line.

use crate::verse_books::in_english;
use crate::verse_cites;
use crate::verse_index::letters;
use crate::verse_read::syllables;
use regex::Regex;
use std::sync::LazyLock;

/// «Māyā-shakti ........ 31», «The Lord is not Impersonal . . . . .19»
static DOTS: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?:\. ?){4}").unwrap());
static DASH: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"[-–—]+").unwrap());
/// «2.40», «1.1.23»
static PLACE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"\d{1,3}\.\d{1,3}(?:\.\d{1,3})?(?:[-–]\d{1,3})?(?:/\S+(?: ch\. ?\d+)?)?[)\]]?[\s:,–—-]+").unwrap());
static SCRIPTURE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^\p{Lu}[^\s.,:;]*(?: \p{Lu}[^\s.,:;]*)? (?:Purāṇa|Saṁhitā|Upaniṣad|Tantra)[:,]? ").unwrap());

static LABEL: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^\W*(?:TRANSL.{0,3}TION|Translation|TRADUCCI[OÓ]N|Traducción)\s*(?:[;:.—–-]\s*)*(?:\s|$|\b)").unwrap());
static COLOPHON: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?:lahari|adhyaya|sampurnam|samapta|paricched|vilasa)[a-z]{0,24}$").unwrap());

const OF_A_MEANING: &[&str] = &["the", "of", "in", "with", "from", "to", "by", "and", "a", "an", "thus", "is", "are", "who", "one", "on", "his", "her", "my", "your", "this", "that", "they", "for", "also", "not", "which", "very", "all"];
const SPANISH: &[&str] = &["el", "los", "las", "que", "del", "por", "con", "una", "un", "es", "como", "al", "más", "pero", "este", "esta", "denomina", "significa"];

/// A «verse» that no book names, translates or explains, and that is none. `texts`: in how many it is.
pub fn is_none(v: &str, texts: usize) -> bool {
    DOTS.is_match(v) || is_colophon(v) || (texts < 3 && is_unreadable(v)) || is_word_for_word(v) || is_list(v) || in_other_words(v) || (texts < 2 && !v.contains('\n') && syllables(v) < 12 && !is_mantra(v))
}

/// «iti śrī-bhakti-rasāmṛta-sindhau … laharī prathamā»: the end of a chapter
pub fn is_colophon(v: &str) -> bool {
    let l = letters(v);
    l.starts_with("itisri") && l.len() < 220 && COLOPHON.is_match(&l)
}

/// A page that was badly scanned: «nṛma mudrā cihnādi … se€."i gūkta samasta /ak;ayavatij'ieyṛ. t/ktṛnye»
fn is_unreadable(v: &str) -> bool {
    let c: Vec<char> = v.chars().collect();
    let odd = c.iter().filter(|c| "$„%&#=+~^¿°£€§<>{}\\@¢ø¡±".contains(**c)).count();
    let inside = c.windows(3).filter(|w| w[0].is_lowercase() && w[2].is_alphabetic() && (w[1].is_ascii_digit() || w[1].is_uppercase() && w[2].is_lowercase() || "!?;/$".contains(w[1]))).count();
    odd + inside >= 2
}

/// «idaṁ ācamanīyaṁ aiṁ gurave namaḥ»: short, and whole
fn is_mantra(v: &str) -> bool {
    v.split_whitespace().any(|w| matches!(letters(w).as_str(), "om" | "namah" | "namo" | "nama" | "svaha" | "klim" | "aim" | "hrim" | "srim" | "gam" | "phat" | "hum" | "vasat" | "gayatri" | "vidmahe" | "dhimahi" | "pracodayat"))
}

/// «kālindīṁ - Yamunā; tapana - the sun; udbhavāṁ - born; giri -», «iti-thus; śrī-kṛṣṇa-dvaipāyanasya-of»
fn is_word_for_word(v: &str) -> bool {
    let pieces: Vec<&str> = v.split(';').map(str::trim).filter(|p| !p.is_empty()).collect();
    let meaning = |p: &str| DASH.split(p).last().map(|m| m.trim().trim_matches(['.', ',', '"', '\'']).to_string()).filter(|_| DASH.is_match(p));
    let plain = |m: &String| m.is_empty() || m.is_ascii() && m.len() > 1;
    let said = pieces.iter().filter(|p| meaning(p).as_ref().is_some_and(plain)).count();
    let english = pieces.iter().filter_map(|p| meaning(p)).any(|m| m.to_lowercase().split(' ').any(|w| OF_A_MEANING.contains(&w)));
    let apart = pieces.iter().filter(|p| p.contains(" - ") || p.contains(" – ") || p.contains(" — ")).count();
    pieces.len() >= 2 && said * 10 >= pieces.len() * 6 && (english || apart >= 2)
}

/// The first lines of several verses, in the order of the alphabet: a page of the index of a book.
fn is_list(v: &str) -> bool {
    let first: Vec<String> = v.lines().map(|l| letters(l).chars().take(10).collect::<String>()).filter(|l| !l.is_empty()).collect();
    first.len() >= 3 && first.windows(2).all(|w| w[0] < w[1] && w[0].chars().next() == w[1].chars().next())
}

fn in_other_words(v: &str) -> bool {
    let words = v.split_whitespace().map(|w| w.trim_matches(|c: char| !c.is_alphabetic()).to_lowercase());
    in_english(v) || words.filter(|w| SPANISH.contains(&w.as_str())).collect::<std::collections::HashSet<_>>().len() >= 2
}

/// A translation without the reference that goes before it («Bhagavad-gītā 2.40 On this path…», «Padma Purāṇa Just as milk…»)
/// nor the sentence that introduces what comes next («… Next, Śrī Rūpa Gosvāmī says:»). None: it was only that.
pub fn translation(t: &str) -> Option<String> {
    let mut t = t.trim();
    // («TRANSLATION ; An example: …»: the title of the paragraph, read as its first word)
    if let Some(m) = LABEL.find(t) {
        let rest = &t[m.end()..];
        if rest.is_empty() {
            return None;
        }
        if !rest.starts_with(char::is_lowercase) {
            t = rest;
        }
    }
    let begins = |r: &str| r.trim_start_matches(['“', '"', '‘', '¡', '¿', '[']).starts_with(char::is_uppercase) && r.split(' ').count() >= 4;
    if let Some(m) = PLACE.find(t).filter(|m| m.start() <= 80) {
        let (name, rest) = (t[..m.start()].trim(), &t[m.end()..]);
        let sentence = name.contains(['!', '?', '“', '"', ',']) && !name.contains(", Ā") && !name.contains(", A") && !name.contains(", M") || name.contains(". ") || name.split_whitespace().count() > 7;
        let said = name.split_whitespace().next().is_some_and(|w| w.starts_with(char::is_lowercase) || matches!(w, "In" | "As" | "The" | "This" | "From" | "En" | "El" | "La" | "See" | "Of" | "And"));
        let known = verse_cites::read(&t[..m.end()]).is_some_and(|c| verse_cites::is_known(&c.work) || c.work.starts_with("CC "));
        if !sentence && !said && known && begins(rest) {
            t = rest;
        }
    } else if let Some(m) = SCRIPTURE.find(t).filter(|m| begins(&t[m.end()..])) {
        t = &t[m.end()..];
    }
    if t.ends_with(':') {
        let end = t.char_indices().filter(|(i, c)| matches!(c, '.' | '!' | '?' | '”' | '"') && t[i + c.len_utf8()..].starts_with(' ')).map(|(i, c)| i + c.len_utf8()).next_back();
        match end {
            Some(i) if i >= 60 => t = &t[..i],
            _ if t.chars().count() < 120 => return None,
            _ => {}
        }
    }
    Some(t.trim().to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_label_of_a_translation() {
        for (t, is) in [
            ("TRANSLATION ; An example: Dancing with His friends.", Some("An example: Dancing with His friends.")),
            ("Traducción Aquel que realiza actos virtuosos.", Some("Aquel que realiza actos virtuosos.")),
            ("TRANSLA'TION “One should know.”", Some("“One should know.”")),
            ("Translation same as for Gurvaṣṭakam.", Some("Translation same as for Gurvaṣṭakam.")),
            ("Translations are many.", Some("Translations are many.")),
            ("TRANSLATION", None),
        ] {
            assert_eq!(translation(t).as_deref(), is);
        }
    }

    #[test]
    fn what_is_no_verse() {
        for v in [
            "The Lord is not Impersonal . . . . . . . . . . . . . . . . . . .19",
            "hetur jīvo ‘sya sargṛder..........................................173\nidaμ śata-sahasrṛd dhi.............................76",
            "kālindīṁ - Yamunā; tapana - the sun; udbhavāṁ - born; giri -",
            "apāntaratamah-apantaratama; iti-thus; śrī-kṛṣṇa-dvaipāyanasya-of",
            "tīram-the shore; su-śobhitam-decorated; candanāguru-kastūrī-vāyunā-with",
            "ghrāṇena gandhaṁ rasanena\ngrāmādhikāri-viprasya\ngūḍhā vaiṣṇava-siddhānta\nguṇa-doṣau māyayaiva",
            "Śrī Bhāgavatāmṛtam es la esencia más dulce del bhāgavata śāstra",
            "Es sabido que la agresividad casi siempre va ligada al miedo. Sólo se",
            "daiteyā yakṣa-rakṣāṁsi",
            "iti śrī-śrī-bhakti-rasāmṛta-sindhau paścima-vibhāge mukhya-bhakti-rasa-pañcaka-nirūpaṇe vatsala-bhakti-rasa-laharī caturthī",
            "nṛma mudrā cihnādi dbāranāni ltdasi tad upakārakṛyi, vaisnava-se€.\"i gūkta samasta /ak;ayavatij'ieyṛ. t/ktṛnye",
            "kāmyānālil karmavālil nyāsmit sannyāsmil kavayo vidul.l sarva-karma-phala-tyāgmil prāhus tyāgmil vicak}mgāl.l = sa#",
        ] {
            assert!(is_none(v, 1), "{v}");
        }
        for v in [
            "gaura-bhagavat-pādāḥ\ngaurāṅga-nāma-gītena\ngatāv api na muñcanti",
            "na dhanaṁ na janaṁ na sundarīṁ\nkavitāṁ vā jagad-īśa kāmaye\nmama janmani janmanīśvare\nbhavatād bhaktir ahaitukī tvayi",
            "aghāsura vadhe kṛṣṇa - ei sarpasthalī;\naghavana nāma loke kohoye ‘sapaulī’\nethā puṣpa varṣe deva jaya-dhvani kore",
            "kṛṣṇādibhir vibhāvādyair gatair anubhavādhvani; prauḍhānanda-camatkāra-kāṣṭhām\nāpadyate parām",
            "eke mora jīrṇā tari, tomāra yauvana bhāri, tāhe tumi",
            // (with one letter badly read it can still be read)
            "te mukhāmbhojam avyakta-n^lair vṛtaṁ kuntalaiḥ snigdha-raktaiś ca gopyā",
            "iti śrī-kṛṣṇa-caitanya-dayālutvaṁ vilokyatām\nyasya prasāda-mātreṇa pāṣāṇo’pi vilīyate",
        ] {
            assert!(!is_none(v, 1), "{v}");
        }
        // a short one that several books have is something that is said, and a mantra is whole as it is
        assert!(!is_none("vāsudevaḥ sarvam iti", 5) && !is_none("eṣa dhūpaḥ aiṁ gurave namaḥ", 1));
    }

    #[test]
    fn only_the_translation() {
        for (t, want) in [
            ("Bhagavad-gīta 2.40 On this path of bhakti, there is no waning or loss.", Some("On this path of bhakti, there is no waning or loss.")),
            ("Caitanya-caritamrta, Madhya 22.39 Whenever Kṛṣṇa is requested to fulfill one’s desire, He undoubtedly does so.", Some("Whenever Kṛṣṇa is requested to fulfill one’s desire, He undoubtedly does so.")),
            ("Padma Purāṇa/Bhakti-rasāmṛta-sindhu 1.1.23/BTV ch. 3 For those who have undeviating attachment for bhakti.", Some("For those who have undeviating attachment for bhakti.")),
            ("(B.R.S. 1.2.244) - \"These five extraordinary practices have such an inconceivable power.\"", Some("\"These five extraordinary practices have such an inconceivable power.\"")),
            ("Padma Purāṇa Just as milk touched by the lips of a serpent has a poisonous effect.", Some("Just as milk touched by the lips of a serpent has a poisonous effect.")),
            // it is part of what is said
            ("In Bhagavad-gītā 2.40 Kṛṣṇa says that there is no loss.", Some("In Bhagavad-gītā 2.40 Kṛṣṇa says that there is no loss.")),
            ("The Padma Purāṇa says that the Lord is not different from His name.", Some("The Padma Purāṇa says that the Lord is not different from His name.")),
            // what introduces the next one
            ("The symptoms of an uttama-adhikārī in vaidhī-bhakti are:", None),
            ("“One who has seen the Lord even once in his life is not born again.” Next, Śrī Rūpa Gosvāmī says:", Some("“One who has seen the Lord even once in his life is not born again.”")),
        ] {
            assert_eq!(translation(t).as_deref(), want, "{t}");
        }
    }
}
