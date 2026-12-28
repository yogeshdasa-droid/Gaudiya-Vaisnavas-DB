import { describe, expect, it } from "vitest";
import { booksIn, booksInApp, bracketPlace, count, dateIn, hayOf, inOrder, Item, langOfText, matching, nameMatcher, NO_PICKS, placeInHead, toggled, typeOf, unescaped, whoAmong } from "./catalog";
import { placeIn } from "./components/audios/names";

describe("what a name says", () => {
  it("the day, the month or the year, and the years it is of", () => {
    expect(dateIn("Srimad Bhagavatam 1.8.26, Los Angeles, April 18, 1973")).toEqual({ date: "1973-04-18", years: ["1973"] });
    expect(dateIn("Prabhupada Darshan Part 6, Oct 1972 - Mar 1973")).toEqual({ date: "1972-10", years: ["1972", "1973"] });
    expect(dateIn("Australia, 1971–1975").years).toEqual(["1971", "1972", "1973", "1974", "1975"]);
    expect(dateIn("Airport Arrival Conversation, New York City, 1974")).toEqual({ date: "1974", years: ["1974"] });
    expect(dateIn("Interview of July 13, 1975, with Spanish subtitles").date).toBe("1975-07-13");
    expect(dateIn("1973-04 Class")).toEqual({ date: "1973-04", years: ["1973"] });
    // no date: a verse, the numbers of a file, and the minutes of a video
    expect(dateIn("Śrīla Prabhupāda in India (DVD 2) 1919 to 2000")).toEqual({ date: "", years: [] });
    expect(dateIn("Srimad Bhagavatam 1.8.28").date).toBe("");
    expect(dateIn("Lord Nityananda's Appearance Day 03021996").years).toEqual([]);
  });

  it("the book, and its verse", () => {
    expect(booksIn("Srimad Bhagavatam 1.8.28, Los Angeles")).toEqual({ books: ["SB"], verse: "SB 1.8.28" });
    expect(booksIn("Śrīmad-Bhāgavatam 5.5.2")).toEqual({ books: ["SB"], verse: "SB 5.5.2" });
    expect(booksIn("19931011MATHURA  SB 10_33_3")).toEqual({ books: ["SB"], verse: "SB 10.33.3" });
    expect(booksIn("SP Sannyasa SB10.32").verse).toBe("SB 10.32");
    expect(booksIn("Bhagavad-gītā 2.13")).toEqual({ books: ["BG"], verse: "BG 2.13" });
    expect(booksIn("Caitanya-caritāmṛta, Madhya-līlā 20.100")).toEqual({ books: ["CC"], verse: "CC Madhya 20.100" });
    // (a date is no verse, and other songs are no Bhagavad-gītā)
    expect(booksIn("CC 06-08-94 Raganuga Bhakti")).toEqual({ books: ["CC"], verse: "" });
    expect(booksIn("SB 29.03.94").verse).toBe("");
    expect(booksIn("Gita Nagari 1996").books).toEqual([]);
    expect(booksIn("Veṇu-gīta - 2nd ed").books).toEqual(["VG"]);
    expect(booksIn("Subject").books).toEqual([]);
  });

  it("where it was given", () => {
    expect(bracketPlace("Śrīmad-Bhāgavatam 1.8.26 (Los Angeles)")).toEqual({ title: "Śrīmad-Bhāgavatam 1.8.26", place: "Los Angeles" });
    expect(bracketPlace("Room Conversation (part 2)").place).toBe("");
    // the two letters that its archive puts before the place; and a name that was cut
    expect(bracketPlace("Śrī Caitanya-caritāmṛta Dictation (Dt Seattle)").place).toBe("Seattle");
    expect(bracketPlace("Lecture in Hindi (L1 Gorakphur)").place).toBe("Gorakhpur");
    expect(bracketPlace("Class (St Louis)").place).toBe("St Louis");
    expect(bracketPlace("Śrīla Bhaktisiddhānta Sarasvatī Gosvāmī Prabhupāda's Appearance Day Lecture (Ba Los Ang")).toEqual({ title: "Śrīla Bhaktisiddhānta Sarasvatī Gosvāmī Prabhupāda's Appearance Day Lecture", place: "" });
    expect(placeIn("Māyāpur")).toBe("Māyāpura");
    expect(placeIn("New Vrindaban")).toBe("New Vrindaban");
    expect(placeIn("Vṛndāvana")).toBe("Vṛndāvana");
    expect(placeInHead("*Birmingham, England: June 27, 2001*\n**Kṛṣṇa’s REPLY**", placeIn)).toBe("Birmingham");
    expect(placeInHead("*LosAngeles, California: Excerpts from May 11 and May 12, 2003*", placeIn)).toBe("Los Angeles");
    expect(placeInHead("**ŚIKṢĀṢṬAKAM**\n15-11-96, Varṣāṇā - Ceto darpaṇa", placeIn)).toBe("Varṣāṇā");
    // a place that is only spoken of
    expect(placeInHead("**THE GLORIES OF GOVARDHANA**\nToday we speak of Govardhana and of Mathurā.", placeIn)).toBe("");
  });

  it("the language, and what it is", () => {
    expect(langOfText("Beyond Liberation - Español", "the of and to in is that it was for on are as with")).toBe("es");
    expect(langOfText("El sendero escondido de la devoción", "")).toBe("es");
    expect(langOfText("Vraja-bhāṣā Grantha-traya — Hindi", "")).toBe("hi");
    expect(langOfText("The Harmonist", "when the soul is in the hands of the guru it is not for him to say what he will do")).toBe("en");
    expect(langOfText("The Harmonist", "")).toBe("");
    expect(typeOf("Morning Walk [World War III]", "Morning Walks")).toBe("walk");
    expect(typeOf("20010630darshan_France", "Year 2001")).toBe("darshan");
    expect(typeOf("Prabhupada Darshan Part 6")).toBe("");
    expect(typeOf("Singing Jaya Radha-Madhava", "kIRTANS")).toBe("song");
    expect(typeOf("Building Ratha-yatra Carts")).toBe("");
  });
});

