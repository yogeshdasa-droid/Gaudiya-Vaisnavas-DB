//! A record's own library (13-11-2026, Whisper: «his books, his lectures mp3, videos mp4, images… desde su ficha»):
//! a folder on the PC linked to the record. The files stay in the folder (35 GB of videos do not go in the
//! database); the database keeps only the link (`meta` key `folder:<id>`, no change of format). The window
//! reads them through `bio://…/lib/<id>/<path>` (with byte ranges, so a video can jump), and a search
//! «only in his library» uses an index of the books, written lectures and subtitles kept in
//! `biodata-biblioteca.db` next to the database (derived: rebuilt when missing, not in the copies).

use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;
use std::collections::HashMap;
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::Mutex;

type Res<T> = Result<T, String>;

fn e(x: impl std::fmt::Display) -> String {
    x.to_string()
}

fn key(id: i64) -> String {
    format!("folder:{id}")
}

/// The folder linked to a record, if any.
pub fn folder_of(conn: &Connection, id: i64) -> Res<Option<String>> {
    crate::db::get_meta(conn, &key(id)).map_err(e)
}

/// Links a folder to a record (None: unlinks it). The files are not touched.
pub fn set_folder(conn: &Connection, id: i64, folder: Option<&str>) -> Res<()> {
    match folder.map(str::trim).filter(|f| !f.is_empty()) {
        Some(f) => {
            if !Path::new(f).is_dir() {
                return Err(format!("No existe la carpeta: {f}"));
            }
            put_folder(conn, id, Some(f)).map_err(e)
        }
        None => put_folder(conn, id, None).map_err(e),
    }
}

/// The same without looking whether the folder is there (its disk may not be connected).
pub fn put_folder(conn: &Connection, id: i64, folder: Option<&str>) -> rusqlite::Result<()> {
    match folder {
        Some(f) => crate::db::set_meta(conn, &key(id), f),
        None => conn.execute("DELETE FROM meta WHERE key = ?1", [key(id)]).map(|_| ()),
    }
}

/// All the records with a library: (record, folder). (Not «folder:0»: the Audios section's folder, not a record.)
pub fn all_folders(conn: &Connection) -> Res<Vec<(i64, String)>> {
    let mut st = conn.prepare("SELECT key, value FROM meta WHERE key LIKE 'folder:%'").map_err(e)?;
    let rows = st
        .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))
        .map_err(e)?
        .filter_map(|r| r.ok())
        .filter_map(|(k, v)| k.strip_prefix("folder:").and_then(|n| n.parse::<i64>().ok()).filter(|n| *n > 0).map(|n| (n, v)))
        .collect();
    Ok(rows)
}

/// What a file is, for the page: its section and how it opens.
pub fn kind_of(path: &Path) -> &'static str {
    match crate::extract::ext(path).as_str() {
        // («original_epub»: the EPUB Calibre keeps when it converts a book)
        "pdf" | "epub" | "original_epub" | "doc" | "docx" | "txt" => "book",
        // (.md: written lectures — 1.018 of Nārāyaṇa Mahārāja's «Lectures», 13-11-2026)
        "htm" | "html" | "md" => "page",
        "mp3" | "m4a" | "ogg" | "wav" | "flac" | "aac" | "opus" => "audio",
        "mp4" | "webm" | "m4v" | "mov" | "mkv" => "video",
        "jpg" | "jpeg" | "png" | "webp" | "gif" | "bmp" | "avif" => "image",
        "srt" | "vtt" => "subtitle",
        _ => "other",
    }
}

fn mime(path: &Path) -> &'static str {
    match crate::extract::ext(path).as_str() {
        "pdf" => "application/pdf",
        "htm" | "html" => "text/html",
        "txt" | "md" => "text/plain; charset=utf-8",
        "mp3" => "audio/mpeg",
        "m4a" | "aac" => "audio/mp4",
        "ogg" | "opus" => "audio/ogg",
        "wav" => "audio/wav",
        "flac" => "audio/flac",
        "mp4" | "m4v" => "video/mp4",
        "webm" => "video/webm",
        "mov" => "video/quicktime",
        "mkv" => "video/x-matroska",
        "jpg" | "jpeg" => "image/jpeg",
        "png" => "image/png",
        "webp" => "image/webp",
        "gif" => "image/gif",
        "bmp" => "image/bmp",
        "avif" => "image/avif",
        "svg" => "image/svg+xml",
        "css" => "text/css",
        "js" => "text/javascript",
        "srt" | "vtt" => "text/vtt; charset=utf-8",
        _ => "application/octet-stream",
    }
}

/// Folders that only hold the pieces of a saved web page («X_archivos», «X_files») or a player's cache.
fn helper_dir(name: &str) -> bool {
    let n = name.to_lowercase();
    // (+ the pictures of Markdown notes, «_resources» / «attachments»: shown inside the notes, not as files)
    n.ends_with("_archivos") || n.ends_with("_files") || n == "cache" || n.starts_with('.') || n == "_resources" || n == "attachments" || n == "_attachments"
}

