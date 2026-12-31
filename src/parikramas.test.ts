import { describe, expect, it } from "vitest";
import type { Place } from "./api";
import { hayOf, nameMatcher, type Item } from "./catalog";
import { asStop, BHANDIRAVANA, GOVARDHANA, isAbout, KAMYAVANA, kmAlong, kmBetween, kmOf, marksIt, matchesOf, MATHURA, NANDAGRAMA, NAVADVIPA, PARIKRAMAS, pathsOf, Point, RADHA_KUNDA, roundsAt, stopsOf, VARSANA, VRAJA, VRNDAVANA } from "./parikramas";

const place = (name: string, more: Partial<Place> = {}): Place => ({ id: 1, name, aka: "", region: "Govardhana, Vraja", location: "", about: "", source: "", lat: null, lon: null, people: [], texts: [], modified: "", hasPhoto: false, images: [], ...more });

describe("the path of a parikramā", () => {
  it("that of Govardhana is a round of some twenty kilometres that ends where it begins", () => {
    const [path] = pathsOf(GOVARDHANA);
    expect(path.every((p) => p.length === 2 && p[0] > 27.4 && p[0] < 27.6 && p[1] > 77.4 && p[1] < 77.5)).toBe(true);
    expect(path[0]).toEqual(path[path.length - 1]);
    expect(kmOf(path)).toBeGreaterThan(20);
    expect(kmOf(path)).toBeLessThan(21.5);
    // (no piece is a jump)
    expect(Math.max(...path.slice(1).map((p, i) => kmBetween(path[i], p)))).toBeLessThan(1.5);
  });
  it("that of Rādhā-kuṇḍa is a round of less than a kilometre, round the two kuṇḍas", () => {
    const [path] = pathsOf(RADHA_KUNDA);
    expect(path[0]).toEqual(path[path.length - 1]);
    expect(kmOf(path)).toBeGreaterThan(0.7);
    expect(kmOf(path)).toBeLessThan(1);
    expect(Math.max(...path.slice(1).map((p, i) => kmBetween(path[i], p)))).toBeLessThan(0.1);
    // (it goes with the kuṇḍas on the right: north first, then east)
    const [north, east] = [Math.max(...path.map((p) => p[0])), Math.max(...path.map((p) => p[1]))];
    expect(path.findIndex((p) => p[0] === north)).toBeLessThan(path.findIndex((p) => p[1] === east));
  });
  it("that of Vṛndāvana is a round of some ten kilometres, from Kāliya-daha down the Yamunā first", () => {
    const [path] = pathsOf(VRNDAVANA);
    expect(path[0]).toEqual(path[path.length - 1]);
    expect(path.every((p) => p[0] > 27.55 && p[0] < 27.6 && p[1] > 77.67 && p[1] < 77.72)).toBe(true);
    expect(kmOf(path)).toBeGreaterThan(9.5);
    expect(kmOf(path)).toBeLessThan(11);
    expect(Math.max(...path.slice(1).map((p, i) => kmBetween(path[i], p)))).toBeLessThan(0.5);
    const [north, south] = [Math.max(...path.map((p) => p[0])), Math.min(...path.map((p) => p[0]))];
    expect(path.findIndex((p) => p[0] === north)).toBeLessThan(path.findIndex((p) => p[0] === south));
  });
  it("that of Mathurā is a round of some ten kilometres: south along the Yamunā, by the west, and back by the northern ghāṭas", () => {
    const [path] = pathsOf(MATHURA);
    expect(path[0]).toEqual(path[path.length - 1]);
    expect(path.every((p) => p[0] > 27.49 && p[0] < 27.52 && p[1] > 77.66 && p[1] < 77.7)).toBe(true);
    expect(kmOf(path)).toBeGreaterThan(10);
    expect(kmOf(path)).toBeLessThan(11);
    expect(Math.max(...path.slice(1).map((p, i) => kmBetween(path[i], p)))).toBeLessThan(0.7);
    const first = (by: (p: Point) => number) => path.findIndex((p) => by(p) === Math.max(...path.map(by)));
    // (east, south, west, north)
    const [east, south, west, north] = [first((p) => p[1]), first((p) => -p[0]), first((p) => -p[1]), first((p) => p[0])];
    expect([east, south, west, north]).toEqual([east, south, west, north].sort((a, b) => a - b));
  });
  it("that of Nandagāon is a round of some six kilometres, and that of Bhāṇḍīravana goes and comes back by the same way", () => {
    const [nanda] = pathsOf(NANDAGRAMA);
    expect(nanda[0]).toEqual(nanda[nanda.length - 1]);
    expect(nanda.every((p) => p[0] > 27.7 && p[0] < 27.72 && p[1] > 77.37 && p[1] < 77.392)).toBe(true);
    expect(kmOf(nanda)).toBeGreaterThan(5);
    expect(kmOf(nanda)).toBeLessThan(6.5);
    const [there] = pathsOf(BHANDIRAVANA);
    expect(there).toEqual([...there].reverse());
    expect(kmOf(there)).toBeGreaterThan(2);
    expect(kmOf(there)).toBeLessThan(3);
    for (const path of [nanda, there]) expect(Math.max(...path.slice(1).map((p, i) => kmBetween(path[i], p)))).toBeLessThan(1);
  });
  it("those of Varṣāṇā and Kāmyavana, each in its place and round again to where it began", () => {
    for (const [rule, km, box, most] of [[VARSANA, [6, 6.5], [27.64, 27.654, 77.365, 77.38], 0.2], [KAMYAVANA, [16, 17], [27.64, 27.679, 77.239, 77.276], 0.9]] as const) {
      const [path] = pathsOf(rule);
      expect(path[0], rule.key).toEqual(path[path.length - 1]);
      expect(path.every((p) => p[0] > box[0] && p[0] < box[1] && p[1] > box[2] && p[1] < box[3]), rule.key).toBe(true);
      expect(kmOf(path), rule.key).toBeGreaterThan(km[0]);
      expect(kmOf(path), rule.key).toBeLessThan(km[1]);
      expect(Math.max(...path.slice(1).map((p, i) => kmBetween(path[i], p))), rule.key).toBeLessThan(most);
    }
    // (the book does not say the order of the second)
    expect([VARSANA.byRoad, KAMYAVANA.byRoad]).toEqual([undefined, true]);
  });
  it("those of the five days of Navadvīpa: all of them in the dhāma, without jumps, and two of them come back", () => {
    const days = pathsOf(NAVADVIPA);
    expect(days.length).toBe(5);
    expect(days.length).toBe(NAVADVIPA.days!.length);
    expect(days.flat().every((p) => p[0] > 23.36 && p[0] < 23.45 && p[1] > 88.31 && p[1] < 88.46)).toBe(true);
    expect(days.map((d) => Math.round(kmOf(d)))).toEqual([5, 24, 5, 14, 4]);
    // (the longest piece is the straight road of the second day, on the way back)
    for (const d of days) expect(Math.max(...d.slice(1).map((p, i) => kmBetween(d[i], p)))).toBeLessThan(2.4);
    const back = days.map((d) => kmBetween(d[0], d[d.length - 1]) < 0.05);
    expect(back).toEqual([false, true, false, true, false]);
    // (each of the four that begin on this side of the river sets out from the maṭha)
    for (const d of days.slice(1)) expect(kmBetween(d[0], [23.39065, 88.36012])).toBeLessThan(0.15);
  });
  it("those of the twenty-two days of Vraja: each comes back to where it set out, but for the one that moves to Govardhana", () => {
    const days = pathsOf(VRAJA);
    expect(days.length).toBe(22);
    expect(VRAJA.days!.length).toBe(22);
    expect(days.flat().every((p) => p[0] > 27.38 && p[0] < 27.82 && p[1] > 77.22 && p[1] < 77.84)).toBe(true);
    // (those of the short rounds are their own)
    expect(days[10]).toEqual(pathsOf(VRNDAVANA)[0]);
    expect(days[13]).toEqual(pathsOf(GOVARDHANA)[0]);
    days.forEach((d, i) => {
      const day = VRAJA.days![i];
      // (the longest piece is the road to Śergaḍh, all but straight for six kilometres)
      expect(Math.max(...d.slice(1).map((p, k) => kmBetween(d[k], p))), day.name).toBeLessThan(6.5);
      if (i !== 12) expect(kmBetween(d[0], d[d.length - 1]), day.name).toBeLessThan(0.1);
      // (what is far is by bus; the first day the programme does not say how)
      if (i) expect(kmOf(d) > 25, day.name).toBe(!!day.bus);
    });
    // from Vṛndāvana to Govardhana
    expect(kmBetween(days[12][0], [27.5841, 77.695])).toBeLessThan(0.1);
    expect(kmBetween(days[12][days[12].length - 1], [27.497, 77.463])).toBeLessThan(0.1);
  });
  it("measures how far along it each place is, one after another", () => {
    // a square of about 11 km each side, walked to the east first
    const square: Point[] = [[0, 0], [0, 0.1], [0.1, 0.1], [0.1, 0], [0, 0]];
    const [a, b, c] = kmAlong(square, [[0.001, 0.05], [0.05, 0.099], [0.05, 0.001]]);
    expect(a).toBeCloseTo(5.6, 0);
    expect(b).toBeCloseTo(16.7, 0);
    expect(c).toBeCloseTo(38.9, 0);
  });
  it("where the path passes twice, the time that comes after the place before", () => {
    // it goes along a street and comes back along the one beside it
    const street: Point[] = [[0, 0], [0, 0.1], [0.002, 0.1], [0.002, 0]];
    const [a, b, c] = kmAlong(street, [[0.001, 0.02], [0.001, 0.08], [0.0021, 0.03]]);
    expect(a).toBeLessThan(3);
    expect(b).toBeLessThan(10);
    expect(c).toBeGreaterThan(15);
  });
});

