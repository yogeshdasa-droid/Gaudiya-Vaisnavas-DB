//! «Galería» (31-12-2026): every picture of the records and of the holy places in one list, with its size, so that the page can
//! put them in rows before any of them is read. Only the beginning of each picture is read (they are 400 MB in all), by the
//! incremental reading of SQLite: `substr(data, …)` would bring each one whole.

use rusqlite::{blob::Blob, Connection, DatabaseName};
use serde::Serialize;
use std::hash::{DefaultHasher, Hash, Hasher};
use std::io::{Read, Seek, SeekFrom};

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Picture {
    /// the address it is served at: photo | image | placephoto | placeimage
    pub role: &'static str,
    pub id: i64,
    /// its record or its place
    pub owner: i64,
    /// its caption, or the name of its file (the main ones have none)
    pub name: String,
    /// as it is seen (turned, if the camera says so); 0: not known
    pub w: u32,
    pub h: u32,
    /// the same for the same picture, wherever it is
    pub key: String,
}

/// How much of a picture tells it from any other, with its length (tried on the 1.898 of the library: the same groups as
/// comparing them whole).
const HEAD: usize = 32 * 1024;

/// The main picture of each record and place, and those of their galleries, in the order they were added.
pub fn list(conn: &Connection) -> rusqlite::Result<Vec<Picture>> {
    let mut all = Vec::new();
    for (role, table, sql) in [
        ("photo", "person_photos", "SELECT person_id, person_id, '' FROM person_photos ORDER BY person_id"),
        ("image", "person_images", "SELECT id, person_id, name FROM person_images ORDER BY id"),
        ("placephoto", "place_photos", "SELECT place_id, place_id, '' FROM place_photos ORDER BY place_id"),
        ("placeimage", "place_images", "SELECT id, place_id, name FROM place_images ORDER BY id"),
    ] {
        let rows: Vec<(i64, i64, String)> =
            conn.prepare(sql)?.query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?.collect::<Result<_, _>>()?;
        let mut blob: Option<Blob> = None;
        for (id, owner, name) in rows {
            // (one opened and moved from row to row: much faster than one for each)
            match blob.as_mut() {
                Some(b) => b.reopen(id)?,
                None => blob = Some(conn.blob_open(DatabaseName::Main, table, "data", id, true)?),
            }
            let b = blob.as_mut().expect("just opened");
            let mut head = Vec::with_capacity(HEAD);
            let _ = b.by_ref().take(HEAD as u64).read_to_end(&mut head);
            let mut h = DefaultHasher::new();
            (b.len(), &head).hash(&mut h);
            let (w, hh) = size(&head, b).unwrap_or_default();
            all.push(Picture { role, id, owner, name, w, h: hh, key: format!("{:016x}", h.finish()) });
        }
    }
    Ok(all)
}

fn be16(b: &[u8], i: usize) -> Option<u32> {
    Some(u32::from(u16::from_be_bytes(b.get(i..i + 2)?.try_into().ok()?)))
}
fn le16(b: &[u8], i: usize) -> Option<u32> {
    Some(u32::from(u16::from_le_bytes(b.get(i..i + 2)?.try_into().ok()?)))
}
fn be32(b: &[u8], i: usize) -> Option<u32> {
    Some(u32::from_be_bytes(b.get(i..i + 4)?.try_into().ok()?))
}
fn le32(b: &[u8], i: usize) -> Option<u32> {
    Some(u32::from_le_bytes(b.get(i..i + 4)?.try_into().ok()?))
}