/// A picture a Markdown note embeds («![[photo.jpg]]», Obsidian): next to the note or in a «_resources» / «attachments»
/// folder of its folder or of any folder above it (whatever its case: «beautifulGurudeva…» = «beautifulgurudeva…»).
/// The path inside the library, with «/».
pub fn attachment(folder: &str, note_rel: &str, name: &str) -> Option<String> {
    let root = PathBuf::from(folder);
    let want = name.trim().rsplit(['/', '\\']).next()?.to_lowercase();
    if want.is_empty() || want.contains("..") {
        return None;
    }
    let mut dir = note_rel.rsplit_once('/').map(|(d, _)| d.to_string()).unwrap_or_default();
    loop {
        let here = if dir.is_empty() { root.clone() } else { root.join(dir.replace('/', std::path::MAIN_SEPARATOR_STR)) };
        let mut places = vec![(here.clone(), 1usize)];
        for sub in ["_resources", "attachments", "_attachments"] {
            places.push((here.join(sub), 6));
        }
        for (p, depth) in places {
            if !p.is_dir() {
                continue;
            }
            let hit = walkdir::WalkDir::new(&p)
                .max_depth(depth)
                .into_iter()
                .filter_map(|d| d.ok())
                .find(|d| d.file_type().is_file() && d.file_name().to_string_lossy().to_lowercase() == want);
            if let Some(d) = hit {
                return Some(rel_of(&root, d.path()));
            }
        }
        if dir.is_empty() {
            break;
        }
        dir = dir.rsplit_once('/').map(|(d, _)| d.to_string()).unwrap_or_default();
    }
    // an Obsidian vault copied as it is: the picture may be anywhere in it
    walkdir::WalkDir::new(&root)
        .into_iter()
        .filter_map(|d| d.ok())
        .find(|d| d.file_type().is_file() && d.file_name().to_string_lossy().to_lowercase() == want)
        .map(|d| rel_of(&root, d.path()))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Entry {
    /// path inside the folder, with «/»
    pub rel: String,
    pub name: String,
    /// the sub-folder it is in («» = the folder itself)
    pub dir: String,
    pub kind: &'static str,
    pub size: u64,
    /// a video's subtitles (same name, .srt / .vtt)
    pub subs: Option<String>,
    /// a book's cover: the «cover.jpg» of its own folder (folders copied from a Calibre library)
    pub cover: Option<String>,
    /// a book's title from its folder (Calibre: «Beyond Liberation - 4th (2224)» → «Beyond Liberation - 4th»), or from
    /// the «metadata.opf» next to it
    pub title: Option<String>,
}

/// «Beyond Liberation - 4th (2224)» → «Beyond Liberation - 4th» (Calibre puts its book number at the end).
fn calibre_title(dir_name: &str) -> String {
    let s = dir_name.trim();
    match s.rfind(" (") {
        Some(i) if s.ends_with(')') && s[i + 2..s.len() - 1].chars().all(|c| c.is_ascii_digit()) && i > 0 => s[..i].trim().to_string(),
        _ => s.to_string(),
    }
}

/// The title in a Calibre «metadata.opf» (<dc:title>…</dc:title>).
fn opf_title(path: &Path) -> Option<String> {
    let t = std::fs::read_to_string(path).ok()?;
    let a = t.find("<dc:title")?;
    let a = a + t[a..].find('>')? + 1;
    let b = a + t[a..].find("</dc:title>")?;
    let s = t[a..b].replace("&amp;", "&").replace("&apos;", "'").replace("&quot;", "\"").replace("&lt;", "<").replace("&gt;", ">");
    let s = s.trim();
    (!s.is_empty()).then(|| s.to_string())
}

fn rel_of(root: &Path, p: &Path) -> String {
    p.strip_prefix(root).unwrap_or(p).components().map(|c| c.as_os_str().to_string_lossy()).collect::<Vec<_>>().join("/")
}

/// The files of a library, sub-folders included (not the pieces of saved web pages).
pub fn scan(folder: &str) -> Res<Vec<Entry>> {
    let root = PathBuf::from(folder);
    if !root.is_dir() {
        return Err(format!("No se encuentra la carpeta: {folder}"));
    }
    let mut out: Vec<Entry> = Vec::new();
    let walker = walkdir::WalkDir::new(&root).follow_links(true).into_iter().filter_entry(|d| {
        d.depth() == 0 || !d.file_type().is_dir() || !helper_dir(&d.file_name().to_string_lossy())
    });
    for d in walker.filter_map(|d| d.ok()).filter(|d| d.file_type().is_file()) {
        let p = d.path();
        let name = d.file_name().to_string_lossy().to_string();
        if name.starts_with('.') || name.starts_with("~$") || name.eq_ignore_ascii_case("desktop.ini") || name.eq_ignore_ascii_case("thumbs.db") {
            continue;
        }
        let ext = crate::extract::ext(p);
        // (.opf: a Calibre book's data, read below for its title)
        if ["nojpg", "js", "css", "ini", "db", "lnk", "opf"].contains(&ext.as_str()) {
            continue;
        }
        let rel = rel_of(&root, p);
        let dir = rel.rsplit_once('/').map(|(d, _)| d.to_string()).unwrap_or_default();
        out.push(Entry { rel, name, dir, kind: kind_of(p), size: d.metadata().map(|m| m.len()).unwrap_or(0), subs: None, cover: None, title: None });
    }
    // A folder with a «cover.jpg» and its book (copied from Calibre: «Title (1234)/cover.jpg + Title - Author.pdf»):
    // the picture is the book's cover, not one more image, and the book is listed with the folder around it, so that
    // 170 books are one list and not 170 sub-folders of one book each.
    let book_dirs: std::collections::HashSet<String> = out
        .iter()
        .filter(|x| x.name.eq_ignore_ascii_case("cover.jpg") && !x.dir.is_empty())
        .map(|x| x.dir.clone())
        .filter(|d| out.iter().any(|x| x.kind == "book" && &x.dir == d))
        .collect();
    if !book_dirs.is_empty() {
        out.retain(|x| !(x.name.eq_ignore_ascii_case("cover.jpg") && book_dirs.contains(&x.dir)));
        for x in out.iter_mut().filter(|x| book_dirs.contains(&x.dir)) {
            let own = x.dir.rsplit('/').next().unwrap_or(&x.dir).to_string();
            if x.kind == "book" {
                x.cover = Some(format!("{}/cover.jpg", x.dir));
                let opf = root.join(x.dir.replace('/', std::path::MAIN_SEPARATOR_STR)).join("metadata.opf");
                x.title = opf_title(&opf).or_else(|| Some(calibre_title(&own)));
            }
            x.dir = x.dir.rsplit_once('/').map(|(d, _)| d.to_string()).unwrap_or_default();
        }
    }
    // a RealMedia video (.rm: the window cannot play it) already turned into an MP4 next to it, that may have its title
    // («ac 20_P03.rm», «ac 20_P03 · Silent footage, 1967–1971.mp4»): only the MP4
    let mp4: Vec<(String, String)> = out.iter().filter_map(|x| Some((x.dir.clone(), x.name.to_lowercase().strip_suffix(".mp4")?.to_string()))).collect();
    out.retain(|x| {
        let name = x.name.to_lowercase();
        let Some(stem) = name.strip_suffix(".rm") else { return true };
        !mp4.iter().any(|(d, n)| *d == x.dir && n.strip_prefix(stem).is_some_and(|rest| rest.is_empty() || rest.starts_with(" · ")))
    });
    // subtitles go with their video
    let subs: Vec<(String, String)> = out
        .iter()
        .filter(|x| x.kind == "subtitle")
        .map(|x| (x.rel.rsplit_once('.').map(|(s, _)| s.to_lowercase()).unwrap_or_default(), x.rel.clone()))
        .collect();
    for v in out.iter_mut().filter(|x| x.kind == "video") {
        let stem = v.rel.rsplit_once('.').map(|(s, _)| s.to_lowercase()).unwrap_or_default();
        v.subs = subs.iter().find(|(s, _)| *s == stem || s.starts_with(&format!("{stem} ("))).map(|(_, r)| r.clone());
    }
    out.sort_by(|a, b| a.dir.to_lowercase().cmp(&b.dir.to_lowercase()).then(a.name.to_lowercase().cmp(&b.name.to_lowercase())));
    Ok(out)
}

/// Whisper's Calibre libraries the app's books were loaded from (07-12-2026, Whisper: «cambiar la vista de Kindle a PDF»):
/// a book keeps «calibre:<id>» / «narayana:<id>» as its source, and its PDF stayed in the book's Calibre folder
/// «<title> (<id>)» — under an author's folder (Whisper Library) or right in the library (Nārāyaṇa's «Books»).
/// The Whisper Library moved from E: into the Biblioteca (07-12-2026); its place is a setting (meta `calibre_library`).
pub const CALIBRE_DEFAULT: &str = r"O:\Gaudiya Vaisnavas DB\Biblioteca\Whisper Library";
const NARAYANA_BOOKS: &str = r"O:\Gaudiya Vaisnavas DB\Biblioteca\Sri Srimad Bhaktivedanta Narayana\Books";

/// Where the Whisper Library of Calibre is (Ajustes › Base de datos).
pub fn calibre_library(conn: &Connection) -> String {
    crate::db::get_meta(conn, "calibre_library").ok().flatten().filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| CALIBRE_DEFAULT.to_string())
}

/// The PDFs already found: finding one means going through all the folders of the library, and the window asks for
/// each piece of the PDF (and for its place on every text opened).
static FOUND: Mutex<Option<HashMap<(PathBuf, String), PathBuf>>> = Mutex::new(None);

/// The PDF of a Calibre book by its number, if it is there (remembered while the file stays in its place).
pub fn calibre_pdf(root: &Path, nested: bool, id: &str) -> Option<PathBuf> {
    let key = (root.to_path_buf(), id.to_string());
    let known = || FOUND.lock().unwrap_or_else(|p| p.into_inner());
    let before = known().get_or_insert_default().get(&key).cloned();
    if let Some(p) = before.filter(|p| p.is_file()) {
        return Some(p);
    }
    let p = find_calibre_pdf(root, nested, id)?;
    known().get_or_insert_default().insert(key, p.clone());
    Some(p)
}

/// The folder «… (<id>)» (inside an author's folder when `nested`), its first .pdf.
fn find_calibre_pdf(root: &Path, nested: bool, id: &str) -> Option<PathBuf> {
    let tail = format!("({id})");
    let dirs = |d: &Path| -> Vec<PathBuf> {
        std::fs::read_dir(d).map(|r| r.flatten().map(|x| x.path()).filter(|p| p.is_dir()).collect()).unwrap_or_default()
    };
    let parents = if nested { dirs(root) } else { vec![root.to_path_buf()] };
    let book = parents.iter().flat_map(|a| dirs(a)).find(|b| {
        b.file_name().and_then(|n| n.to_str()).is_some_and(|n| n.trim_end().ends_with(&tail))
    })?;
    let mut pdfs: Vec<PathBuf> = std::fs::read_dir(&book).ok()?.flatten().map(|x| x.path())
        .filter(|p| p.is_file() && crate::extract::ext(p) == "pdf").collect();
    pdfs.sort();
    pdfs.into_iter().next()
}

