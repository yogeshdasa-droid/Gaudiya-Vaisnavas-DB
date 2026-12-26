import { describe, expect, it } from "vitest";
import { songBooks, wordsOf } from "./songBooks";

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
  it("are looked in for the name of a recording, without what is of the file", () => {
    expect(["Hari hari kabe mora iii", "Cd 09 3  cintamani (sri brahma samhita)", "Yauvane jakhona 2", "Gurudev krpa bindhu pp", "Vamsidhari"].map(wordsOf)).toEqual(["Hari hari kabe mora", "cintamani", "Yauvane jakhona", "Gurudev krpa bindhu", "Vamsidhari"]);
  });
});
