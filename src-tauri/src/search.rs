//! Query parsing and all read-side queries used by the UI.

use crate::fold::fold_text;
use crate::text::{self, Term};
use rusqlite::types::Value;
use rusqlite::{params, params_from_iter, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};

// ---------------------------------------------------------------- query parsing

/// Folded English / Spanish function words (see `fold_word`: "the" stays "the").
const STOPWORDS: &[&str] = &[
    "a", "an", "and", "are", "as", "at", "be", "been", "but", "by", "for", "from", "had", "has", "have", "he",
    "her", "his", "i", "in", "is", "it", "its", "me", "my", "not", "of", "on", "or", "our", "so", "that", "te",
    "the", "their", "them", "they", "tis", "to", "us", "vas", "ve", "vere", "vhat", "vhen", "vho", "vill", "vith", "vhic", "vould", "could", "sould", "also",
    "you", "your", "this", "these", "those", "there", "then", "than", "into", "if", "all", "can", "do", "does",
    "al", "como", "con", "de", "del", "el", "en", "es", "esta", "este", "ha", "la", "las", "lo", "los", "mas",
    "me", "mi", "no", "o", "para", "pero", "por", "que", "se", "si", "sin", "su", "sus", "un", "una", "uno", "y", "ya",
];

fn is_stopword(t: &str) -> bool {
    STOPWORDS.contains(&t)
}

#[derive(Clone)]
struct Clause {
    tokens: Vec<String>,
    prefix: bool,
}

pub struct Parsed {
    /// FTS5 MATCH expression, `None` when there is nothing positive to search.
    pub fts: Option<String>,
    pub terms: Vec<Term>,
    /// the words one after the other, when they are two or more («guru tattva», a verse, a sentence): the texts that have
    /// them so go first
    pub phrase: Option<(String, Vec<Term>)>,
}

/// What is typed, read: groups of OR-ed clauses, all of them needed; and what must not be there.
#[derive(Default)]
struct Query {
    groups: Vec<Vec<Clause>>,
    negs: Vec<Clause>,
}

pub fn parse_query(q: &str, prefix_all: bool) -> Parsed {
    read_query(q, prefix_all).parsed()
}

/// User syntax: words (all required), "exact phrase", word* (prefix),
/// -word / -"phrase" (exclude), OR between alternatives.
fn read_query(q: &str, prefix_all: bool) -> Query {
    // Typographic / Spanish quotes (pasted from Word, the web, Obsidian…) are
    // phrase quotes too.
    let chars: Vec<char> = q
        .chars()
        .map(|c| if matches!(c, '“' | '”' | '„' | '‟' | '«' | '»' | '″' | '＂') { '"' } else { c })
        .collect();
    let mut i = 0;
    // groups of OR-ed clauses; groups are AND-ed
    let mut groups: Vec<Vec<Clause>> = Vec::new();
    let mut negs: Vec<Clause> = Vec::new();
    let mut pending_or = false;

    while i < chars.len() {
        if chars[i].is_whitespace() {
            i += 1;
            continue;
        }
        let neg = chars[i] == '-' && chars.get(i + 1).is_some_and(|c| !c.is_whitespace());
        if neg {
            i += 1;
        }
        let (raw, quoted) = if chars[i] == '"' {
            let start = i + 1;
            let mut j = start;
            while j < chars.len() && chars[j] != '"' {
                j += 1;
            }
            let s: String = chars[start..j].iter().collect();
            i = (j + 1).min(chars.len());
            (s, true)
        } else {
            let start = i;
            while i < chars.len() && !chars[i].is_whitespace() {
                i += 1;
            }
            (chars[start..i].iter().collect::<String>(), false)
        };
        let mut prefix = prefix_all;
        if i < chars.len() && chars[i] == '*' {
            prefix = true;
            i += 1;
        }
        if !quoted && (raw == "OR" || raw == "|") && !groups.is_empty() {
            pending_or = true;
            continue;
        }
        if raw.ends_with('*') {
            prefix = true;
        }
        let folded = fold_text(&raw);
        let tokens: Vec<String> = folded.split(' ').filter(|t| !t.is_empty()).map(String::from).collect();
        if tokens.is_empty() {
            continue;
        }
        let clause = Clause { tokens, prefix };
        if neg {
            negs.push(clause);
        } else if pending_or {
            groups.last_mut().unwrap().push(clause);
            pending_or = false;
        } else {
            groups.push(vec![clause]);
        }
    }
    Query { groups, negs }
}

fn render(c: &Clause) -> String {
    format!("\"{}\"{}", c.tokens.join(" "), if c.prefix { "*" } else { "" })
}

impl Query {
    fn parsed(&self) -> Parsed {
        let Query { groups, negs } = self;
        // A quoted phrase stays one term so it is highlighted only where its
        // words are together, exactly like the FTS phrase query matches.
        let mut terms: Vec<Term> = groups
            .iter()
            .flatten()
            .map(|c| Term { words: c.tokens.clone(), prefix: c.prefix })
            .collect();
        // Words like "of" / "de" still have to match, but highlighting them
        // everywhere is noise when the query has meaningful words too.
        let noise = |t: &Term| t.words.len() == 1 && !t.prefix && is_stopword(&t.words[0]);
        if terms.iter().any(|t| !noise(t)) {
            terms.retain(|t| !noise(t));
        }
        if groups.is_empty() {
            return Parsed { fts: None, terms, phrase: None };
        }
        let mut expr = groups
            .iter()
            .map(|g| format!("({})", g.iter().map(render).collect::<Vec<_>>().join(" OR ")))
            .collect::<Vec<_>>()
            .join(" AND ");
        if !negs.is_empty() {
            expr = format!("({expr}) NOT ({})", negs.iter().map(render).collect::<Vec<_>>().join(" OR "));
        }
        Parsed { fts: Some(expr), terms, phrase: self.phrase() }
    }

    /// The words of the query as one phrase (as several, when some word has another way of writing it).
    fn phrase(&self) -> Option<(String, Vec<Term>)> {
        if self.groups.len() < 2 || self.groups.iter().any(|g| g.iter().any(|c| c.tokens.len() > 1)) {
            return None;
        }
        let mut all: Vec<Clause> = vec![Clause { tokens: vec![], prefix: false }];
        for g in &self.groups {
            all = all.iter().flat_map(|p| g.iter().map(|c| Clause { tokens: [p.tokens.clone(), c.tokens.clone()].concat(), prefix: c.prefix })).take(16).collect();
        }
        let terms = all.iter().map(|c| Term { words: c.tokens.clone(), prefix: c.prefix }).collect();
        Some((all.iter().map(render).collect::<Vec<_>>().join(" OR "), terms))
    }

    /// The same query with the words of the library that differ in a letter («guruve» → also «gurave»), and which they are.
    fn with_near(&self, conn: &Connection) -> rusqlite::Result<(Query, Vec<String>)> {
        let mut said = vec![];
        let mut groups = self.groups.clone();
        for g in &mut groups {
            if let [Clause { tokens, prefix }] = g.as_slice() {
                if let [word] = tokens.as_slice() {
                    let near = near_words(conn, word)?;
                    let prefix = *prefix;
                    said.extend(near.iter().cloned());
                    g.extend(near.into_iter().map(|w| Clause { tokens: vec![w], prefix }));
                }
            }
        }
        Ok((Query { groups, negs: self.negs.clone() }, said))
    }
}

/// The words of the library (as the search has them): a table of FTS5 that takes no room. The connections that only read
/// have it from when they are opened (readers.rs).
pub const WORDS: &str = "CREATE VIRTUAL TABLE IF NOT EXISTS temp.library_words USING fts5vocab(main, sections_fts, row)";