it("someone called another way is the same record, if it can only be him", () => {
  const who = whoAmong(["Śrīla Gour Govinda Svāmī Mahārāja", "Bhakti Vallabha Tīrtha Gosvāmī Mahārāja", "Dāmodara Dāsa", "Vālmīki", "Kṛṣṇa", "Rāma dāsa (Kheturi)", "Rāma dāsa (of Kheturi)"]);
  expect(who("Śrīla Gour Govinda Svāmī")).toBe("Śrīla Gour Govinda Svāmī Mahārāja");
  expect(who("Śrīla Bhakti Ballabha Tīrtha Mahārāja")).toBe("Bhakti Vallabha Tīrtha Gosvāmī Mahārāja");
  expect(who("Valmiki")).toBe("Vālmīki");
  // one word, or two records it could be: as he is called
  for (const s of ["Dāmodara", "Kṛṣṇa Dāsa", "Śrī Vālmīki Prabhu", "George Harrison", "Rāma dāsa"]) expect(who(s)).toBe(s);
});

it("the names of files that came from a web page", () => {
  expect(unescaped("Kṛṣṇa&#x27;s Appearance &amp; &quot;Manifesto&quot; &#39;68")).toBe("Kṛṣṇa's Appearance & \"Manifesto\" '68");
});

const thing = (key: string, x: Partial<Item>): Item => ({ key, kind: "audio", title: key, date: "", years: [], place: "", who: "", lang: "", type: "lecture", books: [], verse: "", text: false, hay: hayOf(x.title ?? key), all: hayOf(x.title ?? key, x.who, x.place), open: { doc: 1 }, ...x });
const things = [
  thing("a", { title: "On Guru-tattva", date: "2001-02-17", years: ["2001"], place: "Badger", who: "Gurudeva" }),
  thing("b", { title: "Kṛṣṇa's Reply", date: "2001", years: ["2001"], place: "Birmingham", who: "Gurudeva" }),
  thing("c", { title: "SB 1.8.28 Class", date: "1973-04-18", years: ["1973"], place: "Los Angeles", who: "Prabhupāda", kind: "video", text: true }),
  thing("d", { title: "SB 1.8.2 Class", date: "1974-10-02", years: ["1974"], place: "Māyāpura", who: "Prabhupāda", kind: "document", text: true }),
  thing("e", { title: "Undated", who: "Prabhupāda", kind: "document", text: true }),
];
const keys = (l: { item: Item }[]) => l.map((x) => x.item.key).join("");

