import { describe, expect, it } from "vitest";
import { homeOf, isSongBook, librariesOf, songBooks, songsMark, wordsOf } from "./songBooks";

const doc = (id: number, dir: string, title: string) => ({ id, dir, title, personId: null });
describe("the song books of the library", () => {
  it("are those of their folder, and those that their title says so", () => {
    const docs = [
      doc(1, "Libros/Vaiṣṇava Song Book", "Scorched on the Sandy Beach"),
      doc(2, "Libros/Śrīla Bhaktivinoda Ṭhākura", "Kalyana Kalpataru"),
      doc(3, "Libros/Śrī Caitanya Sārasvata Maṭha", "Kirtan Guide - 4th ed"),
      doc(4, "Libros/Nārāyaṇa Mahārāja", "Sri Gaudiya Giti-Guccha - 6th ed"),
      doc(5, "Libros/Nārāyaṇa Mahārāja", "Gopi-Gita: The Gopis' Song of Separation"),
      doc(6, "Lectures Gurudeva/1994", "1994-11-01 · About Songs And So On"),
      doc(7, "Libros/Śrīla Bhaktivinoda Ṭhākura", "Śaraṇāgati"),
      doc(8, "Libros/Varios autores", "Sri Gauranga Stavamrta"),
    ];
    const books = songBooks(docs);
    expect(books.folder.map((d) => d.id)).toEqual([1]);
    expect(books.others.map((d) => d.id)).toEqual([2, 3, 7, 4]);
    // …and those that are song by song in «Versos»
    expect(songBooks(docs, [1, 8]).others.map((d) => d.id)).toEqual([2, 3, 7, 4, 8]);
  });
  it("are those that the user says, before what their title seems to say", () => {
    const own = "Libros/Bhakti Pramoda Purī Gosvāmī Mahārāja";
    const prose = doc(1, own, "Narahari-Krsna-Bhajanamrtam"), folder = doc(2, "Libros/Vaiṣṇava Song Book", "Messenger Poems"), hymns = doc(3, own, "Stavāvalī");
    expect([prose, folder, hymns].map((d) => isSongBook(d))).toEqual([true, true, false]);
    const said = [{ ...prose, songs: false }, { ...folder, songs: false }, { ...hymns, songs: true }];
    expect(songBooks(said, [1])).toEqual({ folder: [], others: [said[2]] });
    // (a text that is no book is never one)
    expect(isSongBook({ ...doc(4, "Fichas", "Songs"), songs: true })).toBe(false);
    // only what is not so by itself has to be said: out of the folder, a book of poems is no song book
    expect(songsMark(prose, false, [])).toBe(false);
    expect(songsMark(prose, true, [])).toBe(null);
    expect(songsMark({ ...folder, dir: own }, false, [])).toBe(null);
    expect(songsMark({ ...folder, dir: own }, true, [])).toBe(true);
    expect(songsMark(hymns, false, [3])).toBe(false);
  });
  it("and every book have a library", () => {
    const docs = [doc(1, "Libros/Śrīla Rūpa Gosvāmī", "A"), doc(2, "Libros/Bhānu Svāmī", "B"), doc(3, "Libros/Śrīla Rūpa Gosvāmī", "C"), doc(4, "Fichas", "D")];
    expect(librariesOf(docs).map((l) => [l.name, l.books])).toEqual([["Bhānu Svāmī", 1], ["Śrīla Rūpa Gosvāmī", 2]]);
    expect(homeOf({ id: 7, name: "Śrīla Rūpa Gosvāmī" })).toBe("Libros/Śrīla Rūpa Gosvāmī");
    // (his books are under a shorter name than his record's)
    expect(homeOf({ id: 1809, name: "Śrīla Bhaktivedānta Nārāyaṇa Gosvāmī Mahārāja" })).toBe("Libros/Nārāyaṇa Mahārāja");
  });
  it("are looked in for the name of a recording, without what is of the file", () => {
    expect(["Hari hari kabe mora iii", "Cd 09 3  cintamani (sri brahma samhita)", "Yauvane jakhona 2", "Gurudev krpa bindhu pp", "Vamsidhari"].map(wordsOf)).toEqual(["Hari hari kabe mora", "cintamani", "Yauvane jakhona", "Gurudev krpa bindhu", "Vamsidhari"]);
  });
});
