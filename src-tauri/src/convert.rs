//! «Ajustes › Convertor PDF» (Whisper, 25-12-2026: «if i have a new pdf, i can drag it to it and will do his thing and add the
//! epub just created to the app as well»): one PDF → its clean text, with its signs, and its EPUB. The work is done by the
//! workshop of books, a program of Node apart (scripts/datos/taller/uno.mjs): it looks at what the PDF is made of (good letters,
//! letters of its own, or photos of the pages), and says how it goes. It is on this PC if `taller.json` is in its folder; without
//! it, the window has the simple converter (`convert_pdf`).

use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::io::{BufRead, BufReader, Read};
use std::path::{Path, PathBuf};
use std::process::{ChildStdin, Command, Stdio};
use std::sync::Mutex;

type Res<T> = Result<T, String>;

/// While it is open the program goes on; it stops when it is closed, also if the app dies.
static ROPE: Mutex<Option<ChildStdin>> = Mutex::new(None);

#[derive(Deserialize)]
struct Tools {
    node: PathBuf,
    uno: PathBuf,
}

fn tools(home: &Path) -> Option<Tools> {
    let t: Tools = serde_json::from_str(&std::fs::read_to_string(home.join("taller.json")).ok()?).ok()?;
    (t.node.is_file() && t.uno.is_file()).then_some(t)
}

pub fn ready(home: &Path) -> bool {
    tools(home).is_some()
}

/// The folder of a PDF inside the workshop: the same one the next time, so a long reading goes on where it was.
fn folder(home: &Path, pdf: &str, size: u64) -> PathBuf {
    let hash = format!("{pdf}|{size}").bytes().fold(0xcbf29ce484222325u64, |h, b| (h ^ u64::from(b)).wrapping_mul(0x100000001b3));
    home.join("convertidos").join(format!("{hash:016x}"))
}

fn quiet(cmd: &mut Command) -> &mut Command {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    cmd
}

/// What was read, as the window shows it before it is added.
#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Converted {
    /// its folder in the workshop
    pub key: String,
    /// «listo»: its letters were good; «letras»: it had letters of its own; «foto»: read from the photos of its pages
    pub kind: String,
    pub pages: u64,
    pub title: String,
    pub author: String,
    /// the part of its words that are known, 0–1
    pub quality: f64,
    pub verses: u64,
    pub parts: usize,
    pub preview: String,
}

fn sections(book: &Value) -> Vec<(Option<String>, String)> {
    let text = |v: &Value, k: &str| v[k].as_str().map(str::to_string);
    book["sections"].as_array().map(|l| l.iter().filter_map(|s| Some((text(s, "heading"), text(s, "text")?))).collect()).unwrap_or_default()
}

fn summary(key: &str, book: &Value) -> Converted {
    let text = |k: &str| book[k].as_str().unwrap_or_default().to_string();
    let parts = sections(book);
    // from where the book begins to say something: the first page is its cover
    let from = parts.iter().position(|(_, t)| t.chars().count() > 600).unwrap_or(0);
    let preview: String = parts.iter().skip(from).flat_map(|(_, t)| t.chars().chain("\n\n".chars())).take(2500).collect();
    Converted {
        key: key.into(),
        kind: text("kind"),
        pages: book["pages"].as_u64().unwrap_or(0),
        title: text("title"),
        author: text("author"),
        quality: book["quality"].as_f64().unwrap_or(0.0),
        verses: book["verses"].as_u64().unwrap_or(0),
        parts: parts.len(),
        preview,
    }
}

/// Reads a PDF. `on`: how it goes, `{"step": "look" | "read", …}`.
pub fn read(home: &Path, pdf: &str, on: impl Fn(&Value)) -> Res<Converted> {
    let t = tools(home).ok_or("El taller de libros no está en este PC")?;
    let size = std::fs::metadata(pdf).map_err(|e| format!("{pdf}: {e}"))?.len();
    let dir = folder(home, pdf, size);
    let mut cmd = Command::new(&t.node);
    cmd.arg("--max-old-space-size=6000").arg(&t.uno).arg(pdf).arg(&dir).arg("--app");
    let mut child = {
        let mut rope = ROPE.lock().unwrap_or_else(|p| p.into_inner());
        if rope.is_some() {
            return Err("Ya se está convirtiendo un PDF".into());
        }
        let mut child = quiet(&mut cmd).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped()).spawn().map_err(|e| format!("node: {e}"))?;
        *rope = child.stdin.take();
        child
    };
    // what it complains of is read apart, or it would wait for somebody to read it
    let mut said = child.stderr.take();
    let complaint = std::thread::spawn(move || {
        let mut s = String::new();
        if let Some(e) = said.as_mut() {
            let _ = e.read_to_string(&mut s);
        }
        s
    });
    let mut file = None;
    if let Some(out) = child.stdout.take() {
        for line in BufReader::new(out).lines().map_while(Result::ok) {
            let Ok(v) = serde_json::from_str::<Value>(&line) else { continue };
            if v["step"] == "done" {
                file = v["file"].as_str().map(PathBuf::from);
            } else {
                on(&v);
            }
        }
    }
    let _ = child.wait();
    let stopped = ROPE.lock().unwrap_or_else(|p| p.into_inner()).take().is_none();
    let complaint = complaint.join().unwrap_or_default();
    match file {
        Some(f) => {
            let book = load(&f)?;
            let key = dir.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
            Ok(summary(&key, &book))
        }
        None if stopped => Err(String::new()),
        None => Err(why(&complaint)),
    }
}