/// Words with a letter changed, missing or too many (two in the long ones) that many more texts have: the same beginning,
/// at most three.
fn near_words(conn: &Connection, word: &str) -> rusqlite::Result<Vec<String>> {
    let n = word.chars().count();
    if n < 5 || !word.is_ascii() || is_stopword(word) {
        return Ok(vec![]);
    }
    if !conn.query_row("SELECT count(*) > 0 FROM temp.sqlite_master WHERE name = 'library_words'", [], |r| r.get::<_, bool>(0))? {
        conn.execute_batch(WORDS)?;
    }
    let most = if n >= 9 { 2 } else { 1 };
    let mut st = conn.prepare_cached("SELECT term, doc FROM temp.library_words WHERE term >= ?1 AND term < ?2")?;
    let mut rows = st.query([&word[..2], &format!("{}\u{7f}", &word[..2])])?;
    let mut own = 0i64;
    let mut found: Vec<(usize, i64, String)> = vec![];
    while let Some(r) = rows.next()? {
        let term = r.get_ref(0)?.as_str().unwrap_or("");
        if term == word {
            own = r.get(1)?;
        } else if term.len().abs_diff(n) <= most {
            let wrong = distance(word.as_bytes(), term.as_bytes());
            if wrong <= most {
                found.push((wrong, r.get(1)?, term.to_string()));
            }
        }
    }
    found.retain(|f| f.1 >= 3 && f.1 > own * 4);
    found.sort_by(|a, b| a.0.cmp(&b.0).then(b.1.cmp(&a.1)));
    Ok(found.into_iter().take(3).map(|f| f.2).collect())
}

/// How many letters have to be changed, taken away or put for one word to be the other.
fn distance(a: &[u8], b: &[u8]) -> usize {
    let mut row: Vec<usize> = (0..=b.len()).collect();
    for (i, x) in a.iter().enumerate() {
        let mut diag = row[0];
        row[0] = i + 1;
        for (j, y) in b.iter().enumerate() {
            let k = (diag + usize::from(x != y)).min(row[j] + 1).min(row[j + 1] + 1);
            diag = std::mem::replace(&mut row[j + 1], k);
        }
    }
    row[b.len()]
}
// ---------------------------------------------------------------- search

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchParams {
    pub query: String,
    #[serde(default)]
    pub titles_only: bool,
    #[serde(default)]
    pub prefix: bool,
    #[serde(default)]
    pub sort: String, // relevance | title | person
    #[serde(default)]
    pub collections: Vec<String>,
    /// the tab of the results: only these collections («Lectures Gurudeva», «Anthology»)…
    #[serde(default)]
    pub only: Vec<String>,
    /// …or all but these. (Not a filter: the count of each collection and the records are the same in every tab.)
    #[serde(default)]
    pub skip: Vec<String>,
    pub dir: Option<String>,
    pub doc_id: Option<i64>,
    /// only these texts (the issues of a magazine)
    #[serde(default)]
    pub docs: Vec<i64>,
    pub person_id: Option<i64>,
    /// only texts of records in the Guru Paramparā
    #[serde(default)]
    pub parampara_only: bool,
    /// only these kinds of text: "md" (notes), "pdf", "doc" (Word, also docx), "other"
    #[serde(default)]
    pub kinds: Vec<String>,
    #[serde(default)]
    pub offset: i64,
    pub limit: Option<i64>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Hit {
    pub section_id: i64,
    pub doc_id: i64,
    pub ordinal: i64,
    pub sections: i64,
    pub heading: Option<String>,
    pub title: String,
    pub collection: String,
    pub dir: String,
    pub person_id: Option<i64>,
    pub person: Option<String>,
    /// its record is in the Guru Paramparā
    pub tree: bool,
    pub snippet: String,
    pub hits: usize,
}

#[derive(Serialize)]
pub struct Facet {
    pub name: String,
    pub count: i64,
}

/// A record whose name or fields (notes, dates, works…) match the search.
#[derive(Serialize)]
pub struct PersonHit {
    pub id: i64,
    pub name: String,
    pub snippet: String,
    pub tree: bool,
    /// called exactly what was typed, or the record of that number: Enter opens it
    pub exact: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchResult {
    pub total: i64,
    pub hits: Vec<Hit>,
    /// records that say it in their fields (first page of a text search only)
    pub persons: Vec<PersonHit>,
    pub facets: Vec<Facet>,
    pub terms: Vec<Term>,
    /// words of the library that were looked for too, because what was typed is almost nowhere («guruve» → «gurave»)
    pub also: Vec<String>,
    pub millis: u128,
    pub error: Option<String>,
}

struct Filters {
    sql: String,
    args: Vec<Value>,
}

fn filters(p: &SearchParams, with_collections: bool) -> Filters {
    let mut sql = String::from(" AND d.deleted IS NULL");
    let mut args: Vec<Value> = Vec::new();
    if with_collections && !p.collections.is_empty() {
        sql.push_str(&format!(" AND d.collection IN ({})", vec!["?"; p.collections.len()].join(",")));
        args.extend(p.collections.iter().map(|c| Value::Text(c.clone())));
    }
    for (list, is) in [(&p.only, "IN"), (&p.skip, "NOT IN")] {
        if with_collections && !list.is_empty() {
            sql.push_str(&format!(" AND d.collection {is} ({})", vec!["?"; list.len()].join(",")));
            args.extend(list.iter().map(|c| Value::Text(c.clone())));
        }
    }
    if let Some(dir) = p.dir.as_ref().filter(|d| !d.is_empty()) {
        sql.push_str(" AND (d.dir = ? OR d.dir LIKE ? ESCAPE '\\')");
        let esc = dir.replace('\\', "\\\\").replace('%', "\\%").replace('_', "\\_");
        args.push(Value::Text(dir.clone()));
        args.push(Value::Text(format!("{esc}/%")));
    }
    if let Some(id) = p.doc_id {
        sql.push_str(" AND d.id = ?");
        args.push(Value::Integer(id));
    }
    if !p.docs.is_empty() {
        sql.push_str(&format!(" AND d.id IN ({})", vec!["?"; p.docs.len()].join(",")));
        args.extend(p.docs.iter().map(|id| Value::Integer(*id)));
    }
    if let Some(id) = p.person_id {
        sql.push_str(" AND d.person_id = ?");
        args.push(Value::Integer(id));
    }
    if p.parampara_only {
        sql.push_str(" AND d.person_id IN (SELECT person_id FROM person_tree)");
    }
    if !p.kinds.is_empty() {
        let mut kinds: Vec<&str> = Vec::new();
        for k in &p.kinds {
            match k.as_str() {
                "md" => kinds.extend(["md", "new", "txt"]),
                "pdf" => kinds.push("pdf"),
                "doc" => kinds.extend(["doc", "docx"]),
                _ => kinds.push("html"),
            }
        }
        sql.push_str(&format!(" AND d.kind IN ({})", vec!["?"; kinds.len()].join(",")));
        args.extend(kinds.into_iter().map(|k| Value::Text(k.to_string())));
    }
    Filters { sql, args }
}

/// `first`: the texts that go before the others (those with the words one after the other)
fn order_by(sort: &str, rank: &str, first: &str) -> String {
    match sort {
        "title" => "d.title COLLATE NOCASE, s.ordinal".into(),
        "person" => "p.name IS NULL, p.name COLLATE NOCASE, d.title COLLATE NOCASE, s.ordinal".into(),
        "path" => "d.dir COLLATE NOCASE, d.title COLLATE NOCASE, s.ordinal".into(),
        // the Guru Paramparā first: the focus of the library; then the texts of the other
        // records, and last the books that are no one's (Whisper, 05-11-2026: «las fichas primero»)
        _ => format!("{first}{IN_TREE} DESC, d.person_id IS NULL, {rank}, d.id, s.ordinal"),
    }
}

const IN_TREE: &str = "(d.person_id IN (SELECT person_id FROM person_tree))";

const HIT_COLS: &str =
    "s.id, s.doc_id, s.ordinal, d.sections, s.heading, d.title, d.collection, d.dir, d.person_id, p.name,
     COALESCE(d.person_id IN (SELECT person_id FROM person_tree), 0)";

/// With fewer texts than this, words that differ in a letter are looked for too.
const FEW: i64 = 4;

pub fn search(conn: &Connection, p: &SearchParams) -> rusqlite::Result<SearchResult> {
    let started = std::time::Instant::now();
    let query = read_query(&p.query, p.prefix);
    let mut out = run(conn, p, query.parsed())?;
    if out.total < FEW && out.error.is_none() && !query.groups.is_empty() {
        let (wider, also) = query.with_near(conn)?;
        if !also.is_empty() {
            let more = run(conn, p, wider.parsed())?;
            if more.total > out.total {
                out = SearchResult { also, persons: out.persons, ..more };
            }
        }
    }
    out.millis = started.elapsed().as_millis();
    Ok(out)
}

/// The same words with those of the library that differ in a letter, and which they are (none: there are none like them).
pub fn wider(conn: &Connection, q: &str, prefix_all: bool) -> rusqlite::Result<Option<(Parsed, Vec<String>)>> {
    let (query, said) = read_query(q, prefix_all).with_near(conn)?;
    Ok((!said.is_empty()).then(|| (query.parsed(), said)))
}

/// A text with the words looked for, for «Advanced search»: each one once, with its best part.
#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct FoundDoc {
    pub doc: i64,
    pub ordinal: i64,
    /// how many of its parts have them
    pub times: i64,
    /// how well it has them (bm25: the lower the better)
    pub score: f64,
}

/// Every text that has the words (an FTS expression of `parse_query`).
pub fn find_docs(conn: &Connection, fts: &str) -> rusqlite::Result<Vec<FoundDoc>> {
    let mut st = conn.prepare(
        "WITH hits AS MATERIALIZED (
           SELECT s.doc_id AS doc, s.ordinal AS ordinal, bm25(sections_fts, 6.0, 1.0) AS score
           FROM sections_fts JOIN sections s ON s.id = sections_fts.rowid JOIN docs d ON d.id = s.doc_id
           WHERE sections_fts MATCH ?1 AND d.deleted IS NULL)
         SELECT doc, ordinal, count(*), min(score) FROM hits GROUP BY doc",
    )?;
    let rows = st.query_map([fts], |r| Ok(FoundDoc { doc: r.get(0)?, ordinal: r.get(1)?, times: r.get(2)?, score: r.get(3)? }))?;
    rows.collect()
}