/// The PDF on the PC a text of the app came from, if it is still there: its Calibre book, or the PDF its source names.
pub fn source_pdf(calibre: &str, source: &str) -> Option<PathBuf> {
    for (prefix, root, nested) in [("calibre:", calibre, true), ("narayana:", NARAYANA_BOOKS, false)] {
        if let Some(id) = source.strip_prefix(prefix) {
            if id.is_empty() || !id.chars().all(|c| c.is_ascii_digit()) {
                return None;
            }
            return calibre_pdf(Path::new(root), nested, id);
        }
    }
    let p = Path::new(source);
    (p.is_absolute() && crate::extract::ext(p) == "pdf" && p.is_file()).then(|| p.to_path_buf())
}

/// The EPUB made of a text of the app, to be read outside it (scripts/datos/taller).
#[derive(Serialize, Debug, PartialEq)]
pub struct Epub {
    pub path: String,
    /// The text of the app is the one of this EPUB. If not, the EPUB has been read again from the pictures of the pages,
    /// and the text of the app is still the old one.
    pub same: bool,
}

/// The EPUB of the text that came from `source`: `indice.jsonl`, in the folder of the EPUBs, has a line for each one
/// (`{"source", "file", "app"}`), and the last one of a text is the good one.
pub fn epub_of(folder: &Path, source: &str) -> Option<Epub> {
    if source.is_empty() {
        return None;
    }
    let list = std::fs::read_to_string(folder.join("indice.jsonl")).ok()?;
    // (as it is written there: with the bars of «C:\libro.pdf» twice)
    let written = serde_json::to_string(source).ok()?;
    let line = list
        .lines()
        .rev()
        .filter(|l| l.contains(&written))
        .filter_map(|l| serde_json::from_str::<serde_json::Value>(l).ok())
        .find(|l| l["source"] == source)?;
    epub_in(folder, &line)
}

/// The EPUBs of all the texts, by where each text came from: the list is read once.
pub fn all_epubs(folder: &Path) -> std::collections::HashMap<String, Epub> {
    let list = std::fs::read_to_string(folder.join("indice.jsonl")).unwrap_or_default();
    let last: std::collections::HashMap<String, serde_json::Value> = list
        .lines()
        .filter_map(|l| serde_json::from_str::<serde_json::Value>(l).ok())
        .filter_map(|l| Some((l["source"].as_str().filter(|s| !s.is_empty())?.to_string(), l)))
        .collect();
    last.into_iter().filter_map(|(source, l)| Some((source, epub_in(folder, &l)?))).collect()
}

/// The EPUB that a line of the list names, if it is there.
fn epub_in(folder: &Path, line: &serde_json::Value) -> Option<Epub> {
    let rel = Path::new(line["file"].as_str()?);
    // (only what is inside that folder)
    if !rel.components().all(|c| matches!(c, std::path::Component::Normal(_))) {
        return None;
    }
    let path: PathBuf = folder.components().chain(rel.components()).collect();
    path.is_file().then(|| Epub { path: path.to_string_lossy().into_owned(), same: line["app"] == true })
}

/// A chapter of an EPUB: its title in the contents, and what is read where it begins.
#[derive(Serialize, Debug, PartialEq)]
pub struct EpubChapter {
    pub title: String,
    pub text: String,
}

/// The contents of one of our EPUBs (scripts/datos/taller/epub.mjs), for the books that the app keeps by pages. None if
/// it cannot be read. Its chapters are looked for in the text of the app by their first words (chapters.ts).
pub fn epub_chapters(path: &Path) -> Vec<EpubChapter> {
    use std::io::Read;
    const TEXT: usize = 420;
    let mut out = Vec::new();
    let Some(mut zip) = std::fs::File::open(path).ok().and_then(|f| zip::ZipArchive::new(std::io::BufReader::new(f)).ok()) else {
        return out;
    };
    let mut read = |name: &str| {
        let mut s = String::new();
        zip.by_name(name).ok()?.read_to_string(&mut s).ok()?;
        Some(s)
    };
    let Some(nav) = read("b/nav.xhtml") else { return out };
    let mut page = (String::new(), String::new());
    for item in nav.split("<li><a href=\"").skip(1) {
        let Some((href, title)) = item.split_once("\">").and_then(|(h, r)| Some((h, r.split_once("</a>")?.0))) else { continue };
        let (file, id) = href.split_once('#').unwrap_or((href, ""));
        if page.0 != file {
            page = (file.to_string(), read(&format!("b/{file}")).unwrap_or_default());
        }
        let from = if id.is_empty() { page.1.find("<body") } else { page.1.find(&format!("id=\"{id}\"")) }.unwrap_or(page.1.len());
        let rest = page.1[from..].split_once('>').map_or("", |x| x.1);
        out.push(EpubChapter { title: words_of(title, 300), text: words_of(rest, TEXT) });
    }
    out
}

/// The text of a piece of XHTML, without its marks: about so many letters of it.
fn words_of(html: &str, most: usize) -> String {
    let (mut out, mut n) = (String::new(), 0);
    for (i, piece) in html.split('<').enumerate() {
        // («b>text» after a mark; the first one has none before it)
        let text = if i == 0 { piece } else { piece.split_once('>').map_or("", |x| x.1) };
        let text = text.replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"").replace("&amp;", "&");
        for w in text.split_whitespace() {
            if !out.is_empty() {
                out.push(' ');
            }
            out.push_str(w);
            n += w.chars().count() + 1;
        }
        if n >= most {
            break;
        }
    }
    out
}

/// The books that Calibre can read, and Windows usually cannot.
const EBOOKS: [&str; 5] = ["epub", "mobi", "azw3", "azw", "fb2"];

/// The program for an EPUB (or another book of its kind), if it is not the one that Windows would use: the *reader* of Calibre.
/// Windows gives them to Calibre itself, that does not show the book: it takes it into its library (Whisper, 25-12-2026: Calibre
/// is not to be touched). With another program chosen in Windows, that one (None).
#[cfg(windows)]
pub fn ebook_reader(path: &Path) -> Option<PathBuf> {
    let ext = crate::extract::ext(path);
    if !EBOOKS.contains(&ext.as_str()) || !calibre_takes(&program_id(&ext)) {
        return None;
    }
    ["ProgramFiles", "ProgramFiles(x86)"]
        .iter()
        .filter_map(std::env::var_os)
        .map(|p| Path::new(&p).join("Calibre2").join("ebook-viewer.exe"))
        .find(|p| p.is_file())
}

/// «calibre64bit.AssocFile.EPUB»; without a program, Windows would ask each time.
fn calibre_takes(program: &str) -> bool {
    program.is_empty() || program.to_lowercase().starts_with("calibre")
}

/// The name in the registry of the program that Windows has for this kind of file (empty: none).
#[cfg(windows)]
fn program_id(ext: &str) -> String {
    #[link(name = "shlwapi")]
    extern "system" {
        fn AssocQueryStringW(flags: u32, what: u32, ext: *const u16, extra: *const u16, out: *mut u16, len: *mut u32) -> i32;
    }
    const PROGID: u32 = 20;
    let ext: Vec<u16> = format!(".{ext}\0").encode_utf16().collect();
    let mut name = [0u16; 512];
    let mut len = name.len() as u32;
    // SAFETY: both texts end in 0 or have their length with them, and live until the call is over
    if unsafe { AssocQueryStringW(0, PROGID, ext.as_ptr(), std::ptr::null(), name.as_mut_ptr(), &mut len) } != 0 {
        return String::new();
    }
    String::from_utf16_lossy(&name[..name.iter().position(|&c| c == 0).unwrap_or(0)])
}

/// The file of a library a `lib/<id>/<path>` address asks for, only if it is inside that folder.
pub fn resolve(folder: &str, rel: &str) -> Option<PathBuf> {
    let root = std::fs::canonicalize(folder).ok()?;
    let p = std::fs::canonicalize(root.join(rel.replace('/', std::path::MAIN_SEPARATOR_STR))).ok()?;
    (p.starts_with(&root) && p.is_file()).then_some(p)
}

/// The name of a file or folder without what Windows does not let in one.
fn safe_name(name: &str) -> String {
    let s: String = name.chars().map(|c| if c.is_control() || "<>:\"/\\|?*".contains(c) { ' ' } else { c }).collect();
    s.split_whitespace().collect::<Vec<_>>().join(" ").trim_matches(['.', ' ']).to_string()
}