/// The width and height of a picture, by what is in it and not by what its type says. `head`: its beginning; `whole`: all of
/// it, for a JPEG that has a lot before its measures.
fn size(head: &[u8], whole: &mut (impl Read + Seek)) -> Option<(u32, u32)> {
    let found = match head {
        [0xFF, 0xD8, ..] => jpeg(whole),
        [0x89, b'P', b'N', b'G', ..] => Some((be32(head, 16)?, be32(head, 20)?)),
        [b'G', b'I', b'F', ..] => Some((le16(head, 6)?, le16(head, 8)?)),
        // (a height below zero: kept from the top down)
        [b'B', b'M', ..] => Some(((le32(head, 18)? as i32).unsigned_abs(), (le32(head, 22)? as i32).unsigned_abs())),
        [b'R', b'I', b'F', b'F', ..] if head.get(8..12) == Some(b"WEBP") => match head.get(12..16)? {
            b"VP8X" => Some(((le32(head, 24)? & 0xFF_FFFF) + 1, (le32(head, 27)? & 0xFF_FFFF) + 1)),
            b"VP8L" => le32(head, 21).map(|n| ((n & 0x3FFF) + 1, (n >> 14 & 0x3FFF) + 1)),
            _ => Some((le16(head, 26)? & 0x3FFF, le16(head, 28)? & 0x3FFF)),
        },
        // AVIF: the biggest of the sizes it says (the others are its small picture)
        _ if head.get(4..8) == Some(b"ftyp") => {
            head.windows(4).enumerate().filter(|(_, w)| w == b"ispe").filter_map(|(i, _)| Some((be32(head, i + 8)?, be32(head, i + 12)?))).max_by_key(|(w, h)| u64::from(*w) * u64::from(*h))
        }
        _ => None,
    };
    found.filter(|(w, h)| (1..100_000).contains(w) && (1..100_000).contains(h))
}

/// A JPEG, piece by piece to the one with its measures; those of the camera say too if it has to be turned.
fn jpeg(r: &mut (impl Read + Seek)) -> Option<(u32, u32)> {
    let mut at = 2u64;
    let mut turned = false;
    loop {
        r.seek(SeekFrom::Start(at)).ok()?;
        let mut mark = [0u8; 4];
        r.read_exact(&mut mark).ok()?;
        if mark[0] != 0xFF {
            return None;
        }
        // (a filling byte before the mark)
        if mark[1] == 0xFF {
            at += 1;
            continue;
        }
        let len = u64::from(be16(&mark, 2)?);
        match mark[1] {
            0xC0..=0xCF if ![0xC4, 0xC8, 0xCC].contains(&mark[1]) => {
                let mut b = [0u8; 5];
                r.read_exact(&mut b).ok()?;
                let (h, w) = (be16(&b, 1)?, be16(&b, 3)?);
                return Some(if turned { (h, w) } else { (w, h) });
            }
            0xE1 => {
                let mut b = Vec::new();
                r.by_ref().take(len.saturating_sub(2)).read_to_end(&mut b).ok()?;
                turned |= is_turned(&b).unwrap_or(false);
            }
            0xD9 | 0xDA => return None,
            _ => {}
        }
        at += 2 + len;
    }
}