/// Before any other, those that have the words one after the other, and there is where they are opened.
pub const TOGETHER: f64 = -50.0;
pub fn together_first(all: &mut [FoundDoc], so: Vec<FoundDoc>) {
    let so: std::collections::HashMap<i64, FoundDoc> = so.into_iter().map(|x| (x.doc, x)).collect();
    for x in all {
        if let Some(best) = so.get(&x.doc) {
            (x.ordinal, x.score) = (best.ordinal, best.score + TOGETHER);
        }
    }
}

/// The records that say the words in their name or their fields, the best first.
pub fn find_persons(conn: &Connection, fts: &str) -> rusqlite::Result<Vec<i64>> {
    let mut st = conn.prepare("SELECT rowid FROM persons_fts WHERE persons_fts MATCH ?1 ORDER BY bm25(persons_fts, 8.0, 1.0)")?;
    let rows = st.query_map([fts], |r| r.get(0))?;
    rows.collect()
}

/// The extracts of those parts, for what is on screen: HTML with <mark>.
pub fn extracts(conn: &Connection, wanted: &[(i64, i64)], terms: &[Term]) -> rusqlite::Result<Vec<String>> {
    let mut st = conn.prepare_cached("SELECT text FROM sections WHERE doc_id = ?1 AND ordinal = ?2")?;
    wanted
        .iter()
        .map(|&(doc, ordinal)| {
            let text: Option<String> = st.query_row([doc, ordinal], |r| r.get(0)).optional()?;
            Ok(text.map(|t| text::snippet(&t, terms, 34).0).unwrap_or_default())
        })
        .collect()
}

/// How each text begins (its place and date are said there) and a piece of the middle (for its language).
pub fn doc_samples(conn: &Connection) -> rusqlite::Result<Vec<(i64, String, String)>> {
    let mut st = conn.prepare(
        "SELECT d.id, substr(a.text, 1, 400),
                CASE WHEN d.sections > 2 THEN substr(b.text, 1, 400) ELSE substr(b.text, max(1, length(b.text) / 2 - 200), 400) END
         FROM docs d JOIN sections a ON a.doc_id = d.id AND a.ordinal = 0
                     JOIN sections b ON b.doc_id = d.id AND b.ordinal = d.sections / 2
         WHERE d.deleted IS NULL",
    )?;
    let rows = st.query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?;
    rows.collect()
}