fn same_file(a: &Path, b: &Path) -> std::io::Result<bool> {
    let (mut x, mut y) = (std::fs::File::open(a)?, std::fs::File::open(b)?);
    if x.metadata()?.len() != y.metadata()?.len() {
        return Ok(false);
    }
    let (mut p, mut q) = (vec![0u8; 1 << 16], vec![0u8; 1 << 16]);
    loop {
        let n = x.read(&mut p)?;
        if n == 0 {
            return Ok(true);
        }
        y.read_exact(&mut q[..n])?;
        if p[..n] != q[..n] {
            return Ok(false);
        }
    }
}

/// A recording of the PC put in the folder of the recordings (Whisper, 26-12-2026: «an option for me to add a song to some
/// canciones that has no audio»): copied to the folder of who sings (`singer`; "": the folder itself), never over another
/// file; one that is in there already stays where it is. Its path inside the folder, with «/».
pub fn add_audio(folder: &str, file: &str, singer: &str) -> Res<String> {
    let from = std::fs::canonicalize(file).map_err(|_| format!("No se encuentra el archivo: {file}"))?;
    if kind_of(&from) != "audio" {
        return Err(format!("No es un archivo de audio: {file}"));
    }
    let root = std::fs::canonicalize(folder).map_err(|_| format!("No se encuentra la carpeta: {folder}"))?;
    if from.starts_with(&root) {
        return Ok(rel_of(&root, &from));
    }
    let dir = match safe_name(singer) {
        s if s.is_empty() => root.clone(),
        s => root.join(s),
    };
    std::fs::create_dir_all(&dir).map_err(e)?;
    let stem = safe_name(&from.file_stem().unwrap_or_default().to_string_lossy());
    let ext = from.extension().unwrap_or_default().to_string_lossy().to_string();
    for n in 1..1000 {
        let to = dir.join(if n == 1 { format!("{stem}.{ext}") } else { format!("{stem} ({n}).{ext}") });
        if to.exists() {
            // (the same recording, added before)
            if same_file(&from, &to).unwrap_or(false) {
                return Ok(rel_of(&root, &to));
            }
            continue;
        }
        // (whole or not at all: a copy left half way is not one more recording)
        let part = dir.join(format!("{stem}.{ext}.part"));
        let done = std::fs::copy(&from, &part).and_then(|_| std::fs::rename(&part, &to));
        if let Err(x) = done {
            let _ = std::fs::remove_file(&part);
            return Err(format!("No se ha podido copiar: {x}"));
        }
        return Ok(rel_of(&root, &to));
    }
    Err("Hay demasiados archivos con ese nombre".into())
}