describe("the stops", () => {
  it("of every round: each one once, and each can be looked for", () => {
    for (const rule of PARIKRAMAS) {
      expect(new Set(rule.stops.map((s) => s.place)).size, rule.key).toBe(rule.stops.length);
      for (const s of rule.stops) expect(nameMatcher(s.find), s.place).toBeTruthy();
    }
    expect(RADHA_KUNDA.stops.length).toBe(34);
    expect(VRNDAVANA.stops.length).toBe(58);
    expect([MATHURA, NANDAGRAMA, VARSANA, KAMYAVANA, BHANDIRAVANA].map((r) => r.stops.length)).toEqual([37, 25, 16, 17, 8]);
  });
  it("of several days: one day after another, each with its own, and the kilometres begin again with it", () => {
    expect(NAVADVIPA.stops[0].day).toBeUndefined();
    const days = NAVADVIPA.stops.slice(1).map((s) => s.day!);
    expect(days).toEqual([...days].sort((a, b) => a - b));
    expect([...new Set(days)]).toEqual([1, 2, 3, 4, 5]);
    for (const r of PARIKRAMAS.filter((r) => !r.days)) expect(r.stops.some((s) => s.day), r.key).toBe(false);
    const at = (name: string, lat: number, lon: number) => place(name, { region: "Navadvīpa-dhāma, West Bengal", lat, lon });
    const stops = stopsOf(NAVADVIPA, [
      at("Keśavajī Gauḍīya Maṭha (Navadvīpa)", 23.39065, 88.36012),
      at("Caitanya Gauḍīya Maṭha (Māyāpura)", 23.41921, 88.38588),
      at("Yogapīṭha (Māyāpura)", 23.43829, 88.39298),
      at("Chānd Kāzī's samādhi", 23.44639, 88.40516),
      at("Surabhī-kuñja", 23.41469, 88.39086),
      at("Devānanda Gauḍīya Maṭha (Navadvīpa)", 23.39765, 88.36337),
      at("Nidayā-ghāṭa", 23.42512, 88.37604),
    ]).filter((s) => s.point);
    expect(stops[0]).toMatchObject({ n: 0, name: "Keśavajī Gauḍīya Maṭha" });
    expect(stops[0].km).toBeUndefined();
    const km = stops.slice(1).map((s) => s.km!);
    expect(km[0]).toBeCloseTo(0.6, 0);
    expect(km[1]).toBeCloseTo(3, 0);
    expect(km[2]).toBeCloseTo(4.8, 0);
    expect(km[3]).toBeGreaterThan(3);
    expect(km[3]).toBeLessThan(9);
    expect(km[4]).toBeCloseTo(0.9, 0);
    expect(km[5]).toBeCloseTo(4.5, 0);
  });
  it("of Vraja: the days of the programme, in order; a day that is a short round opens it, and the stops of the others are looked for in the same way", () => {
    const dates = VRAJA.days!.map((d) => d.date!);
    expect(dates).toEqual([...dates].sort());
    expect(dates.every((d) => /^2009-10-\d\d$/.test(d))).toBe(true);
    expect([...new Set(VRAJA.stops.slice(1).map((s) => s.day))]).toEqual(VRAJA.days!.map((_, i) => i + 1));
    expect(VRAJA.days!.flatMap((d) => d.round ?? [])).toEqual(["bhandiravana", "vrndavana", "govardhana", "radha-kunda", "kamyavana", "nandagrama", "varsana"]);
    const find = (r: { stops: { place: string; find: string }[] }, name: string) => r.stops.find((s) => s.place === name)!.find;
    expect(find(VRAJA, "Harideva")).toBe(find(GOVARDHANA, "Harideva"));
    expect(find(VRAJA, "Seva-kuñja")).toBe(find(VRNDAVANA, "Seva-kuñja"));
  });
  it("in a round of a kilometre they go on, and do not jump to its end", () => {
    const at = (name: string, lat: number, lon: number) => place(name, { region: "Rādhā-kuṇḍa, Vraja", lat, lon });
    const km = stopsOf(RADHA_KUNDA, [
      at("Jhūlana-talā", 27.52531, 77.49081),
      at("Rādhā-Kṛṣṇa Temple (Rādhā-kuṇḍa)", 27.52491, 77.49041),
      at("Govindadeva Temple (Rādhā-kuṇḍa)", 27.52621, 77.49204),
      at("The samādhis of the three Gosvāmīs (Rādhā-kuṇḍa)", 27.52549, 77.49187),
      at("Mānasa-pāvana-ghāṭa", 27.52537, 77.49206),
      at("Tamāla-talā (Rādhā-kuṇḍa)", 27.52484, 77.49291),
      at("Kuṇḍeśvara Mahādeva", 27.52468, 77.49086),
      at("Śivakhora", 27.5239, 77.4876),
    ]).filter((s) => s.point).map((s) => s.km);
    expect(km.slice(0, 2).every((x) => x! < 0.05)).toBe(true);
    expect(km[2]).toBeCloseTo(0.2, 1);
    // (these are between the two kuṇḍas, near all the sides)
    expect(km[3]).toBeLessThan(0.25);
    expect(km[4]).toBeLessThan(0.25);
    expect(km[5]).toBeGreaterThan(0.45);
    expect(km[6]).toBeCloseTo(0.72, 1);
    expect(km[7]).toBeUndefined();
  });
  it("the forty of the book, and where it begins", () => {
    expect(GOVARDHANA.stops.length).toBe(41);
    expect(new Set(GOVARDHANA.stops.map((s) => s.place)).size).toBe(41);
    // each one can be looked for
    expect(GOVARDHANA.stops.every((s) => nameMatcher(s.find))).toBe(true);
  });
  it("take their point and their name from their tīrtha; one that is not in the library is still there, without a point", () => {
    const stops = stopsOf(GOVARDHANA, [
      place("Brahma-kuṇḍa (Vṛndāvana)", { lat: 27.58, lon: 77.69 }),
      place("Kusuma-sarovara", { lat: 27.512, lon: 77.4784, location: "On the path" }),
      place("Gvāla-pokharā", { lat: 27.5079, lon: 77.4737, location: "In the wood (coordinates approximate)" }),
      place("Mukhāravinda (Jatipura)", { lat: 27.4734, lon: 77.4426 }),
      place("Uddhava-kuṇḍa", { lat: 27.5139, lon: 77.4766 }),
    ]);
    const of = (name: string) => stops.find((s) => s.name === name)!;
    expect(of("Kusuma-sarovara")).toMatchObject({ n: 2, about: false });
    expect(of("Kusuma-sarovara").km).toBeCloseTo(2.1, 0);
    expect(of("Gvāla-pokharā").about).toBe(true);
    expect(of("Uddhava-kuṇḍa").km).toBeGreaterThan(16);
    // (the one of Vṛndāvana is not this one)
    expect(of("Brahma-kuṇḍa").at).toBeUndefined();
    expect(of("Brahma-kuṇḍa").point).toBeUndefined();
  });
});

