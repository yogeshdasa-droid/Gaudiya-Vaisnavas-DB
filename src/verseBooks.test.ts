import { describe, expect, it } from "vitest";
import { verseWorks } from "./verseBooks";

const book = (id: number, dir: string, title: string) => ({ id, dir: `Versos/${dir}`, title });

describe("the books of verses by work", () => {
  const SB = "Śrīmad-Bhāgavatam";
  it("puts the cantos in their order and the pieces of one in place of it", () => {
    const [sb] = verseWorks([
      book(1, SB, "Śrīmad-Bhāgavatam · Eleventh Canto (verses)"),
      book(2, SB, "Śrīmad-Bhāgavatam · Eleventh Canto (verses) (2/2)"),
      book(3, SB, "Śrīmad-Bhāgavatam · Eleventh Canto (verses) (1/2)"),
      book(4, SB, "Śrīmad-Bhāgavatam · Eighth Canto (verses)"),
      book(5, SB, "Śrīmad-Bhāgavatam · First Canto (verses)"),
    ]);
    expect(sb.parts).toEqual([
      { id: 5, label: "1" },
      { id: 4, label: "8" },
      { id: 3, label: "11 · 1" },
      { id: 2, label: "11 · 2" },
    ]);
  });
  it("names the līlās and the divisions, and a work in one book by its name", () => {
    const works = verseWorks([
      book(1, "Śrī Īśopaniṣad", "Śrī Īśopaniṣad (verses)"),
      book(2, "Śrī Caitanya-caritāmṛta", "Śrī Caitanya-caritāmṛta · Antya-līlā (verses)"),
      book(3, "Śrī Caitanya-caritāmṛta", "Śrī Caitanya-caritāmṛta · Ādi-līlā (verses)"),
      book(4, "Bhakti-rasāmṛta-sindhu", "BRS 2 (Dakṣiṇa-vibhāga)"),
      book(5, "Bhakti-rasāmṛta-sindhu", "BRS 1 (Pūrva-vibhāga)"),
    ]);
    expect(works.map((w) => w.parts.map((p) => p.label))).toEqual([["Pūrva-vibhāga", "Dakṣiṇa-vibhāga"], ["Ādi", "Antya"], ["Śrī Īśopaniṣad"]]);
  });
});