/// «%20» etc. back to the letters (UTF-8).
pub fn percent_decode(s: &str) -> String {
    let b = s.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' && i + 2 < b.len() {
            if let Some(v) = std::str::from_utf8(&b[i + 1..i + 3]).ok().and_then(|h| u8::from_str_radix(h, 16).ok()) {
                out.push(v);
                i += 3;
                continue;
            }
        }
        out.push(b[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// .srt subtitles as WebVTT (what the window's <track> reads).
fn srt_to_vtt(text: &str) -> String {
    let mut out = String::from("WEBVTT\n\n");
    for line in text.replace('\r', "").lines() {
        if line.contains("-->") {
            out.push_str(&line.replace(',', "."));
        } else {
            out.push_str(line);
        }
        out.push('\n');
    }
    out
}

/// A piece of a file at most this long per answer: a video plays while it comes.
const CHUNK: u64 = 4 * 1024 * 1024;

/// The answer for a library file: whole (small files, pages, subtitles) or the piece the «Range» asks for.
pub fn respond(path: &Path, range: Option<&str>) -> tauri::http::Response<Vec<u8>> {
    let fail = |code: u16| tauri::http::Response::builder().status(code).body(Vec::new()).unwrap();
    let ext = crate::extract::ext(path);
    if ext == "srt" {
        let Ok(bytes) = std::fs::read(path) else { return fail(404) };
        return tauri::http::Response::builder()
            .header("Access-Control-Allow-Origin", "*")
            .header("Content-Type", "text/vtt; charset=utf-8")
            .body(srt_to_vtt(&crate::text::decode(&bytes)).into_bytes())
            .unwrap();
    }
    let Ok(mut f) = std::fs::File::open(path) else { return fail(404) };
    let len = f.metadata().map(|m| m.len()).unwrap_or(0);
    let mime = mime(path);
    let wanted = range.and_then(|r| r.trim().strip_prefix("bytes=")).and_then(|r| {
        let (a, b) = r.split_once('-')?;
        let (a, b) = (a.trim(), b.trim());
        if a.is_empty() {
            // the last N bytes
            let n: u64 = b.parse().ok()?;
            Some((len.saturating_sub(n), len.saturating_sub(1)))
        } else {
            let a: u64 = a.parse().ok()?;
            let b: u64 = if b.is_empty() { len.saturating_sub(1) } else { b.parse().ok()? };
            Some((a, b.min(len.saturating_sub(1))))
        }
    });
    let media = matches!(kind_of(path), "audio" | "video");
    let (start, end) = match wanted {
        Some((a, b)) if a < len && a <= b => (a, b.min(a + CHUNK - 1)),
        Some(_) => {
            return tauri::http::Response::builder()
                .status(416)
                .header("Content-Range", format!("bytes */{len}"))
                .body(Vec::new())
                .unwrap()
        }
        // no range: a big media file starts as a piece too (the player asks for the rest)
        None if media && len > CHUNK => (0, CHUNK - 1),
        None => {
            let mut data = Vec::with_capacity(len as usize);
            if f.read_to_end(&mut data).is_err() {
                return fail(500);
            }
            let mut answer = tauri::http::Response::builder();
            if matches!(ext.as_str(), "htm" | "html" | "svg") {
                // a page saved from the internet is only read: its programs do not run, and it cannot reach this program
                answer = answer.header("Content-Security-Policy", "sandbox allow-popups");
            }
            return answer
                .header("Access-Control-Allow-Origin", "*")
                .header("Content-Type", mime)
                .header("Accept-Ranges", "bytes")
                .header("Cache-Control", "no-store")
                .body(data)
                .unwrap();
        }
    };
    let mut data = vec![0u8; (end - start + 1) as usize];
    if f.seek(SeekFrom::Start(start)).is_err() || f.read_exact(&mut data).is_err() {
        return fail(500);
    }
    tauri::http::Response::builder()
        .status(206)
        .header("Access-Control-Allow-Origin", "*")
            .header("Content-Type", mime)
        .header("Accept-Ranges", "bytes")
        .header("Content-Range", format!("bytes {start}-{end}/{len}"))
        .header("Cache-Control", "no-store")
        .body(data)
        .unwrap()
}

// ---------------------------------------------------------------- search only in one library

/// The index of the libraries' texts, next to the database (derived: it can always be made again).
pub fn index_path(db_path: &Path) -> PathBuf {
    db_path.with_file_name("biodata-biblioteca.db")
}

/// How the texts are kept in the index: 2, with the same folded words as the search of the app («Krishna» = «Kṛṣṇa»).
const INDEX_VERSION: i64 = 2;
static MAKING: Mutex<()> = Mutex::new(());

/// The index as it is (its list of files is the same in every version).
fn connect(db_path: &Path) -> Res<Connection> {
    let c = Connection::open(index_path(db_path)).map_err(e)?;
    c.busy_timeout(std::time::Duration::from_secs(60)).map_err(e)?;
    // (it can be made again from the files: a sudden power cut may lose the last ones, never spoil it)
    c.execute_batch(
        "PRAGMA journal_mode = WAL;
         PRAGMA synchronous = NORMAL;
         CREATE TABLE IF NOT EXISTS files(folder TEXT NOT NULL, rel TEXT NOT NULL, size INTEGER, mtime INTEGER,
           PRIMARY KEY(folder, rel));",
    )
    .map_err(e)?;
    Ok(c)
}

fn version(c: &Connection) -> Res<i64> {
    c.query_row("PRAGMA user_version", [], |r| r.get(0)).map_err(e)
}

fn open_index(db_path: &Path) -> Res<Connection> {
    let mut c = connect(db_path)?;
    if version(&c)? < INDEX_VERSION {
        let _one = MAKING.lock().unwrap_or_else(|p| p.into_inner());
        if version(&c)? < INDEX_VERSION {
            fold_index(&mut c)?;
        }
    }
    Ok(c)
}

/// The index of before (version 1: its words as they are written) into the one of now, without reading the files again.
fn fold_index(c: &mut Connection) -> Res<()> {
    let tx = c.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate).map_err(e)?;
    tx.execute_batch(
        "CREATE TABLE IF NOT EXISTS texts(id INTEGER PRIMARY KEY, folder TEXT NOT NULL, rel TEXT NOT NULL, at INTEGER NOT NULL, text TEXT NOT NULL);
         CREATE INDEX IF NOT EXISTS texts_of ON texts(folder, rel);
         CREATE VIRTUAL TABLE IF NOT EXISTS words USING fts5(body, content='', contentless_delete=1,
           tokenize='unicode61 remove_diacritics 0', prefix='2 3');",
    )
    .map_err(e)?;
    let before = tx.query_row("SELECT count(*) > 0 FROM sqlite_master WHERE name = 'pieces'", [], |r| r.get::<_, bool>(0)).map_err(e)?;
    if before {
        {
            let mut st = tx.prepare("SELECT folder, rel, at, text FROM pieces").map_err(e)?;
            let mut rows = st.query([]).map_err(e)?;
            while let Some(r) = rows.next().map_err(e)? {
                let (folder, rel, at, text): (String, String, i64, String) =
                    (r.get(0).map_err(e)?, r.get(1).map_err(e)?, r.get(2).map_err(e)?, r.get(3).map_err(e)?);
                put_piece(&tx, &folder, &rel, at, &text)?;
            }
        }
        tx.execute_batch("DROP TABLE pieces").map_err(e)?;
    }
    tx.pragma_update(None, "user_version", INDEX_VERSION).map_err(e)?;
    tx.commit().map_err(e)?;
    if before {
        // (only to give back its room: without it the search is the same)
        let _ = c.execute_batch("VACUUM");
    }
    Ok(())
}

fn put_piece(c: &Connection, folder: &str, rel: &str, at: i64, text: &str) -> Res<()> {
    c.prepare_cached("INSERT INTO texts(folder, rel, at, text) VALUES (?1, ?2, ?3, ?4)").map_err(e)?.execute(params![folder, rel, at, text]).map_err(e)?;
    let folded = crate::fold::fold_text(&crate::text::plain(text));
    c.prepare_cached("INSERT INTO words(rowid, body) VALUES (?1, ?2)").map_err(e)?.execute(params![c.last_insert_rowid(), folded]).map_err(e)?;
    Ok(())
}

fn drop_pieces(c: &Connection, folder: &str, rel: &str) -> Res<()> {
    c.execute("DELETE FROM words WHERE rowid IN (SELECT id FROM texts WHERE folder = ?1 AND rel = ?2)", params![folder, rel]).map_err(e)?;
    c.execute("DELETE FROM texts WHERE folder = ?1 AND rel = ?2", params![folder, rel]).map_err(e)?;
    Ok(())
}

fn mtime(p: &Path) -> i64 {
    std::fs::metadata(p).and_then(|m| m.modified()).ok().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map_or(0, |d| d.as_secs() as i64)
}

/// The searchable pieces of a file: (where — page number or second —, text).
fn pieces_of(path: &Path) -> Vec<(i64, String)> {
    let ext = crate::extract::ext(path);
    match ext.as_str() {
        "pdf" => {
            let Ok(bytes) = std::fs::read(path) else { return vec![] };
            if bytes.len() > 120 * 1024 * 1024 {
                return vec![];
            }
            let pages = std::panic::catch_unwind(|| pdf_extract::extract_text_from_mem_by_pages(&bytes));
            let Ok(Ok(pages)) = pages else { return vec![] };
            pages
                .into_iter()
                .enumerate()
                .map(|(i, t)| {
                    let t = t.split_whitespace().collect::<Vec<_>>().join(" ");
                    let t = if t.chars().filter(|c| "äåëöòùÄÅËÖÒ".contains(*c)).count() >= 5 { crate::extract::balaram_to_iast(&t) } else { t };
                    (i as i64 + 1, t)
                })
                .filter(|(_, t)| !t.is_empty())
                .collect()
        }
        "htm" | "html" | "txt" | "md" | "docx" | "doc" => {
            let Ok(bytes) = std::fs::read(path) else { return vec![] };
            let text = crate::extract::read_document(path, &bytes).unwrap_or_default();
            // in pieces of some paragraphs, so a hit shows where it is
            let mut out = Vec::new();
            let mut cur = String::new();
            for para in text.split("\n\n") {
                cur.push_str(para.trim());
                cur.push('\n');
                if cur.len() > 2500 {
                    out.push((out.len() as i64 + 1, std::mem::take(&mut cur)));
                }
            }
            if !cur.trim().is_empty() {
                out.push((out.len() as i64 + 1, cur));
            }
            out
        }
        "srt" | "vtt" => {
            // a piece every minute or so, starting at its first subtitle's second
            let Ok(bytes) = std::fs::read(path) else { return vec![] };
            let text = crate::text::decode(&bytes).replace('\r', "");
            let mut out: Vec<(i64, String)> = Vec::new();
            let mut at = 0i64;
            let mut cur = String::new();
            for block in text.split("\n\n") {
                let mut lines = block.lines().filter(|l| !l.trim().is_empty());
                let mut time = None;
                let mut words = Vec::new();
                for l in lines.by_ref() {
                    if l.contains("-->") {
                        let t = l.split("-->").next().unwrap_or("").trim().replace(',', ".");
                        let parts: Vec<f64> = t.split(':').filter_map(|x| x.parse().ok()).collect();
                        time = Some(parts.iter().fold(0.0, |acc, x| acc * 60.0 + x) as i64);
                    } else if time.is_some() {
                        words.push(l.trim().to_string());
                    }
                }
                let Some(t) = time else { continue };
                if cur.is_empty() {
                    at = t;
                }
                cur.push_str(&words.join(" "));
                cur.push(' ');
                if t - at >= 60 {
                    out.push((at, std::mem::take(&mut cur)));
                }
            }
            if !cur.trim().is_empty() {
                out.push((at, cur));
            }
            out
        }
        _ => vec![],
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IndexState {
    pub files: usize,
    pub changed: usize,
}

/// Brings the index of a library up to date (only the files new or changed since the last time). `later`: the books that
/// are not read now (the app has their text already, and reading a PDF is slow); those that were read stay.
pub fn update_index(db_path: &Path, folder: &str, later: &std::collections::HashSet<String>) -> Res<IndexState> {
    let entries = scan(folder)?;
    let mut c = open_index(db_path)?;
    let known: std::collections::HashMap<String, (i64, i64)> = {
        let mut st = c.prepare("SELECT rel, size, mtime FROM files WHERE folder = ?1").map_err(e)?;
        let rows = st.query_map([folder], |r| Ok((r.get::<_, String>(0)?, (r.get(1)?, r.get(2)?)))).map_err(e)?;
        rows.filter_map(|r| r.ok()).collect()
    };
    let root = PathBuf::from(folder);
    let wanted: Vec<&Entry> = entries.iter().filter(|x| matches!(x.kind, "book" | "page" | "subtitle")).collect();
    let mut changed = 0;
    for x in &wanted {
        let p = root.join(&x.rel);
        let m = mtime(&p);
        if known.get(&x.rel) == Some(&(x.size as i64, m)) || later.contains(&x.rel) {
            continue;
        }
        let pieces = pieces_of(&p);
        let tx = c.transaction().map_err(e)?;
        drop_pieces(&tx, folder, &x.rel)?;
        for (at, text) in pieces {
            put_piece(&tx, folder, &x.rel, at, &text)?;
        }
        tx.execute("INSERT OR REPLACE INTO files(folder, rel, size, mtime) VALUES (?1, ?2, ?3, ?4)", params![folder, x.rel, x.size as i64, m])
            .map_err(e)?;
        tx.commit().map_err(e)?;
        changed += 1;
    }
    // files that are gone
    let present: std::collections::HashSet<&str> = wanted.iter().map(|x| x.rel.as_str()).collect();
    for rel in known.keys().filter(|r| !present.contains(r.as_str())) {
        drop_pieces(&c, folder, rel)?;
        c.execute("DELETE FROM files WHERE folder = ?1 AND rel = ?2", params![folder, rel]).map_err(e)?;
    }
    Ok(IndexState { files: wanted.len(), changed })
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Hit {
    pub rel: String,
    /// page of a book, piece of a page, second of a video's subtitles
    pub at: i64,
    /// HTML, with what was looked for in <mark>
    pub snippet: String,
}

/// How long an extract is, in words.
const EXTRACT: usize = 34;

/// Search only in one library's texts.
pub fn search(db_path: &Path, folder: &str, q: &str, limit: usize) -> Res<Vec<Hit>> {
    let read = crate::search::parse_query(q, false);
    let Some(fts) = &read.fts else { return Ok(vec![]) };
    let c = open_index(db_path)?;
    let mut st = c
        .prepare(
            "SELECT t.rel, t.at, t.text FROM words JOIN texts t ON t.id = words.rowid
             WHERE words MATCH ?2 AND t.folder = ?1 ORDER BY bm25(words) LIMIT ?3",
        )
        .map_err(e)?;
    let rows = st
        .query_map(params![folder, fts, limit as i64], |r| {
            let text: String = r.get(2)?;
            Ok(Hit { rel: r.get(0)?, at: r.get(1)?, snippet: crate::text::snippet(&text, &read.terms, EXTRACT).0 })
        })
        .map_err(e)?;
    rows.collect::<Result<_, _>>().map_err(e)
}

/// A file of any library with the words looked for.
#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Found {
    /// whose library
    pub lib: i64,
    pub rel: String,
    /// the page, the piece or the second that has them best
    pub at: i64,
    /// how many pages or pieces have them
    pub times: i64,
    /// how well it has them (bm25: the lower the better)
    pub score: f64,
}

/// Every file of these libraries that has the words (an FTS expression of search::parse_query), each one once.
pub fn find(db_path: &Path, folders: &[(i64, String)], fts: &str) -> Res<Vec<Found>> {
    let c = open_index(db_path)?;
    let mut st = c
        .prepare(
            "WITH hits AS MATERIALIZED (
               SELECT t.folder AS folder, t.rel AS rel, t.at AS at, bm25(words) AS score
               FROM words JOIN texts t ON t.id = words.rowid WHERE words MATCH ?1)
             SELECT folder, rel, at, count(*), min(score) FROM hits GROUP BY folder, rel",
        )
        .map_err(e)?;
    let mut rows = st.query([fts]).map_err(e)?;
    let mut out = Vec::new();
    while let Some(r) = rows.next().map_err(e)? {
        let folder: String = r.get(0).map_err(e)?;
        // (the index keeps those of a folder that is no longer linked)
        let Some((lib, _)) = folders.iter().find(|(_, f)| *f == folder) else { continue };
        out.push(Found { lib: *lib, rel: r.get(1).map_err(e)?, at: r.get(2).map_err(e)?, times: r.get(3).map_err(e)?, score: r.get(4).map_err(e)? });
    }
    Ok(out)
}

/// Before any other, those that have the words one after the other (search::together_first, for the files).
pub fn together_first(all: &mut [Found], so: Vec<Found>) {
    let so: HashMap<(i64, String), Found> = so.into_iter().map(|x| ((x.lib, x.rel.clone()), x)).collect();
    for x in all {
        if let Some(best) = so.get(&(x.lib, x.rel.clone())) {
            (x.at, x.score) = (best.at, best.score + crate::search::TOGETHER);
        }
    }
}

/// The extracts of those files, for what is on screen: (folder, file, page or piece or second) → HTML with <mark>.
pub fn extracts(db_path: &Path, wanted: &[(String, String, i64)], terms: &[crate::text::Term]) -> Res<Vec<String>> {
    let c = open_index(db_path)?;
    let mut st = c.prepare("SELECT text FROM texts WHERE folder = ?1 AND rel = ?2 AND at = ?3 LIMIT 1").map_err(e)?;
    wanted
        .iter()
        .map(|(folder, rel, at)| {
            let text: Option<String> = st.query_row(params![folder, rel, at], |r| r.get(0)).optional().map_err(e)?;
            Ok(text.map(|t| crate::text::snippet(&t, terms, EXTRACT).0).unwrap_or_default())
        })
        .collect()
}

/// How many files of a library are in the index (0: never indexed).
pub fn indexed(db_path: &Path, folder: &str) -> usize {
    connect(db_path)
        .ok()
        .and_then(|c| c.query_row("SELECT count(*) FROM files WHERE folder = ?1", [folder], |r| r.get::<_, i64>(0)).optional().ok().flatten())
        .unwrap_or(0) as usize
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Prepares the search index of every library of a database without the app:
    /// `BIO_DB=<…\biodata.db> cargo test index_all_libraries -- --ignored --nocapture`
    /// (only reads the database; writes the derived `biodata-biblioteca.db` next to it).
    #[test]
    #[ignore]
    fn index_all_libraries() {
        let db = PathBuf::from(std::env::var("BIO_DB").expect("BIO_DB"));
        let conn = Connection::open_with_flags(&db, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY).unwrap();
        for (id, folder) in all_folders(&conn).unwrap() {
            let t = std::time::Instant::now();
            match update_index(&db, &folder, &Default::default()) {
                Ok(s) => println!("#{id} {folder}: {} archivos, {} nuevos, {:?}", s.files, s.changed, t.elapsed()),
                Err(err) => println!("#{id} {folder}: ERROR {err}"),
            }
        }
    }

    #[test]
    fn the_epub_of_a_book() {
        let dir = std::env::temp_dir().join(format!("epubs-{}", std::process::id()));
        std::fs::create_dir_all(dir.join("Bhānu Svāmī")).unwrap();
        std::fs::write(dir.join("Bhānu Svāmī").join("Ujjvala-nīlamaṇi.epub"), "x").unwrap();
        std::fs::write(
            dir.join("indice.jsonl"),
            concat!(
                r#"{"source":"calibre:2309","file":"Bhānu Svāmī/Viejo.epub","app":false}"#, "\n",
                r#"{"source":"calibre:2309","file":"Bhānu Svāmī/Ujjvala-nīlamaṇi.epub","app":false}"#, "\n",
                r#"{"source":"calibre:23","file":"../fuera.epub","app":true}"#, "\n",
                r#"{"source":"calibre:24","file":"no está.epub","app":true}"#, "\n",
                r#"{"source":"C:\\libros\\Uno.pdf","file":"Bhānu Svāmī/Ujjvala-nīlamaṇi.epub","app":true}"#, "\n",
                r#"{"source":"calibre:2309","fi"#, // (the power went off)
            ),
        )
        .unwrap();
        let e = epub_of(&dir, "calibre:2309").unwrap();
        assert!(e.path.ends_with("Ujjvala-nīlamaṇi.epub") && !e.path.contains('/') == cfg!(windows) && !e.same);
        assert!(epub_of(&dir, "C:\\libros\\Uno.pdf").unwrap().same);
        // «calibre:23» is not «calibre:2309», and nothing outside the folder nor a file that is not there
        for no in ["calibre:23", "calibre:24", "calibre:230", ""] {
            assert_eq!(epub_of(&dir, no), None, "{no}");
        }
        assert_eq!(epub_of(&dir.join("otra"), "calibre:2309"), None);
        // all of them at once: the same ones
        let all = all_epubs(&dir);
        assert_eq!(all.len(), 2);
        for s in ["calibre:2309", "C:\\libros\\Uno.pdf"] {
            assert_eq!(all.get(s), epub_of(&dir, s).as_ref(), "{s}");
        }
        assert!(all_epubs(&dir.join("otra")).is_empty());
        // Calibre itself would take the book into its library
        for (program, takes) in [("calibre64bit.AssocFile.EPUB", true), ("", true), ("Thorium.epub", false), ("AppXvepbp3z66accmsd0x877zbbxjctkpr6t", false)] {
            assert_eq!(calibre_takes(program), takes, "{program}");
        }
        #[cfg(windows)]
        assert_eq!(ebook_reader(Path::new("C:\\libro.pdf")), None);
        // its text has gone into the app
        let list = std::fs::read_to_string(dir.join("indice.jsonl")).unwrap();
        std::fs::write(dir.join("indice.jsonl"), list + "\n" + r#"{"source":"calibre:2309","file":"Bhānu Svāmī/Ujjvala-nīlamaṇi.epub","app":true}"#).unwrap();
        assert!(epub_of(&dir, "calibre:2309").unwrap().same);
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn the_chapters_of_an_epub() {
        use std::io::Write;
        let file = std::env::temp_dir().join(format!("chapters-{}.epub", std::process::id()));
        let mut zip = zip::ZipWriter::new(std::fs::File::create(&file).unwrap());
        for (name, text) in [
            ("b/nav.xhtml", r#"<nav><ol><li><a href="c001.xhtml#s0">Rādhā &amp; Kṛṣṇa</a></li><li><a href="c001.xhtml#s2">Song 1</a></li><li><a href="no.xhtml">Lost</a></li></ol></nav>"#),
            ("b/c001.xhtml", r#"<html><head><title>no</title></head><body><div id="s0"></div><h2>Rādhā</h2><p>One<br/>two <em>three</em></p><div id="s2"></div><p class="v">bhuliyā &lt;tomāre&gt;</p></body></html>"#),
        ] {
            zip.start_file(name, zip::write::SimpleFileOptions::default()).unwrap();
            zip.write_all(text.as_bytes()).unwrap();
        }
        zip.finish().unwrap();
        let got = epub_chapters(&file);
        std::fs::remove_file(&file).unwrap();
        let ch = |title: &str, text: &str| EpubChapter { title: title.into(), text: text.into() };
        assert_eq!(got, [ch("Rādhā & Kṛṣṇa", "Rādhā One two three bhuliyā <tomāre>"), ch("Song 1", "bhuliyā <tomāre>"), ch("Lost", "")]);
        // one that is not there, or that is not an EPUB: none
        assert!(epub_chapters(&file).is_empty());
    }

    #[test]
    fn the_words_of_every_library() {
        let dir = std::env::temp_dir().join(format!("lib-words-{}", std::process::id()));
        let (one, two) = (dir.join("one"), dir.join("two"));
        std::fs::create_dir_all(&one).unwrap();
        std::fs::create_dir_all(&two).unwrap();
        std::fs::write(one.join("1973-04-18 Class.md"), "**Prabhupāda:** Kṛṣṇa consciousness is not artificial.\n\nChant the holy name.").unwrap();
        std::fs::write(two.join("Talk.srt"), "1\n00:00:05,000 --> 00:00:09,000\nKrishna is the supreme\n\n2\n00:02:00,000 --> 00:02:09,000\nand Radha is his Krishna-shakti, Krishna\n").unwrap();
        std::fs::write(two.join("Later.txt"), "Krishna in a book read later").unwrap();
        let db = dir.join("biodata.db");
        let (f1, f2) = (one.to_string_lossy().to_string(), two.to_string_lossy().to_string());

        // the index of before: its words as they are written, and a file that is already in it
        {
            let c = Connection::open(index_path(&db)).unwrap();
            c.execute_batch(
                "CREATE TABLE files(folder TEXT NOT NULL, rel TEXT NOT NULL, size INTEGER, mtime INTEGER, PRIMARY KEY(folder, rel));
                 CREATE VIRTUAL TABLE pieces USING fts5(folder UNINDEXED, rel UNINDEXED, at UNINDEXED, text, tokenize = 'unicode61 remove_diacritics 2');",
            )
            .unwrap();
            let p = one.join("1973-04-18 Class.md");
            c.execute("INSERT INTO files VALUES (?1, '1973-04-18 Class.md', ?2, ?3)", params![f1, p.metadata().unwrap().len() as i64, mtime(&p)]).unwrap();
            c.execute("INSERT INTO pieces VALUES (?1, '1973-04-18 Class.md', 1, 'Kṛṣṇa consciousness as it was read')", params![f1]).unwrap();
        }
        assert_eq!(indexed(&db, &f1), 1);
        let later = ["Later.txt".to_string()].into();
        assert_eq!(update_index(&db, &f1, &later).unwrap().changed, 0);
        assert_eq!(update_index(&db, &f2, &later).unwrap().changed, 1);

        let folders = vec![(125, f1.clone()), (398, f2.clone())];
        let look = |q: &str| {
            let read = crate::search::parse_query(q, false);
            let mut l = find(&db, &folders, read.fts.as_deref().unwrap()).unwrap();
            l.sort_by_key(|x| x.lib);
            l
        };
        // however it is written, in both; the subtitles by the second they are said at, and what was read before is kept
        for q in ["krishna", "Kṛṣṇa", "krsna"] {
            let l = look(q);
            assert_eq!(l.iter().map(|x| (x.lib, x.times)).collect::<Vec<_>>(), [(125, 1), (398, 1)], "{q}");
        }
        assert_eq!(look("krishna shakti")[0].at, 5);
        assert!(look("read later").is_empty());
        assert_eq!(find(&db, &folders[..1], "\"krsna\"").unwrap().len(), 1);
        let read = crate::search::parse_query("krishna", false);
        let x = extracts(&db, &[(f1.clone(), "1973-04-18 Class.md".into(), 1), (f2.clone(), "none".into(), 1)], &read.terms).unwrap();
        assert_eq!(x, ["<mark>Kṛṣṇa</mark> consciousness as it was read", ""]);
        // the book that was left for later, when its library is searched by itself; and a file that is gone
        assert_eq!(update_index(&db, &f2, &Default::default()).unwrap().changed, 1);
        assert_eq!(search(&db, &f2, "krsna", 10).unwrap().len(), 2);
        assert!(search(&db, &f2, "  ", 10).unwrap().is_empty());
        std::fs::remove_file(two.join("Later.txt")).unwrap();
        update_index(&db, &f2, &Default::default()).unwrap();
        assert!(look("read later").is_empty());
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn note_pictures() {
        let dir = std::env::temp_dir().join(format!("lib-notes-{}", std::process::id()));
        let pic = dir.join("Lectures").join("_resources").join("Pic");
        std::fs::create_dir_all(&pic).unwrap();
        std::fs::create_dir_all(dir.join("Lectures").join("2001")).unwrap();
        std::fs::write(dir.join("Lectures").join("2001").join("Jul-19 Ritvik.md"), "![[beautifulGurudevacfbc.jpg]]").unwrap();
        std::fs::write(pic.join("beautifulgurudevacfbc.jpg"), "x").unwrap();
        let f = dir.to_string_lossy().to_string();
        assert_eq!(
            attachment(&f, "Lectures/2001/Jul-19 Ritvik.md", "beautifulGurudevacfbc.jpg").as_deref(),
            Some("Lectures/_resources/Pic/beautifulgurudevacfbc.jpg")
        );
        assert_eq!(attachment(&f, "Lectures/2001/Jul-19 Ritvik.md", "nothere.jpg"), None);
        // the pictures are not files of the library
        let list = scan(&f).unwrap();
        assert!(list.iter().all(|x| !x.rel.contains("_resources")));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_recording_put_in_the_folder() {
        let dir = std::env::temp_dir().join(format!("lib-add-{}", std::process::id()));
        let (root, pc) = (dir.join("songs"), dir.join("pc"));
        std::fs::create_dir_all(root.join("Krishna das")).unwrap();
        std::fs::create_dir_all(&pc).unwrap();
        let f = pc.join("Jaya rādhe.mp3");
        std::fs::write(&f, b"one").unwrap();
        std::fs::write(root.join("Krishna das/Jaya rādhe.mp3"), b"two").unwrap();
        let add = |file: &Path, who: &str| add_audio(&root.to_string_lossy(), &file.to_string_lossy(), who);
        // (another one called the same is not touched; and the same one again is not copied twice)
        assert_eq!(add(&f, "Krishna das").unwrap(), "Krishna das/Jaya rādhe (2).mp3");
        assert_eq!(add(&f, "Krishna das").unwrap(), "Krishna das/Jaya rādhe (2).mp3");
        assert_eq!(std::fs::read(root.join("Krishna das/Jaya rādhe.mp3")).unwrap(), b"two");
        assert_eq!(std::fs::read(root.join("Krishna das/Jaya rādhe (2).mp3")).unwrap(), b"one");
        // a singer that has no folder; nobody known; and a name that is no way out of the folder
        assert_eq!(add(&f, "Aindra: Prabhu?").unwrap(), "Aindra Prabhu/Jaya rādhe.mp3");
        assert_eq!(add(&f, " ").unwrap(), "Jaya rādhe.mp3");
        assert_eq!(add(&f, "../..").unwrap(), "Jaya rādhe.mp3");
        // one that is there already stays where it is; the one of the PC too
        assert_eq!(add(&root.join("Krishna das/Jaya rādhe.mp3"), "Aindra").unwrap(), "Krishna das/Jaya rādhe.mp3");
        assert!(f.is_file());
        std::fs::write(pc.join("a.txt"), b"x").unwrap();
        assert!(add(&pc.join("a.txt"), "").is_err() && add(&pc.join("none.mp3"), "").is_err());
        assert_eq!(scan(&root.to_string_lossy()).unwrap().len(), 4);
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn a_video_turned_into_mp4() {
        let dir = std::env::temp_dir().join(format!("lib-rm-{}", std::process::id()));
        std::fs::create_dir_all(dir.join("AC 20")).unwrap();
        for f in ["AC 20/ac 20_P03.rm", "AC 20/AC 20_P03 · Silent footage.mp4", "AC 20/ac 20_P04.rm", "AC 20/ac 20_P04.mp4", "AC 20/ac 20_P05.rm", "AC 20/ac 20_P055.mp4", "ac 20_P03.rm"] {
            std::fs::write(dir.join(f), b"x").unwrap();
        }
        let mut names: Vec<String> = scan(&dir.to_string_lossy()).unwrap().into_iter().map(|e| e.rel).collect();
        names.sort();
        // (the one of another folder, and the one that has none, are still there)
        assert_eq!(names, ["AC 20/AC 20_P03 · Silent footage.mp4", "AC 20/ac 20_P04.mp4", "AC 20/ac 20_P05.rm", "AC 20/ac 20_P055.mp4", "ac 20_P03.rm"]);
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn calibre_folders() {
        let dir = std::env::temp_dir().join(format!("lib-calibre-{}", std::process::id()));
        let a = dir.join("Books").join("Beyond Liberation - 4th (2224)");
        let b = dir.join("Books").join("True Conception (2199)");
        std::fs::create_dir_all(&a).unwrap();
        std::fs::create_dir_all(&b).unwrap();
        std::fs::write(a.join("Beyond Liberation - 4th - Sri Srimad.pdf"), "x").unwrap();
        std::fs::write(a.join("cover.jpg"), "x").unwrap();
        std::fs::write(b.join("True Conception - Sri.pdf"), "x").unwrap();
        std::fs::write(b.join("cover.jpg"), "x").unwrap();
        std::fs::write(b.join("metadata.opf"), "<package><metadata><dc:title>True Conception Of Sri Guru Tattva</dc:title></metadata></package>").unwrap();
        std::fs::write(dir.join("photo.jpg"), "x").unwrap();
        let list = scan(&dir.to_string_lossy()).unwrap();
        let books: Vec<_> = list.iter().filter(|x| x.kind == "book").collect();
        assert_eq!(books.len(), 2);
        assert!(books.iter().all(|x| x.dir == "Books"));
        assert_eq!(books[0].title.as_deref(), Some("Beyond Liberation - 4th"));
        assert_eq!(books[0].cover.as_deref(), Some("Books/Beyond Liberation - 4th (2224)/cover.jpg"));
        assert_eq!(books[1].title.as_deref(), Some("True Conception Of Sri Guru Tattva"));
        // the covers are not images of the library; a picture of its own is
        let imgs: Vec<_> = list.iter().filter(|x| x.kind == "image").map(|x| x.rel.as_str()).collect();
        assert_eq!(imgs, vec!["photo.jpg"]);
        assert!(list.iter().all(|x| !x.name.ends_with(".opf")));
        assert_eq!(calibre_title("Arcana-Dipika_  - 1st ed (2256)"), "Arcana-Dipika_  - 1st ed");
        assert_eq!(calibre_title("Seminar (Puri)"), "Seminar (Puri)");
        // a book's PDF by its Calibre number («(224)» is not «(2224)»)
        let pdf = calibre_pdf(&dir, true, "2224").unwrap();
        assert!(pdf.ends_with("Beyond Liberation - 4th - Sri Srimad.pdf"));
        assert!(calibre_pdf(&dir, true, "224").is_none());
        // remembered, but looked for again when it is no longer in its place
        assert_eq!(calibre_pdf(&dir, true, "2224").unwrap(), pdf);
        let moved = pdf.with_file_name("Another name.pdf");
        std::fs::rename(&pdf, &moved).unwrap();
        assert_eq!(calibre_pdf(&dir, true, "2224").unwrap(), moved);
        std::fs::rename(&moved, &pdf).unwrap();
        assert!(calibre_pdf(&dir.join("Books"), false, "2199").unwrap().ends_with("True Conception - Sri.pdf"));
        assert!(source_pdf(&dir.to_string_lossy(), "calibre:abc").is_none());
        assert!(source_pdf(&dir.to_string_lossy(), "calibre:2224").unwrap().ends_with("Beyond Liberation - 4th - Sri Srimad.pdf"));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn ranges_and_folders() {
        let dir = std::env::temp_dir().join(format!("lib-test-{}", std::process::id()));
        let sub = dir.join("Lectures").join("X_archivos");
        std::fs::create_dir_all(&sub).unwrap();
        std::fs::write(dir.join("Lectures").join("X.htm"), "<html><body><p>Sadhu sanga is everything</p></body></html>").unwrap();
        std::fs::write(sub.join("a.js"), "x").unwrap();
        std::fs::write(dir.join("talk.mp4"), vec![7u8; 1000]).unwrap();
        std::fs::write(dir.join("talk.srt"), "1\n00:00:01,000 --> 00:00:03,000\nHello Kṛṣṇa\n").unwrap();
        let f = dir.to_string_lossy().to_string();
        let list = scan(&f).unwrap();
        assert_eq!(list.iter().filter(|x| x.kind == "page").count(), 1);
        assert!(list.iter().all(|x| !x.rel.contains("_archivos")));
        let v = list.iter().find(|x| x.kind == "video").unwrap();
        assert_eq!(v.subs.as_deref(), Some("talk.srt"));
        // a piece of the video
        let p = resolve(&f, "talk.mp4").unwrap();
        let r = respond(&p, Some("bytes=10-19"));
        assert_eq!(r.status(), 206);
        assert_eq!(r.body().len(), 10);
        assert_eq!(r.headers()["Content-Range"], "bytes 10-19/1000");
        // a saved page runs none of its programs; the rest is as always
        let page = respond(&resolve(&f, "Lectures/X.htm").unwrap(), None);
        assert_eq!(page.headers()["Content-Security-Policy"], "sandbox allow-popups");
        assert!(!r.headers().contains_key("Content-Security-Policy"));
        // never outside the folder
        assert!(resolve(&f, "../../Windows/win.ini").is_none());
        // subtitles as WebVTT
        let s = respond(&resolve(&f, "talk.srt").unwrap(), None);
        assert!(String::from_utf8_lossy(s.body()).starts_with("WEBVTT"));
        // search only here, diacritics or not
        let db = dir.join("biodata.db");
        let st = update_index(&db, &f, &Default::default()).unwrap();
        assert_eq!((st.files, st.changed), (2, 2));
        assert_eq!(update_index(&db, &f, &Default::default()).unwrap().changed, 0);
        assert_eq!(search(&db, &f, "sadhu", 10).unwrap().len(), 1);
        let h = search(&db, &f, "krsna", 10).unwrap();
        assert_eq!((h.len(), h[0].at), (1, 1));
        assert_eq!(percent_decode("Srila%20Gour%20%C5%9Ar%C4%AB"), "Srila Gour Śrī");
        let _ = std::fs::remove_dir_all(dir);
    }
}