describe("a tīrtha, from its own page", () => {
  const kuliya = place("Kuliyā", { id: 31 }), mathura = place("Mathurā", { id: 63 }), harideva = place("Harideva", { id: 7 }), puri = place("Jagannātha Purī", { id: 51, aka: "Jagannatha Puri, Puri, Nīlācala" });
  const all = [kuliya, mathura, harideva, puri];
  it("the rounds that pass by it, and which of their stops it is", () => {
    const [r, ...more] = roundsAt(kuliya, all);
    expect(more).toEqual([]);
    expect([r.rule.key, r.n, r.rule.stops[r.n!].day]).toEqual(["navadvipa", 38, 3]);
    expect(roundsAt(harideva, all).map((x) => [x.rule.key, x.rule.stops[x.n!].day])).toEqual([["govardhana", undefined], ["vraja", 16]]);
    // (the city itself: all its round)
    expect(roundsAt(mathura, all)).toEqual([{ rule: MATHURA }]);
    expect(roundsAt(puri, all)).toEqual([]);
  });
  it("it is looked for as in its round, or by its own names", () => {
    expect(asStop(kuliya, roundsAt(kuliya, all))).toMatchObject({ n: 38, name: "Kuliyā", find: NAVADVIPA.stops[38].find, at: kuliya });
    expect(asStop(mathura, roundsAt(mathura, all)).find).toBe(MATHURA.words);
    expect(asStop(puri, []).find).toContain('"jagannatha puri"');
  });
});