describe("what is typed", () => {
  it("is looked for in the names, however it is written", () => {
    const has = (q: string, name: string) => nameMatcher(q)!(hayOf(name));
    expect(has("krishna", "Kṛṣṇa's Reply")).toBe(true);
    expect(has("guru tattva", "On Guru-tattva")).toBe(true);
    expect(has('"tattva guru"', "On Guru-tattva")).toBe(false);
    expect(has("guru -reply", "Guru's Reply")).toBe(false);
    expect(has("maya OR reply", "Kṛṣṇa's Reply")).toBe(true);
    expect(has("SB 1.8.28", "SB 1_8_28 Class")).toBe(true);
    expect(has("SB 1.8.2", "SB 1.8.28 Class")).toBe(false);
    expect(has("mathura", "19931011MATHURACLASS")).toBe(true);
    expect(nameMatcher("  ")).toBeNull();
    expect(nameMatcher("-maya")).toBeNull();
  });

  it("finds by the name, by whose it is, and inside the texts", () => {
    expect(keys(matching(things, "", null))).toBe("abcde");
    expect(keys(matching(things, "prabhupada mayapura", null))).toBe("d");
    const m = matching(things, "reply", new Map([["e", { at: 3, times: 2, score: -5 }]]));
    expect(m.map((x) => [x.item.key, x.named, x.inText?.at])).toEqual([["b", true, undefined], ["e", false, 3]]);
    expect(matching(things, "nothing like it", null)).toEqual([]);
  });
});

describe("the filters", () => {
  const all = matching(things, "", null);
  it("add up, and each says how many it would give", () => {
    const c = count(all, null, { ...NO_PICKS, who: ["Prabhupāda"], year: ["1973"] });
    expect(keys(c.list)).toBe("c");
    expect([...c.kinds]).toEqual([["video", 1]]);
    // another year can still be chosen, and another person, with that year
    expect([...c.facets.year]).toEqual([["1973", 1], ["1974", 1]]);
    expect([...c.facets.who]).toEqual([["Prabhupāda", 1]]);
    expect([...c.facets.place]).toEqual([["Los Angeles", 1]]);
  });
  it("two values of one filter are one or the other", () => {
    expect(keys(count(all, null, { ...NO_PICKS, year: ["1973", "2001"] }).list)).toBe("abc");
  });
  it("the kinds keep their count when one is chosen", () => {
    const c = count(all, "document", NO_PICKS);
    expect(keys(c.list)).toBe("de");
    expect(c.kinds.get("audio")).toBe(2);
    expect([...c.facets.who]).toEqual([["Prabhupāda", 2]]);
  });
  it("one that leaves nothing can be taken away", () => {
    const c = count(all, null, { ...NO_PICKS, place: ["Badger"], who: ["Prabhupāda"] });
    expect(c.list).toEqual([]);
    expect(c.facets.place.get("Badger")).toBe(0);
  });
  it("only a recording can be without its text", () => {
    expect([...count(all, null, NO_PICKS).facets.text]).toEqual([["no", 2], ["yes", 1]]);
  });
  it("are chosen and let go", () => {
    const p = toggled(NO_PICKS, "year", "1973");
    expect(p.year).toEqual(["1973"]);
    expect(toggled(p, "year", "1973")).toEqual(NO_PICKS);
  });
});

it("the order: by date with the undated last, by name, and the best first", () => {
  const all = matching(things, "", null);
  expect(keys(inOrder(all, "old"))).toBe("cdabe");
  expect(keys(inOrder(all, "new"))).toBe("abdce");
  expect(keys(inOrder(all, "title"))).toBe("badce");
  const m = matching(things, "class", new Map([["a", { at: 1, times: 1, score: -3 }], ["b", { at: 1, times: 9, score: -9 }], ["d", { at: 1, times: 1, score: -2 }]]));
  // those whose name says it, first; then the text that has it more
  expect(keys(inOrder(m, "best"))).toBe("dcba");
});

it("a book that the app has as a text is not there twice", () => {
  const docs = [
    { id: 1, dir: "Libros/Otro", title: "The Way of Love" },
    { id: 2, dir: "Libros/Nārāyaṇa Mahārāja", title: "The Way of Love · 2230" },
    { id: 3, dir: "Anthology", title: "Anthology Vol-58 · Wales 2000" },
  ];
  const files = [
    { rel: "Books/w.pdf", name: "The Way of Love - Sri.pdf", title: "The Way of Love" },
    { rel: "Anthology/a.pdf", name: "Anthology Vol-58 Wales 2000 - Srila Gurudeva.pdf", title: "Anthology Vol-58 Wales 2000" },
    { rel: "x.pdf", name: "Another.pdf", title: "Another" },
  ];
  expect([...booksInApp(files, docs, "Nārāyaṇa Mahārāja")]).toEqual([["Books/w.pdf", 2]]);
  expect([...booksInApp(files, docs, "Nārāyaṇa Mahārāja", ["Libros", "Anthology"])]).toEqual([["Books/w.pdf", 2], ["Anthology/a.pdf", 3]]);
});