fn run(conn: &Connection, p: &SearchParams, parsed: Parsed) -> rusqlite::Result<SearchResult> {
    let started = std::time::Instant::now();
    let limit = p.limit.unwrap_or(50).clamp(1, 500);
    let fl = filters(p, true);
    let ff = filters(p, false);

    // (FROM/WHERE clause, leading MATCH argument, rank expression)
    let (from, match_arg, rank): (String, Option<String>, &str) = match (&parsed.fts, p.titles_only) {
        (Some(expr), false) => (
            "sections_fts JOIN sections s ON s.id = sections_fts.rowid JOIN docs d ON d.id = s.doc_id
             LEFT JOIN persons p ON p.id = d.person_id
             WHERE sections_fts MATCH ?"
                .into(),
            Some(expr.clone()),
            "bm25(sections_fts, 6.0, 1.0)",
        ),
        (Some(expr), true) => (
            "docs_fts JOIN docs d ON d.id = docs_fts.rowid JOIN sections s ON s.doc_id = d.id AND s.ordinal = 0
             LEFT JOIN persons p ON p.id = d.person_id
             WHERE docs_fts MATCH ?"
                .into(),
            Some(expr.clone()),
            "bm25(docs_fts)",
        ),
        (None, _) => (
            "docs d JOIN sections s ON s.doc_id = d.id AND s.ordinal = 0 LEFT JOIN persons p ON p.id = d.person_id WHERE 1"
                .into(),
            None,
            "d.dir COLLATE NOCASE, d.title COLLATE NOCASE",
        ),
    };
    let with_match = |extra: &[Value]| -> Vec<Value> {
        let mut v = Vec::new();
        if let Some(m) = &match_arg {
            v.push(Value::Text(m.clone()));
        }
        v.extend_from_slice(extra);
        v
    };

    // Facets (per collection, ignoring the collection filter) give the total too.
    let facet_sql = format!("SELECT d.collection, COUNT(*) FROM {from}{} GROUP BY d.collection ORDER BY 2 DESC", ff.sql);
    let facets: Vec<Facet> = match conn.prepare(&facet_sql).and_then(|mut st| {
        st.query_map(params_from_iter(with_match(&ff.args)), |r| {
            Ok(Facet { name: r.get(0)?, count: r.get(1)? })
        })?
        .collect::<Result<Vec<_>, _>>()
    }) {
        Ok(f) => f,
        Err(e) => {
            return Ok(SearchResult {
                total: 0,
                hits: vec![],
                persons: vec![],
                facets: vec![],
                also: vec![],
                terms: parsed.terms,
                millis: started.elapsed().as_millis(),
                error: Some(e.to_string()),
            })
        }
    };
    let total = facets
        .iter()
        .filter(|f| p.collections.is_empty() || p.collections.contains(&f.name))
        .filter(|f| (p.only.is_empty() || p.only.contains(&f.name)) && !p.skip.contains(&f.name))
        .map(|f| f.count)
        .sum();

    let sort = if parsed.fts.is_none() && p.sort == "relevance" { "path" } else { p.sort.as_str() };
    let together = parsed.phrase.as_ref().filter(|_| !p.titles_only && sort != "title" && sort != "person");
    let first = if together.is_some() { "s.id IN (SELECT rowid FROM sections_fts WHERE sections_fts MATCH ?) DESC, " } else { "" };
    let sql = format!(
        "SELECT {HIT_COLS} FROM {from}{} ORDER BY {} LIMIT {limit} OFFSET {}",
        fl.sql,
        order_by(sort, rank, first),
        p.offset.max(0)
    );
    let mut stmt = conn.prepare(&sql)?;
    let rows = stmt
        .query_map(params_from_iter(with_match(&fl.args).into_iter().chain(together.map(|t| Value::Text(t.0.clone())))), |r| {
            Ok(Hit {
                section_id: r.get(0)?,
                doc_id: r.get(1)?,
                ordinal: r.get(2)?,
                sections: r.get(3)?,
                heading: r.get(4)?,
                title: r.get(5)?,
                collection: r.get(6)?,
                dir: r.get(7)?,
                person_id: r.get(8)?,
                person: r.get(9)?,
                tree: r.get(10)?,
                snippet: String::new(),
                hits: 0,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    // Snippets: section text is fetched only for the visible page.
    let shown: Vec<Term> = parsed.terms.iter().cloned().chain(parsed.phrase.iter().flat_map(|x| x.1.clone())).collect();
    let mut text_stmt = conn.prepare_cached("SELECT text FROM sections WHERE id = ?1")?;
    let hits = rows
        .into_iter()
        .map(|mut h| {
            let t: String = text_stmt.query_row([h.section_id], |r| r.get(0)).unwrap_or_default();
            let words = if parsed.fts.is_some() && !p.titles_only { 42 } else { 30 };
            let (snip, n) = text::snippet(&t, &shown, words);
            h.snippet = snip;
            h.hits = n;
            h
        })
        .collect();

    // The records' own fields are searched too (short texts live in their
    // notes): only on the first page of a text search over everything.
    let mut persons: Vec<PersonHit> = Vec::new();
    let unfiltered = p.collections.is_empty() && p.dir.as_deref().unwrap_or("").is_empty() && p.doc_id.is_none() && p.docs.is_empty() && p.person_id.is_none() && p.kinds.is_empty();
    if let (Some(expr), false, 0, true) = (&parsed.fts, p.titles_only, p.offset, unfiltered) {
        let tree = if p.parampara_only { " AND p.id IN (SELECT person_id FROM person_tree)" } else { "" };
        let mut st = conn.prepare(&format!(
            "SELECT p.id, p.name, p.appearance, p.disappearance, p.place, p.guru, p.disciples, p.works, p.notes,
                    p.id IN (SELECT person_id FROM person_tree), p.key = ?2
             FROM persons_fts JOIN persons p ON p.id = persons_fts.rowid
             WHERE persons_fts MATCH ?1{tree}
             ORDER BY p.key = ?2 DESC, 10 DESC, bm25(persons_fts, 8.0, 1.0) LIMIT 100"
        ))?;
        // whoever is called exactly that goes first («rupa gosvami» → Śrīla Rūpa Gosvāmī)
        let wanted = crate::store::person_key(&p.query.replace('"', " "));
        let rows = st.query_map(params![expr, wanted], |r| {
            let fields: Vec<String> = (2..9).map(|i| r.get::<_, String>(i)).collect::<Result<_, _>>()?;
            Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?, fields, r.get::<_, bool>(9)?, r.get::<_, bool>(10)?))
        })?;
        for row in rows {
            let (id, name, fields, tree, exact) = row?;
            let all = fields.into_iter().filter(|f| !f.trim().is_empty()).collect::<Vec<_>>().join(" · ");
            let (snippet, n) = text::snippet(&all, &parsed.terms, 30);
            persons.push(PersonHit { id, name, snippet: if n > 0 { snippet } else { String::new() }, tree, exact });
        }
    }

    // «#1139»: the record of that number, before anything the number may be in
    if let (0, false, Some(id)) = (p.offset, p.doc_id.is_some() || p.person_id.is_some(), record_number(&p.query)) {
        let found = conn
            .query_row("SELECT name, id IN (SELECT person_id FROM person_tree) FROM persons WHERE id = ?1", [id], |r| {
                Ok(PersonHit { id, name: r.get(0)?, snippet: String::new(), tree: r.get(1)?, exact: true })
            })
            .optional()?;
        if let Some(hit) = found {
            persons.retain(|x| x.id != id);
            persons.insert(0, hit);
        }
    }

    Ok(SearchResult {
        total,
        hits,
        persons,
        facets,
        also: vec![],
        terms: parsed.terms,
        millis: started.elapsed().as_millis(),
        error: None,
    })
}

/// The number of a record written as Whisper names them: «#1139».
fn record_number(query: &str) -> Option<i64> {
    query.trim().strip_prefix('#').map(str::trim).filter(|n| !n.is_empty() && n.len() < 10 && n.bytes().all(|b| b.is_ascii_digit()))?.parse().ok()
}

/// Ids of the texts the search filters let through (for the search by meaning).
pub fn allowed_docs(conn: &Connection, p: &SearchParams) -> rusqlite::Result<std::collections::HashSet<i64>> {
    let f = filters(p, true);
    let mut st = conn.prepare(&format!("SELECT d.id FROM docs d WHERE 1{}", f.sql))?;
    let rows = st.query_map(params_from_iter(f.args), |r| r.get(0))?;
    rows.collect()
}

/// A result for one section (without snippet), and the section's text.
pub fn hit_for_section(conn: &Connection, doc_id: i64, ordinal: i64) -> rusqlite::Result<Option<(Hit, String)>> {
    conn.query_row(
        &format!(
            "SELECT {HIT_COLS}, s.text FROM sections s JOIN docs d ON d.id = s.doc_id
             LEFT JOIN persons p ON p.id = d.person_id WHERE s.doc_id = ?1 AND s.ordinal = ?2 AND d.deleted IS NULL"
        ),
        [doc_id, ordinal],
        |r| {
            Ok((
                Hit {
                    section_id: r.get(0)?,
                    doc_id: r.get(1)?,
                    ordinal: r.get(2)?,
                    sections: r.get(3)?,
                    heading: r.get(4)?,
                    title: r.get(5)?,
                    collection: r.get(6)?,
                    dir: r.get(7)?,
                    person_id: r.get(8)?,
                    person: r.get(9)?,
                    tree: r.get(10)?,
                    snippet: String::new(),
                    hits: 0,
                },
                r.get(11)?,
            ))
        },
    )
    .optional()
}

// ---------------------------------------------------------------- documents

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DocInfo {
    pub id: i64,
    pub dir: String,
    pub collection: String,
    pub title: String,
    pub date: Option<String>,
    pub tags: Vec<String>,
    pub size: i64,
    pub sections: i64,
    /// md, txt, pdf, docx, doc, html or new
    pub kind: String,
    /// where the file was imported from
    pub source: String,
    pub person_id: Option<i64>,
    pub person: Option<String>,
    /// name of the original PDF / Word file kept in the database
    pub original: Option<String>,
    pub has_cover: bool,
    pub created: String,
    pub modified: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DocListItem {
    pub id: i64,
    pub dir: String,
    pub title: String,
    pub person_id: Option<i64>,
    /// what the user has said of a book: among the song books, or not (nothing said: by its folder and its title, src/songBooks.ts)
    #[serde(skip_serializing_if = "Option::is_none")]
    pub songs: Option<bool>,
    /// «1929-06» (The Harmonist: src/harmonist.ts), if it has one
    #[serde(skip_serializing_if = "Option::is_none")]
    pub date: Option<String>,
}

pub fn list_docs(conn: &Connection) -> rusqlite::Result<Vec<DocListItem>> {
    let mut st = conn.prepare(
        "SELECT id, dir, title, person_id, tags, date FROM docs WHERE deleted IS NULL ORDER BY dir COLLATE NOCASE, title COLLATE NOCASE",
    )?;
    let rows = st.query_map([], |r| {
        let songs = crate::store::said_songs(r.get_ref(4)?.as_str().unwrap_or_default());
        Ok(DocListItem { id: r.get(0)?, dir: r.get(1)?, title: r.get(2)?, person_id: r.get(3)?, songs, date: r.get(5)? })
    })?;
    rows.collect()
}

pub fn get_doc(conn: &Connection, id: i64) -> rusqlite::Result<DocInfo> {
    conn.query_row(
        "SELECT d.id, d.dir, d.collection, d.title, d.date, d.tags, d.size, d.sections, d.kind, d.source,
                d.person_id, p.name, d.created, d.modified,
                (SELECT name FROM files f WHERE f.doc_id = d.id AND f.role = 'original' LIMIT 1),
                EXISTS(SELECT 1 FROM files f WHERE f.doc_id = d.id AND f.role = 'cover')
         FROM docs d LEFT JOIN persons p ON p.id = d.person_id WHERE d.id = ?1",
        [id],
        |r| {
            let tags: String = r.get(5)?;
            Ok(DocInfo {
                id: r.get(0)?,
                dir: r.get(1)?,
                collection: r.get(2)?,
                title: r.get(3)?,
                date: r.get(4)?,
                tags: tags.split(',').filter(|t| !t.is_empty()).map(String::from).collect(),
                size: r.get(6)?,
                sections: r.get(7)?,
                kind: r.get(8)?,
                source: r.get(9)?,
                person_id: r.get(10)?,
                person: r.get(11)?,
                created: r.get(12)?,
                modified: r.get(13)?,
                original: r.get(14)?,
                has_cover: r.get(15)?,
            })
        },
    )
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TocEntry {
    pub ordinal: i64,
    pub heading: Option<String>,
    /// bytes of its text: how much of the book it is
    pub size: i64,
}

pub fn get_toc(conn: &Connection, doc_id: i64) -> rusqlite::Result<Vec<TocEntry>> {
    let mut st = conn.prepare("SELECT ordinal, heading, octet_length(text) FROM sections WHERE doc_id = ?1 ORDER BY ordinal")?;
    let rows = st.query_map([doc_id], |r| Ok(TocEntry { ordinal: r.get(0)?, heading: r.get(1)?, size: r.get(2)? }))?;
    rows.collect()
}

/// The headings of several texts in one go: text, part, heading (the books of verses, the Anthology: a hundred texts that
/// were asked for one by one when the app started).
pub fn get_headings(conn: &Connection, docs: &[i64]) -> rusqlite::Result<Vec<(i64, i64, String)>> {
    let mut st = conn.prepare("SELECT ordinal, heading FROM sections WHERE doc_id = ?1 AND heading IS NOT NULL ORDER BY ordinal")?;
    let mut out = vec![];
    for doc in docs {
        let mut rows = st.query([doc])?;
        while let Some(r) = rows.next()? {
            out.push((*doc, r.get(0)?, r.get(1)?));
        }
    }
    Ok(out)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SectionText {
    pub id: i64,
    pub ordinal: i64,
    pub heading: Option<String>,
    pub text: String,
}

pub fn get_sections(conn: &Connection, doc_id: i64, from: i64, to: i64) -> rusqlite::Result<Vec<SectionText>> {
    let mut st = conn.prepare(
        "SELECT id, ordinal, heading, text FROM sections WHERE doc_id = ?1 AND ordinal BETWEEN ?2 AND ?3 ORDER BY ordinal",
    )?;
    let rows = st.query_map(params![doc_id, from, to], |r| {
        Ok(SectionText { id: r.get(0)?, ordinal: r.get(1)?, heading: r.get(2)?, text: r.get(3)? })
    })?;
    rows.collect()
}

/// (mime, file name, bytes) of a stored file.
pub fn get_file(conn: &Connection, doc_id: i64, role: &str) -> rusqlite::Result<Option<(String, String, Vec<u8>)>> {
    conn.query_row(
        "SELECT mime, name, data FROM files WHERE doc_id = ?1 AND role = ?2 ORDER BY id LIMIT 1",
        params![doc_id, role],
        |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
    )
    .optional()
}

pub fn get_photo(conn: &Connection, person_id: i64) -> rusqlite::Result<Option<(String, Vec<u8>)>> {
    conn.query_row("SELECT mime, data FROM person_photos WHERE person_id = ?1", [person_id], |r| {
        Ok((r.get(0)?, r.get(1)?))
    })
    .optional()
}

/// The whole text of a document (for exporting).
pub fn full_text(conn: &Connection, doc_id: i64) -> rusqlite::Result<String> {
    let mut st = conn.prepare("SELECT text FROM sections WHERE doc_id = ?1 ORDER BY ordinal")?;
    let parts: Vec<String> = st.query_map([doc_id], |r| r.get(0))?.collect::<Result<_, _>>()?;
    Ok(parts.iter().map(|s| s.trim_end()).collect::<Vec<_>>().join("\n\n"))
}

// ---------------------------------------------------------------- persons

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PersonListItem {
    pub id: i64,
    pub name: String,
    pub aka: String,
    pub docs: i64,
    /// a picture chosen for the record (served at /photo/<id>)
    pub has_photo: bool,
    /// place in the Guru Paramparā: None = not in it ("Other Vaiṣṇavas")
    pub tree: Option<TreeNode>,
    /// labels, comma separated
    pub tags: String,
    /// more gurus besides its place in the tree (its śikṣā gurus)
    pub links: Vec<TreeLink>,
}

#[derive(Serialize, Clone)]
pub struct TreeLink {
    pub guru: i64,
    /// diksa | siksa | associate … | family (`guru` is then the relative)
    pub kind: String,
    /// a word on the line: «Gayā 1508», «son» (format 9)
    pub note: String,
    /// the sources do not agree (format 9)
    pub disputed: bool,
}

#[derive(Serialize)]
pub struct TreeNode {
    pub parent: Option<i64>,
    pub pos: i64,
    /// relation with the guru above: diksa | siksa | associate
    pub kind: String,
    /// the group it is drawn in: «Pañca-tattva»… (format 9)
    pub group: String,
    pub note: String,
    pub disputed: bool,
}

pub fn list_persons(conn: &Connection) -> rusqlite::Result<Vec<PersonListItem>> {
    let mut links: std::collections::HashMap<i64, Vec<TreeLink>> = std::collections::HashMap::new();
    let mut ls = conn.prepare("SELECT person_id, guru_id, kind, note, disputed FROM person_links ORDER BY rowid")?;
    for l in ls.query_map([], |r| {
        Ok((r.get::<_, i64>(0)?, TreeLink { guru: r.get(1)?, kind: r.get(2)?, note: r.get(3)?, disputed: r.get(4)? }))
    })? {
        let (p, l) = l?;
        links.entry(p).or_default().push(l);
    }
    let mut st = conn.prepare(
        "SELECT p.id, p.name, p.aka,
                (SELECT COUNT(*) FROM docs d WHERE d.person_id = p.id AND d.deleted IS NULL),
                EXISTS(SELECT 1 FROM person_photos ph WHERE ph.person_id = p.id),
                t.person_id IS NOT NULL, t.parent_id, t.pos,
                COALESCE((SELECT group_concat(tag, ', ') FROM person_tags g WHERE g.person_id = p.id), ''),
                t.kind, t.grp, t.note, t.disputed
         FROM persons p LEFT JOIN person_tree t ON t.person_id = p.id
         ORDER BY p.name COLLATE NOCASE",
    )?;
    let rows = st.query_map([], |r| {
        let tree = if r.get::<_, bool>(5)? {
            Some(TreeNode {
                parent: r.get(6)?,
                pos: r.get(7)?,
                kind: r.get(9)?,
                group: r.get(10)?,
                note: r.get(11)?,
                disputed: r.get(12)?,
            })
        } else {
            None
        };
        Ok(PersonListItem {
            id: r.get(0)?,
            name: r.get(1)?,
            aka: r.get(2)?,
            docs: r.get(3)?,
            has_photo: r.get(4)?,
            tree,
            tags: r.get(8)?,
            links: links.get(&r.get::<_, i64>(0)?).cloned().unwrap_or_default(),
        })
    })?;
    rows.collect()
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PersonDoc {
    pub id: i64,
    pub title: String,
    pub collection: String,
    pub kind: String,
    pub size: i64,
    pub has_cover: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Person {
    pub id: i64,
    #[serde(flatten)]
    pub fields: crate::store::PersonFields,
    pub created: String,
    pub modified: String,
    pub has_photo: bool,
    /// gallery pictures (ids served at /image/<id>)
    pub images: Vec<i64>,
    /// their names, in the same order (the caption, or the file name)
    pub image_names: Vec<String>,
    /// the lunar days read from the appearance / disappearance fields
    pub appearance_day: Option<String>,
    pub disappearance_day: Option<String>,
    pub docs: Vec<PersonDoc>,
}

pub fn get_person(conn: &Connection, id: i64) -> rusqlite::Result<Person> {
    let (fields, created, modified) = conn.query_row(
        "SELECT name, aka, appearance, disappearance, place, guru, disciples, works, notes, created, modified,
                COALESCE((SELECT group_concat(tag, ', ') FROM person_tags WHERE person_id = ?1), '')
         FROM persons WHERE id = ?1",
        [id],
        |r| {
            Ok((
                crate::store::PersonFields {
                    name: r.get(0)?,
                    aka: r.get(1)?,
                    appearance: r.get(2)?,
                    disappearance: r.get(3)?,
                    place: r.get(4)?,
                    guru: r.get(5)?,
                    disciples: r.get(6)?,
                    works: r.get(7)?,
                    notes: r.get(8)?,
                    tags: r.get(11)?,
                },
                r.get(9)?,
                r.get(10)?,
            ))
        },
    )?;
    let mut st = conn.prepare(
        "SELECT d.id, d.title, d.collection, d.kind, d.size,
                EXISTS(SELECT 1 FROM files f WHERE f.doc_id = d.id AND f.role = 'cover')
         FROM docs d WHERE d.person_id = ?1 AND d.deleted IS NULL
         ORDER BY d.kind = 'pdf', d.title COLLATE NOCASE",
    )?;
    let docs = st
        .query_map([id], |r| {
            Ok(PersonDoc {
                id: r.get(0)?,
                title: r.get(1)?,
                collection: r.get(2)?,
                kind: r.get(3)?,
                size: r.get(4)?,
                has_cover: r.get(5)?,
            })
        })?
        .collect::<Result<_, _>>()?;
    let has_photo = conn.query_row("SELECT EXISTS(SELECT 1 FROM person_photos WHERE person_id = ?1)", [id], |r| r.get(0))?;
    let pics: Vec<(i64, String)> = conn
        .prepare("SELECT id, name FROM person_images WHERE person_id = ?1 ORDER BY id")?
        .query_map([id], |r| Ok((r.get(0)?, r.get(1)?)))?
        .collect::<Result<_, _>>()?;
    let (images, image_names) = pics.into_iter().unzip();
    let lunar = |text: &str| crate::calendar::parse_day(text).map(crate::calendar::label);
    let appearance_day = lunar(&fields.appearance);
    let disappearance_day = lunar(&fields.disappearance);
    Ok(Person { id, fields, created, modified, has_photo, images, image_names, appearance_day, disappearance_day, docs })
}

/// A gallery picture of a record (served at /image/<id>).
pub fn get_image(conn: &Connection, image_id: i64) -> rusqlite::Result<Option<(String, Vec<u8>)>> {
    conn.query_row("SELECT mime, data FROM person_images WHERE id = ?1", [image_id], |r| Ok((r.get(0)?, r.get(1)?)))
        .optional()
}

/// Records whose name or fields match the query (same syntax as the main search).
pub fn search_persons(conn: &Connection, query: &str) -> rusqlite::Result<Vec<i64>> {
    let parsed = parse_query(query, true);
    let Some(expr) = parsed.fts else { return Ok(vec![]) };
    let mut st = conn.prepare(
        "SELECT rowid FROM persons_fts WHERE persons_fts MATCH ?1 ORDER BY bm25(persons_fts, 8.0, 1.0) LIMIT 500",
    )?;
    let rows = st.query_map([expr], |r| r.get(0))?;
    rows.collect()
}

// ---------------------------------------------------------------- links

#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum LinkTarget {
    Doc { id: i64 },
    Person { id: i64 },
    None,
}

/// [[wikilinks]]: a document with that title, or else a person with that name.
pub fn resolve_link(conn: &Connection, target: &str) -> rusqlite::Result<LinkTarget> {
    let name = target.split(['#', '^']).next().unwrap_or("").trim();
    let file = name.rsplit('/').next().unwrap_or(name).to_lowercase();
    let stem = file.strip_suffix(".md").or_else(|| file.strip_suffix(".txt")).unwrap_or(&file).to_string();
    if let Some(id) = conn
        .query_row(
            "SELECT id FROM docs WHERE stem = ?1 AND deleted IS NULL ORDER BY person_id IS NULL, id LIMIT 1",
            [&stem],
            |r| r.get(0),
        )
        .optional()?
    {
        return Ok(LinkTarget::Doc { id });
    }
    if let Some(id) = crate::store::find_person(conn, &crate::store::person_key(&stem))? {
        return Ok(LinkTarget::Person { id });
    }
    Ok(LinkTarget::None)
}

// ---------------------------------------------------------------- bookmarks

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Bookmark {
    pub id: i64,
    pub doc_id: Option<i64>,
    pub ordinal: i64,
    pub title: String,
    pub heading: Option<String>,
    pub note: String,
    pub created: String,
    /// the words underlined, their colour and which time they come in the part ('' = only a bookmark)
    pub quote: String,
    pub colour: String,
    pub nth: i64,
}

/// What is underlined when a bookmark is made (nothing: only the place).
#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Underline {
    pub quote: String,
    pub colour: String,
    pub nth: i64,
}

/// The chapters found for a text, if it has not been written again since.
pub fn get_chapters(conn: &Connection, doc_id: i64) -> rusqlite::Result<Option<String>> {
    conn.query_row(
        "SELECT c.list FROM doc_chapters c JOIN docs d ON d.id = c.doc_id AND d.modified = c.modified WHERE c.doc_id = ?1",
        [doc_id],
        |r| r.get(0),
    )
    .optional()
}

pub fn set_chapters(conn: &Connection, doc_id: i64, list: &str) -> rusqlite::Result<()> {
    conn.execute("INSERT OR REPLACE INTO doc_chapters(doc_id, modified, list) SELECT id, modified, ?2 FROM docs WHERE id = ?1", params![doc_id, list])?;
    Ok(())
}

pub fn list_bookmarks(conn: &Connection) -> rusqlite::Result<Vec<Bookmark>> {
    let mut st = conn.prepare(
        "SELECT b.id, d.id, b.ordinal, COALESCE(d.title, b.title), b.heading, b.note, b.created, b.quote, b.colour, b.nth
         FROM bookmarks b LEFT JOIN docs d ON d.id = b.doc_id AND d.deleted IS NULL
         ORDER BY b.created DESC, b.id DESC",
    )?;
    let rows = st.query_map([], |r| {
        Ok(Bookmark {
            id: r.get(0)?,
            doc_id: r.get(1)?,
            ordinal: r.get(2)?,
            title: r.get(3)?,
            heading: r.get(4)?,
            note: r.get(5)?,
            created: r.get(6)?,
            quote: r.get(7)?,
            colour: r.get(8)?,
            nth: r.get(9)?,
        })
    })?;
    rows.collect()
}

/// Keeps a place of a text, or a line underlined in it. The same words underlined again are the same line, with its new colour
/// (Whisper, 27-12-2026: one was there three times, one over the other); its note stays, if there is no other.
pub fn add_bookmark(conn: &Connection, doc_id: i64, ordinal: i64, note: &str, line: &Underline) -> rusqlite::Result<i64> {
    if !line.quote.is_empty() && !line.colour.is_empty() {
        let there: Option<i64> = conn
            .query_row(
                "SELECT id FROM bookmarks WHERE doc_id = ?1 AND ordinal = ?2 AND quote = ?3 AND nth = ?4 AND colour <> '' ORDER BY id LIMIT 1",
                params![doc_id, ordinal, line.quote, line.nth],
                |r| r.get(0),
            )
            .optional()?;
        if let Some(id) = there {
            conn.execute("UPDATE bookmarks SET colour = ?2, note = CASE WHEN ?3 = '' THEN note ELSE ?3 END WHERE id = ?1", params![id, line.colour, note])?;
            return Ok(id);
        }
    }
    let title: String = conn.query_row("SELECT title FROM docs WHERE id = ?1", [doc_id], |r| r.get(0))?;
    let heading: Option<String> = conn
        .query_row(
            "SELECT heading FROM sections WHERE doc_id = ?1 AND ordinal = ?2",
            params![doc_id, ordinal],
            |r| r.get(0),
        )
        .optional()?
        .flatten();
    conn.execute(
        "INSERT INTO bookmarks(doc_id, ordinal, title, heading, note, quote, colour, nth) VALUES(?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![doc_id, ordinal, title, heading, note, line.quote, line.colour, line.nth],
    )?;
    Ok(conn.last_insert_rowid())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_same_words_are_underlined_once() {
        let conn = Connection::open_in_memory().unwrap();
        crate::db::init(&conn).unwrap();
        conn.execute("INSERT INTO docs(id, collection, dir, title, stem, kind) VALUES (1, 'Libros', 'Libros', 'Libro', 'libro', 'md')", []).unwrap();
        let line = |colour: &str, nth: i64| Underline { quote: "kurvan mañju latā".into(), colour: colour.into(), nth };
        let id = add_bookmark(&conn, 1, 0, "mi nota", &line("pink", 0)).unwrap();
        assert_eq!(add_bookmark(&conn, 1, 0, "", &line("pink", 0)).unwrap(), id);
        assert_eq!(add_bookmark(&conn, 1, 0, "", &line("blue", 0)).unwrap(), id);
        let all = list_bookmarks(&conn).unwrap();
        assert_eq!((all.len(), all[0].colour.as_str(), all[0].note.as_str()), (1, "blue", "mi nota"));
        // the second time that the words come, in another part, and the page kept with the star, are others
        for (ordinal, line) in [(0, line("pink", 1)), (1, line("pink", 0)), (0, line("", 0)), (0, Underline::default())] {
            assert_ne!(add_bookmark(&conn, 1, ordinal, "", &line).unwrap(), id);
        }
        assert_eq!(list_bookmarks(&conn).unwrap().len(), 5);
    }

    #[test]
    fn a_number_and_the_exact_name_go_first() {
        let mut conn = Connection::open_in_memory().unwrap();
        crate::db::init(&conn).unwrap();
        let mut p = |name: &str, notes: &str| {
            crate::store::new_person(&mut conn, &crate::store::PersonFields { name: name.into(), notes: notes.into(), ..Default::default() }).unwrap()
        };
        let long = p("Bhakti Śrīrūpa Siddhāntī Gosvāmī Mahārāja", "Rūpa Rūpa Rūpa Gosvāmī.");
        let rupa = p("Śrīla Rūpa Gosvāmī", "");
        let other = p("Jīva Gosvāmī", "Nephew of Rūpa Gosvāmī.");
        crate::store::move_person(&mut conn, long, Some(crate::store::TreePlace { parent: None, before: None })).unwrap();
        let ask = |q: &str| -> Vec<i64> {
            let p: SearchParams = serde_json::from_value(serde_json::json!({ "query": q })).unwrap();
            search(&conn, &p).unwrap().persons.iter().map(|x| x.id).collect()
        };
        assert_eq!(ask("rupa gosvami")[0], rupa, "whoever is called just that, before those of the tree");
        assert_eq!(ask(&format!("#{other}"))[0], other);
        assert_eq!(ask(&format!(" # {other} "))[0], other);
        assert!(!ask("#999").contains(&999));
        assert_eq!(record_number("#12a"), None);
        assert_eq!(record_number("12"), None);
    }

    /// The tabs of the results (25-12-2026): each with its own texts, and the counts and the records the same in all.
    #[test]
    fn tabs_of_the_results() {
        let mut conn = Connection::open_in_memory().unwrap();
        crate::db::init(&conn).unwrap();
        crate::store::create_person(&conn, "Mukunda").unwrap();
        for (title, coll) in [("Talk", "Lectures Gurudeva"), ("Book", "Libros"), ("Verse", "Versos")] {
            let d = crate::store::create_doc(&mut conn, None, title, coll).unwrap();
            crate::store::save_section(&mut conn, d, 0, "Glories of Mukunda.\n").unwrap();
        }
        let tab = |only: &str, skip: &str| {
            let list = |s: &str| s.split(',').filter(|x| !x.is_empty()).map(String::from).collect::<Vec<_>>();
            let p: SearchParams = serde_json::from_value(serde_json::json!({ "query": "mukunda", "only": list(only), "skip": list(skip) })).unwrap();
            search(&conn, &p).unwrap()
        };
        for (only, skip, titles) in [("", "Versos", vec!["Book", "Talk"]), ("Lectures Gurudeva", "", vec!["Talk"]), ("", "Lectures Gurudeva,Versos", vec!["Book"])] {
            let r = tab(only, skip);
            let mut got: Vec<_> = r.hits.iter().map(|h| h.title.as_str()).collect();
            got.sort();
            assert_eq!((got, r.total), (titles.clone(), titles.len() as i64));
            assert_eq!((r.facets.len(), r.persons.len()), (3, 1));
        }
    }

    /// The issues of a magazine (The Harmonist): only in them, with their date in the list.
    #[test]
    fn only_these_texts() {
        let mut conn = Connection::open_in_memory().unwrap();
        crate::db::init(&conn).unwrap();
        let ids: Vec<i64> = ["June", "July", "August"]
            .iter()
            .map(|m| {
                let id = crate::store::create_doc(&mut conn, None, m, "Libros").unwrap();
                crate::store::save_section(&mut conn, id, 0, "The humility of the Vaishnava.\n").unwrap();
                id
            })
            .collect();
        conn.execute("UPDATE docs SET date = '1929-06' WHERE id = ?1", [ids[0]]).unwrap();
        let mut ask: SearchParams = serde_json::from_str(r#"{"query": "humility", "dir": null, "docId": null, "personId": null, "limit": 10}"#).unwrap();
        assert_eq!(search(&conn, &ask).unwrap().total, 3);
        ask.docs = ids[..2].to_vec();
        let r = search(&conn, &ask).unwrap();
        let mut got: Vec<i64> = r.hits.iter().map(|h| h.doc_id).collect();
        got.sort();
        assert_eq!((got, r.total), (ids[..2].to_vec(), 2));
        let dates: Vec<Option<String>> = list_docs(&conn).unwrap().into_iter().map(|d| d.date).collect();
        assert_eq!(dates.iter().flatten().collect::<Vec<_>>(), vec!["1929-06"]);
    }

    /// Whisper (05-11-2026): the texts of the records first, the books that are no one's last,
    /// even when the book matches better.
    #[test]
    fn record_texts_before_books() {
        let mut conn = Connection::open_in_memory().unwrap();
        crate::db::init(&conn).unwrap();
        let book = crate::store::create_doc(&mut conn, None, "Big book", "Libros").unwrap();
        crate::store::save_section(&mut conn, book, 0, "Gadadhara Gadadhara Gadadhara Gadadhara, the book says.\n").unwrap();
        let p = crate::store::create_person(&conn, "Gadadhara").unwrap();
        let text = crate::store::create_doc(&mut conn, Some(p), "His life", "Fichas").unwrap();
        crate::store::save_section(&mut conn, text, 0, "A long life of many pages, where the name Gadadhara is written once among other words.\n").unwrap();
        let r = search(
            &conn,
            &SearchParams {
                query: "gadadhara".into(),
                titles_only: false,
                prefix: false,
                sort: String::new(),
                collections: vec![],
                only: vec![],
                skip: vec![],
                dir: None,
                doc_id: None,
                docs: vec![],
                person_id: None,
                parampara_only: false,
                kinds: vec![],
                offset: 0,
                limit: None,
            },
        )
        .unwrap();
        let order: Vec<i64> = r.hits.iter().map(|h| h.doc_id).collect();
        assert_eq!(order, vec![text, book]);
    }

    /// «idam acamaniyam aim guruve namah» (Whisper, 25-12-2026): a letter wrong, and the texts with the words one after the
    /// other before those that only have them all.
    #[test]
    fn a_letter_wrong_and_the_phrase_first() {
        let mut conn = Connection::open_in_memory().unwrap();
        crate::db::init(&conn).unwrap();
        for (title, text) in [
            ("Loose", "namaḥ aiṁ, and gurave; idam. Later: ācamanīyam. idam idam ācamanīyam ācamanīyam gurave gurave aiṁ aiṁ namaḥ namaḥ."),
            ("Arcana", "Offer water: idam ācamanīyam aiṁ gurave namaḥ, and the rest of the articles of worship, one after another, in their order."),
            ("Third", "To the guru: gurave namaḥ."),
        ] {
            let d = crate::store::create_doc(&mut conn, None, title, "Libros").unwrap();
            crate::store::save_section(&mut conn, d, 0, text).unwrap();
        }
        let ask = |q: &str| {
            let p: SearchParams = serde_json::from_value(serde_json::json!({ "query": q })).unwrap();
            let r = search(&conn, &p).unwrap();
            (r.hits.iter().map(|h| h.title.clone()).collect::<Vec<_>>(), r.also, r.hits.first().map(|h| h.snippet.clone()).unwrap_or_default())
        };
        let (titles, also, snippet) = ask("idam acamaniyam aim gurave namah");
        assert_eq!((titles, also.is_empty()), (vec!["Arcana".to_string(), "Loose".into()], true));
        assert!(snippet.contains("<mark>idam ācamanīyam aiṁ gurave namaḥ</mark>"), "{snippet}");
        let (titles, also, _) = ask("idam acamaniyam aim guruve namah");
        assert_eq!((titles, also), (vec!["Arcana".to_string(), "Loose".into()], vec!["gurave".to_string()]));
        assert!(ask("idam svaha guruve").0.is_empty());
        // and two words too: «Loose» has them, but never one after the other
        assert_eq!(ask("gurave namah").0.last().map(String::as_str), Some("Loose"));

        // the same in «Advanced search», which has each text once
        let p = parse_query("gurave namah", false);
        let mut all = find_docs(&conn, p.fts.as_deref().unwrap()).unwrap();
        let so = find_docs(&conn, &p.phrase.unwrap().0).unwrap();
        assert_eq!((all.len(), so.len()), (3, 2));
        together_first(&mut all, so);
        assert_eq!(all.iter().filter(|x| x.score < TOGETHER).count(), 2);
        assert!(parse_query("gurave", false).phrase.is_none() && parse_query("\"gurave namah\" aim", false).phrase.is_none());
    }

    #[test]
    fn letters_apart() {
        let d = |a: &str, b: &str| distance(a.as_bytes(), b.as_bytes());
        assert_eq!((d("guruve", "gurave"), d("guruve", "guruve"), d("gurve", "gurave"), d("gurave", "gurvva")), (1, 0, 1, 2));
    }

    #[test]
    fn query_syntax() {
        let p = parse_query("uvāca krishna", false);
        assert_eq!(p.fts.as_deref(), Some(r#"("uvaca") AND ("krsna")"#));
        let p = parse_query(r#""jīva-dharma" -maya radha OR krsna*"#, false);
        assert_eq!(
            p.fts.as_deref(),
            Some(r#"(("jiva dharma") AND ("radha" OR "krsna"*)) NOT ("maya")"#)
        );
        assert!(parse_query("   ", false).fts.is_none());
        assert_eq!(parse_query("uvac", true).fts.as_deref(), Some(r#"("uvac"*)"#));
        // stopwords still searched, not highlighted (unless they are all there is)
        let p = parse_query("meaning of Mayavadism will", false);
        assert!(p.fts.unwrap().contains("\"of\""));
        assert_eq!(p.terms.iter().map(|t| t.words.join(" ")).collect::<Vec<_>>(), ["meaning", "mayavadism"]);
        assert_eq!(parse_query("of the", false).terms.len(), 2);
        // any kind of quotes makes an exact phrase
        for q in ["“jaiva dharma”", "«jaiva dharma»", "„jaiva dharma“", "\"jaiva dharma\""] {
            assert_eq!(parse_query(q, false).fts.as_deref(), Some(r#"("jaiva dharma")"#), "{q}");
        }
        // quoted phrase = one term (with its stopwords)
        let p = parse_query(r#""the meaning of life" krsna"#, false);
        assert_eq!(p.terms.iter().map(|t| t.words.join(" ")).collect::<Vec<_>>(), ["the meaning of life", "krsna"]);
    }
}