describe("what is about it", () => {
  const item = (title: string, more: Partial<Item> = {}) => ({ key: title, kind: "audio", title, type: "lecture", open: { rec: "audio", rel: `${title}.mp3`, playable: true }, ...more }) as Item;
  it("what says it in its name or in its folder, however it is written", () => {
    for (const s of ["Goverdhan Parikrama 3", "Govardhana-līlā", "Sri Govardhan puja", "Girirāja Govardhana", "Giriraj ki jay", "Gobardhan 1998"]) expect(isAbout(GOVARDHANA, item(s)), s).toBe(true);
    for (const s of ["Govinda-kuṇḍa", "Giridhārī", "Vṛndāvana parikramā", "Goloka"]) expect(isAbout(GOVARDHANA, item(s)), s).toBe(false);
    expect(isAbout(GOVARDHANA, item("Track 04", { open: { rec: "audio", rel: "1996/Goverdhan/Track 04.mp3", playable: true } }))).toBe(true);
    expect(isAbout(GOVARDHANA, item("Govardhana-vāsa-prārthanā", { type: "song" }))).toBe(false);
  });
  it("Rādhā-kuṇḍa and Śyāma-kuṇḍa, as they are written in the names of the recordings", () => {
    for (const s of ["Radha Kund", "Rādhā-kuṇḍa", "Sri Radhakunda mahima", "19971023_Shyama kunda", "Śyāma-kuṇḍa", "Bahulāṣṭamī 2004"]) expect(isAbout(RADHA_KUNDA, item(s)), s).toBe(true);
    for (const s of ["Rādhāṣṭamī", "Govinda-kuṇḍa", "Śyāmasundara", "Rādhā-Kṛṣṇa"]) expect(isAbout(RADHA_KUNDA, item(s)), s).toBe(false);
  });
  it("Vṛndāvana: its parikramā, its glories and its places; not every class given there, nor who is called so", () => {
    for (const s of ["20071028VRINDAVAN Imlitala P1 OF PARIKRAMA", "Vamsivat", "20021118VRINDAVAN MAHIMA", "Seva Kunj 1996", "Kesi ghat"]) expect(isAbout(VRNDAVANA, item(s)), s).toBe(true);
    for (const s of ["20081017_Vrindavan Class AM", "Śrīla Vṛndāvana dāsa Ṭhākura", "Govardhana"]) expect(isAbout(VRNDAVANA, item(s)), s).toBe(false);
  });
  it("Mathurā: its places and what Kṛṣṇa did there; not every class given there", () => {
    for (const s of ["Mathurā parikramā", "19971024_Mathura Class AM Parikrama Madhu Bihari Madhuvan  Druva Tila P4 Tape 6", "KRSNAINMATHURA", "20000927MATHURA_KRSNA_IN_MATHURA", "Mathura Meets Vrndavana", "19981109MATHURA DARVASA TEMPLE INSTALATION", "Vishram ghat", "Viśrāma-ghāṭa", "Bhūteśvara Mahādeva", "Janmasthan"]) expect(isAbout(MATHURA, item(s)), s).toBe(true);
    for (const s of ["20031001_MATHURA_PM_HINDIENG", "19940813_Mathura VK 29", "Janmāṣṭamī", "Mathurā Dāsa", "Durvāsā Muni"]) expect(isAbout(MATHURA, item(s)), s).toBe(false);
  });
  it("Nandagrāma and Bhāṇḍīravana, as they are written in the names of the recordings", () => {
    for (const s of ["19971108NANDAGAON_710_B_PARIKRAMA", "Nandagrāma", "Varshana  Nandagram Caran Pahari", "prema sarovara,sanket,pavan sarovar", "TER_KADAMBA_MANA_SAROVARA", "Uddhava-kyārī", "Nandīśvara"]) expect(isAbout(NANDAGRAMA, item(s)), s).toBe(true);
    for (const s of ["Nandgram Dhām — Śrīla Bhaktivinoda Ṭhākura", "Nandotsava", "Nanda Mahārāja", "Ānandavana"]) expect(isAbout(NANDAGRAMA, item(s)), s).toBe(false);
    for (const s of ["VRAJATATTVA BANDIRVAT MARRIAGE", "Bhāṇḍīravana", "20001015_Vrindavan Bhandirvan Vamsi Vat"]) expect(isAbout(BHANDIRAVANA, item(s)), s).toBe(true);
    for (const s of ["Rādhā-Govinda Mandir", "Vamsi Vat"]) expect(isAbout(BHANDIRAVANA, item(s)), s).toBe(false);
  });
  it("Vraja: its parikramā, and its places that have no round of their own", () => {
    for (const s of ["1993_Braja mandal parikrama", "Vraj Parikrama tape 25", "Sri Vraja-Mandala Parikrama - 1st e", "20021111BRAJ PARIKRAMA", "1999BRAJA_MANDALA_PARILRAMA_TER_KADAMBA", "Kartik_2007 Nov 16 parikrama - Kamyavana", "19971109_BARSANA_714_715", "Khadiravana", "Bahulavan", "prema sarovara,sanket,pavan sarovar", "Rama ghata P1", "Akrura ghata", "Viharavan"]) expect(isAbout(VRAJA, item(s)), s).toBe(true);
    for (const s of ["Vraja-līlā", "20070225 Sri Gaura-mandala Parikrama p1", "Vrajanātha", "Mathurā", "Kartik class", "Vihara", "Akrūra", "Rāma-navamī"]) expect(isAbout(VRAJA, item(s)), s).toBe(false);
  });
  it("Navadvīpa: its parikramā, its glories and its islands; not every class given there", () => {
    for (const s of ["Navadvīpa-Dhāma", "Śrī Navadvīpa-dhāma-māhātmya", "Navadvip Parikrama day 2", "20040302_ANTARDVIPA", "Godrumadvīpa 1998", "Glories of Navadvip", "Mayapur 1997", "Champahati", "Rtudvipa"]) expect(isAbout(NAVADVIPA, item(s)), s).toBe(true);
    for (const s of ["20050316_NAVADVIP_PM_BANGLAENG", "Navadvīpacandra Gosvāmī", "Vṛndāvana parikramā", "Madhya-līlā"]) expect(isAbout(NAVADVIPA, item(s)), s).toBe(false);
  });
  it("a stop: what names it, and nothing that only sounds the same", () => {
    const of = (place: string, ...titles: string[]) => matchesOf(VRAJA.stops.find((x) => x.place === place)!, titles.map((x) => item(x, { hay: hayOf(x), all: hayOf(x) })), null).map((m) => m.item.title);
    expect(of("Rāval", "Vraja Parikrama Raval Gokula", "Why Guru Travels", "At Ravel", "Talk with traveling party", "Withdrawal of the Cosmic Creations")).toEqual(["Vraja Parikrama Raval Gokula", "At Ravel"]);
    // (alone in a name it is the village; inside a text it would be the Sanskrit word)
    expect(of("Jāvaṭa", "Javat, Kosi", "Yavat", "Varshana Yavat Baithan", "Yāvaṭa", "Yajña")).toEqual(["Javat, Kosi", "Yavat", "Varshana Yavat Baithan", "Yāvaṭa"]);
    const texts = new Map([["Talk", { at: 0, times: 1, score: 1 }]]);
    expect(matchesOf(VRAJA.stops.find((x) => x.place === "Jāvaṭa")!, [item("Talk", { hay: " talk", all: " talk" }), item("Yavat", { hay: " yavat", all: " yavat" })], texts).map((m) => [m.item.title, m.named])).toEqual([["Talk", false], ["Yavat", true]]);
    expect(of("Māna-sarovara (Vraja)", "Braja Mandala Ter Kadamba Mana Sarovara", "Kailasa and Mana Sarovara")).toEqual(["Braja Mandala Ter Kadamba Mana Sarovara"]);
  });
  it("Varṣāṇā and Kāmyavana, and their places that are called as others", () => {
    for (const s of ["19971109_BARSANA_714_715", "Varṣāṇā", "Gahvarvan", "Sankari Khor", "Mor kuti"]) expect(isAbout(VARSANA, item(s)), s).toBe(true);
    for (const s of ["Kartik_2007 Nov 16 parikrama - Kamyavana", "Vimala Kunda", "Kameshwar Mahadev"]) expect(isAbout(KAMYAVANA, item(s)), s).toBe(true);
    for (const s of ["Nandagrāma", "Kāma-gāyatrī", "Bhojana-kīrtana"]) for (const r of [VARSANA, KAMYAVANA]) expect(isAbout(r, item(s)), s).toBe(false);
    const of = (r: typeof VARSANA, place: string, ...titles: string[]) => matchesOf(r.stops.find((x) => x.place === place)!, titles.map((x) => item(x, { hay: hayOf(x), all: hayOf(x) })), null).map((m) => m.item.title);
    expect(of(KAMYAVANA, "Yaśodā-kuṇḍa (Kāmyavana)", "Nandagrama Yasoda Kunda", "Kamyavana Yasoda Kunda")).toEqual(["Kamyavana Yasoda Kunda"]);
    expect(of(VARSANA, "Dohanī-kuṇḍa (Varṣāṇā)", "Dohani Kunda", "Varsana Dohani Kunda")).toEqual(["Varsana Dohani Kunda"]);
  });
  it("a minute marked in a recording is of the stop that its note names", () => {
    const [stop] = stopsOf(GOVARDHANA, [place("Kusuma-sarovara", { aka: "Kusum Sarovar" })]).filter((s) => s.at);
    expect(marksIt(stop, "aquí llegan a Kusum Sarovar")).toBe(true);
    expect(marksIt(stop, "Govinda-kuṇḍa")).toBe(false);
  });
});