/// The line of a failure of Node that says what happened («Error: Este PDF pide una contraseña»).
fn why(complaint: &str) -> String {
    let line = complaint.lines().find_map(|l| l.trim().split_once("Error: ").map(|(_, m)| m.trim().to_string()));
    line.filter(|l| !l.is_empty()).unwrap_or_else(|| "No se ha podido leer este PDF".into())
}

pub fn stop() {
    ROPE.lock().unwrap_or_else(|p| p.into_inner()).take();
}

fn load(file: &Path) -> Res<Value> {
    serde_json::from_str(&std::fs::read_to_string(file).map_err(|e| e.to_string())?).map_err(|e| e.to_string())
}

/// What is needed to put in the library a book that was read.
pub struct Ready {
    /// the PDF: the book of the app is known by it, and its «eye» shows it
    pub source: String,
    pub sections: Vec<crate::text::Section>,
    pub cover: Option<String>,
}

/// The folder of a book that was read (`key` comes from the window: only a name).
fn kept(home: &Path, key: &str) -> Res<PathBuf> {
    let dir = home.join("convertidos").join(key);
    let plain = !key.is_empty() && key.chars().all(|c| c.is_ascii_hexdigit());
    (plain && dir.join("libro.json").is_file()).then_some(dir).ok_or_else(|| "Ese libro ya no está en el taller: conviértelo otra vez".into())
}

pub fn book(home: &Path, key: &str) -> Res<Ready> {
    let dir = kept(home, key)?;
    let v = load(&dir.join("libro.json"))?;
    let cover = dir.join("portada.jpg");
    Ok(Ready {
        source: v["pdf"].as_str().ok_or("Falta el PDF")?.to_string(),
        sections: sections(&v).into_iter().map(|(heading, text)| crate::text::Section { heading, text }).collect(),
        cover: cover.is_file().then(|| cover.to_string_lossy().into_owned()),
    })
}

/// Makes the EPUB of a book that was read, in the folder of the EPUBs, and says where it is.
pub fn epub(home: &Path, key: &str, title: &str, author: &str, epubs: &Path) -> Res<String> {
    let t = tools(home).ok_or("El taller de libros no está en este PC")?;
    let mut cmd = Command::new(&t.node);
    cmd.arg(&t.uno).arg("--epub").arg(kept(home, key)?).arg(title).arg(author).env("TALLER_EPUB", epubs);
    let out = quiet(&mut cmd).stdin(Stdio::null()).output().map_err(|e| format!("node: {e}"))?;
    let said = String::from_utf8_lossy(&out.stdout);
    let path = said.lines().find_map(|l| serde_json::from_str::<Value>(l).ok()?["epub"].as_str().map(str::to_string));
    path.ok_or_else(|| why(&String::from_utf8_lossy(&out.stderr)))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn what_is_shown_of_a_book() {
        let long = "Kṛṣṇa ".repeat(200);
        let book = serde_json::json!({ "pdf": "C:\\a.pdf", "kind": "letras", "pages": 40, "title": "Home Comfort", "author": "B. R. Sridhar", "quality": 0.98, "verses": 8,
            "sections": [{ "heading": "Portada", "text": "Home" }, { "heading": null, "text": long }, { "text": 3 }] });
        let r = summary("0f", &book);
        assert_eq!((r.kind.as_str(), r.pages, r.parts, r.verses), ("letras", 40, 2, 8));
        assert!(r.preview.starts_with("Kṛṣṇa"), "the cover is passed over: {}", r.preview);
    }

    #[test]
    fn what_went_wrong() {
        assert_eq!(why("file:///x.mjs:3\n  throw\n\nError: Este PDF pide una contraseña\n    at x"), "Este PDF pide una contraseña");
        assert_eq!(why("nada"), "No se ha podido leer este PDF");
    }

    #[test]
    fn only_its_own_folders() {
        let home = std::env::temp_dir().join(format!("taller-{}", std::process::id()));
        let dir = folder(&home, "C:\\libro.pdf", 10);
        assert_eq!(dir, folder(&home, "C:\\libro.pdf", 10));
        assert_ne!(dir, folder(&home, "C:\\libro.pdf", 11), "another PDF with the same name");
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("libro.json"), r#"{"pdf":"C:\\libro.pdf","sections":[{"heading":"Uno","text":"a"}]}"#).unwrap();
        let key = dir.file_name().unwrap().to_string_lossy().into_owned();
        let b = book(&home, &key).unwrap();
        assert_eq!((b.source.as_str(), b.sections.len(), b.cover), ("C:\\libro.pdf", 1, None));
        for no in ["", "..", "../..", "ffff"] {
            assert!(book(&home, no).is_err(), "{no}");
        }
        assert!(!ready(&home));
        std::fs::remove_dir_all(&home).unwrap();
    }
}