/// Whether the camera says that the picture is lying on its side (orientations 5 to 8).
fn is_turned(exif: &[u8]) -> Option<bool> {
    let tiff = exif.strip_prefix(b"Exif\0\0")?;
    let little = tiff.starts_with(b"II");
    let n16 = |i| if little { le16(tiff, i) } else { be16(tiff, i) };
    let first = if little { le32(tiff, 4) } else { be32(tiff, 4) }? as usize;
    (0..n16(first)? as usize).map(|i| first + 2 + i * 12).find(|&i| n16(i) == Some(0x0112)).and_then(|i| n16(i + 8)).map(|o| (5..=8).contains(&o))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;

    fn of(b: &[u8]) -> Option<(u32, u32)> {
        size(&b[..b.len().min(HEAD)], &mut Cursor::new(b))
    }
    fn made(format: image::ImageFormat, w: u32, h: u32) -> Vec<u8> {
        let mut out = Cursor::new(Vec::new());
        image::DynamicImage::new_rgb8(w, h).write_to(&mut out, format).unwrap();
        out.into_inner()
    }
    /// a piece put after the first two bytes of a JPEG
    fn with(jpeg: &[u8], piece: &[u8]) -> Vec<u8> {
        let mut out = jpeg[..2].to_vec();
        out.extend([0xFF, 0xE1]);
        out.extend((piece.len() as u16 + 2).to_be_bytes());
        out.extend(piece);
        out.extend(&jpeg[2..]);
        out
    }

    #[test]
    fn the_size_of_each_kind() {
        let jpg = made(image::ImageFormat::Jpeg, 120, 80);
        assert_eq!(of(&jpg), Some((120, 80)));
        assert_eq!(of(&made(image::ImageFormat::Png, 33, 44)), Some((33, 44)));
        assert_eq!(of(b"GIF89a\x10\x00\x20\x00"), Some((16, 32)));
        let mut bmp = b"BM".to_vec();
        bmp.extend([0; 16]);
        bmp.extend(300i32.to_le_bytes());
        bmp.extend((-200i32).to_le_bytes());
        assert_eq!(of(&bmp), Some((300, 200)));
        let webp = |kind: &[u8], rest: &[u8]| [b"RIFF\0\0\0\0WEBP", kind, b"\0\0\0\0", rest].concat();
        // (1000 × 700, each in its own way)
        assert_eq!(of(&webp(b"VP8X", &[0, 0, 0, 0, 0xE7, 3, 0, 0xBB, 2, 0, 0])), Some((1000, 700)));
        assert_eq!(of(&webp(b"VP8L", &[&[0x2F][..], &(999u32 | 699 << 14).to_le_bytes()].concat())), Some((1000, 700)));
        assert_eq!(of(&webp(b"VP8 ", &[0, 0, 0, 0x9D, 1, 0x2A, 0xE8, 3, 0xBC, 2])), Some((1000, 700)));
        let ispe = |w: u32, h: u32| [&b"ispe\0\0\0\0"[..], &w.to_be_bytes(), &h.to_be_bytes()].concat();
        assert_eq!(of(&[&b"\0\0\0\x20ftypavif"[..], &ispe(160, 120), &ispe(1600, 1200)].concat()), Some((1600, 1200)));
        assert_eq!(of(b"not a picture at all"), None);
        assert_eq!(of(&jpg[..10]), None);
        assert_eq!(of(b""), None);
    }

    #[test]
    fn a_jpeg_with_a_lot_before_its_measures_and_one_on_its_side() {
        let jpg = made(image::ImageFormat::Jpeg, 120, 80);
        assert_eq!(of(&with(&jpg, &vec![7; 60_000])), Some((120, 80)));
        let exif = |o: u8| [&b"Exif\0\0II*\0\x08\0\0\0\x01\0\x12\x01\x03\0\x01\0\0\0"[..], &[o, 0, 0, 0]].concat();
        assert_eq!(of(&with(&jpg, &exif(6))), Some((80, 120)));
        assert_eq!(of(&with(&jpg, &exif(1))), Some((120, 80)));
    }

    #[test]
    fn all_of_them_and_the_repeated_with_the_same_key() {
        let conn = Connection::open_in_memory().unwrap();
        crate::db::init(&conn).unwrap();
        let (a, b) = (made(image::ImageFormat::Jpeg, 60, 90), made(image::ImageFormat::Png, 50, 40));
        conn.execute("INSERT INTO person_photos(person_id, mime, data) VALUES(7, 'image/jpeg', ?1)", [&a]).unwrap();
        conn.execute("INSERT INTO person_images(id, person_id, name, mime, data) VALUES(3, 7, 'Nandagrāma', 'image/png', ?1)", [&b]).unwrap();
        conn.execute("INSERT INTO person_images(id, person_id, name, mime, data) VALUES(4, 8, 'x', 'image/png', x'0102')", []).unwrap();
        conn.execute("INSERT INTO place_photos(place_id, mime, data) VALUES(2, 'image/jpeg', ?1)", [&a]).unwrap();
        conn.execute("INSERT INTO place_images(id, place_id, name, mime, data) VALUES(5, 2, 'y', 'image/png', x'')", []).unwrap();
        let l = list(&conn).unwrap();
        assert_eq!(l.iter().map(|p| (p.role, p.id, p.owner, p.w, p.h)).collect::<Vec<_>>(), [("photo", 7, 7, 60, 90), ("image", 3, 7, 50, 40), ("image", 4, 8, 0, 0), ("placephoto", 2, 2, 60, 90), ("placeimage", 5, 2, 0, 0)]);
        assert_eq!(l[0].key, l[3].key);
        assert!(l[0].key != l[1].key && l[1].key != l[2].key && l[2].key != l[4].key);
        assert_eq!(l[1].name, "Nandagrāma");
    }

    /// BIO_DB=<copy> cargo test pictures_real -- --ignored --nocapture
    #[test]
    #[ignore]
    fn pictures_real() {
        let conn = Connection::open(std::env::var("BIO_DB").unwrap()).unwrap();
        for _ in 0..2 {
            let from = std::time::Instant::now();
            let l = list(&conn).unwrap();
            let keys: std::collections::HashSet<_> = l.iter().map(|p| &p.key).collect();
            println!("{} pictures, {} different, {} ms; without a size: {:?}", l.len(), keys.len(), from.elapsed().as_millis(), l.iter().filter(|p| p.w == 0).map(|p| (p.role, p.id)).collect::<Vec<_>>());
        }
    }
}
