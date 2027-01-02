// The text of a stretch of the old Harmonist: from a height of a page to a height of another one, in the order it is read (the two columns,
// and what goes across them), in paragraphs. The lines in Sanskrit or Bengali letters, that were read as nonsense, are «[…]».   (1-1-2027)
import { gutter, known, linesOf, pageOf, sense } from "./harmonist-paginas.mjs";

const mid = (w) => w[1] + w[3] / 2;
/** the blocks of a stretch, from top to bottom: across the page, or in two columns → lists of lines */
export function blocks(p, words) {
  if (!words.length) return [];
  const rows = linesOf(words, p.tall), all = gutter(p, rows).x;
  const left = words.filter((w) => w[0] + w[2] <= all), right = words.filter((w) => w[0] >= all);
  if (left.length < words.length * 0.08 || right.length < words.length * 0.08) return [{ lines: rows, wide: true }];
  // (the page may be askew, or one column above and two below: the gutter of each line is that of the lines around it)
  const lies = [], guts = rows.map((_, i) => {
    const near = rows.slice(Math.max(0, i - 4), i + 5), g = gutter(p, near);
    // (and how many of those lines lie on it: none between two columns, several where they go across)
    const part = (rs) => { const k = gutter(p, rs); return rs.length > 2 ? Math.max(-1, Math.min(1, (k.least / rs.length - 0.2) * 5)) : 0; };
    lies.push((part(rows.slice(Math.max(0, i - 4), i + 1)) + part(rows.slice(i, i + 5))) / 2);
    return near.length > 5 && g.least <= near.length * 0.5 ? g.x : all;
  });
  const gutOf = new Map(rows.flatMap((r, i) => r.w.map((w) => [w, guts[i]])));
  // what goes across. Sure: a word lies on the gutter, or it is a short line in the middle. Perhaps: the gap between two words falls just on the
  // gutter, and then it is as the lines over and under it (the two columns may be very near one another)
  const L = q(left.map((w) => w[0]), 0.06), R = q(right.map((w) => w[0] + w[2]), 0.94), kind = new Map();
  rows.forEach((row, at) => {
    const gut = guts[at], over = (w) => w[0] < gut - 3 && w[0] + w[2] > gut + 3;
    const on = row.w.some(over), i = row.w.findIndex((w) => w[0] + w[2] / 2 >= gut), space = (k) => row.w[k][0] - (row.w[k - 1][0] + row.w[k - 1][2]);
    const c = (row.x0 + row.x1) / 2, inner = row.x0 > L + p.tall * 2 && row.x1 < R - p.tall * 2;
    // (how wide the gap is, beside the others of its line)
    const usual = Math.max(p.tall * 0.35, q(row.w.slice(1).map((_, k) => space(k + 1)), 0.5) ?? 0), wide = on ? 0 : i < 1 ? 99 : space(i) / usual;
    if (!on && (i < 1 || wide > 3.2 || (wide > 2 && inner))) {
      // (a short line in the middle that ends just before it, or begins just after)
      if (inner && row.x1 - row.x0 < p.W * 0.3 && Math.abs(c - gut) < p.W * 0.03) kind.set(row, 9);
      return;
    }
    // (only the piece of the line that is over the gutter, when there is something else at its sides)
    const far = Math.max(p.tall * 1.05, usual * 2.2);
    let m = on ? row.w.findIndex(over) : i, n = m;
    while (m > 0 && space(m) < far) m--;
    while (n < row.w.length - 1 && space(n + 1) < far) n++;
    if (row.x0 < L + p.tall * 2.5 && row.x1 > R - p.tall * 2.5) (m = 0), (n = row.w.length - 1); // (from margin to margin)
    const x0 = row.w[m][0], x1 = row.w[n][0] + row.w[n][2], whole = m === 0 && n === row.w.length - 1, k = (x0 + x1) / 2;
    if (!(whole ? Math.abs(k - gut) < p.W * 0.16 || x1 - x0 > p.W * 0.6 : Math.abs(k - gut) < p.W * 0.03 && x1 - x0 < p.W * 0.5)) return;
    kind.set(row, on && inner ? 9 : on ? 1.5 : inner && Math.abs(c - gut) < p.W * 0.05 ? 9 : Math.max(-1.5, Math.min(0.7, 1.7 - wide)));
  });
  // (9: it goes across; none: it does not; a number between: as the nearest ones that are sure, and as wide as its gap is)
  const sure = (i, by) => { for (let d = 1; d < 4; d++) { const r = rows[i + d * by]; if (!r || Math.abs(r.y - rows[i + (d - 1) * by].y) > p.tall * 2.3) return 0; const k = kind.get(r); if (k === 9) return 0; if (k === 1.5) return 1 / d; if (k === undefined) return -1 / d; } return 0; };
  let is = rows.map((r, i) => { const k = kind.get(r); return k === 9 || (k !== undefined && (k === 1.5 ? k : k + lies[i]) + sure(i, -1) + sure(i, 1) > 0); });
  // (one by itself among others of the other sort: a mark made by hand in the gutter, or a verse with a wide space in its middle)
  const by = (i, j) => rows[j] && Math.abs(rows[i].y - rows[j].y) < p.tall * 2.6;
  is = is.map((v, i) => (kind.get(rows[i]) !== 9 && by(i, i - 1) && by(i, i + 1) && is[i - 1] === is[i + 1] && is[i - 1] !== v && (!v || kind.get(rows[i]) < 1.5 || by(i, i + 2) && is[i + 2] !== v) ? !v : v));
  const across = rows.filter((_, i) => is[i]);
  if (process.env.SEE) rows.forEach((r, i) => console.log(Math.round(r.y), "gut", Math.round(guts[i]), kind.get(r) ?? "-", across.includes(r) ? "ACROSS" : "", r.w.map((w) => w[4] + (w[0] < guts[i] + 25 && w[0] + w[2] > guts[i] - 25 ? `(${Math.round(w[0])}-${Math.round(w[0] + w[2])})` : "")).join(" ")));
  const wide = across, out = [];
  const two = (ws) => { for (const side of [ws.filter((w) => w[0] + w[2] / 2 < gutOf.get(w)), ws.filter((w) => w[0] + w[2] / 2 >= gutOf.get(w))]) if (side.length) out.push({ lines: linesOf(side, p.tall), wide: false }); };
  let from = -1;
  const rest = words.filter((w) => !wide.some((r) => r.w.includes(w)));
  for (let i = 0; i < wide.length; i++) {
    two(rest.filter((w) => mid(w) > from && mid(w) <= wide[i].y));
    const run = [wide[i]];
    while (wide[i + 1] && wide[i + 1].y - wide[i].y < p.tall * 2.6 && !rest.some((w) => mid(w) > wide[i].y + 2 && mid(w) < wide[i + 1].y - 2)) run.push(wide[++i]);
    out.push({ lines: run, wide: true, head: run.length < 5 && !run.some((l) => l.x0 < L + p.tall * 2.5 && l.x1 > R - p.tall * 2.5) });
    from = wide[i].y;
  }
  two(rest.filter((w) => mid(w) > from));
  return out;
}

const q = (a, k) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * k)];
/** the words of a line, as they are written */
const say = (l) => l.w.map((w) => w[4]).join(" ").replace(/\s+([,.;:!?)\]])/g, "$1").replace(/([([])\s+/g, "$1").trim();
/** what a letter is taken for, in this print */
const ALIKE = [["h", "b"], ["h", "k"], ["h", "li"], ["i", "l"], ["i", "t"], ["i", "j"], ["l", "t"], ["l", "1"], ["e", "c"], ["e", "o"], ["a", "o"], ["a", "u"], ["a", "e"], ["rn", "m"], ["n", "u"], ["n", "o"], ["n", "r"], ["v", "y"], ["v", "r"], ["g", "y"], ["g", "q"], ["s", "x"], ["w", "vv"], ["w", "iv"], ["in", "m"], ["nn", "m"], ["ri", "n"], ["r", "t"], ["f", "t"], ["d", "cl"], ["p", "y"], ["s", "c"], ["u", "ii"], ["c", "o"], ["st", "&"], ["o", "0"], ["x", "s"]];
const fixed = new Map();
/** a word that does not exist → the only one it can be, with one letter taken for another one that looks like it (or as it is) */
export function mend(word) {
  if (known(word) || word.length < 4 || /^\p{Lu}{2,}$/u.test(word)) return word;
  if (fixed.has(word)) return fixed.get(word);
  const low = word.toLowerCase(), may = new Map();
  for (const pair of ALIKE) for (const [x, y] of [pair, [pair[1], pair[0]]]) for (let i = low.indexOf(y); i >= 0; i = low.indexOf(y, i + 1)) {
    const c = low.slice(0, i) + x + low.slice(i + y.length), n = known(c);
    if (n > (low.length < 5 ? 800 : 25)) may.set(c, n);
  }
  const [a, b] = [...may].sort((p, r) => r[1] - p[1]);
  let out = word;
  if (a && (!b || a[1] > b[1] * 6)) out = /^\p{Lu}/u.test(word) ? a[0][0].toUpperCase() + a[0].slice(1) : a[0];
  else {
    // («ofa», «isthe»: two words together)
    const m = /^(of|in|is|to|as|by|and|the|for|with|that)(a|the|his|all|this|our|any|it|one|such|God|Krishna)$/.exec(word);
    if (m) out = `${m[1]} ${m[2]}`;
  }
  fixed.set(word, out);
  return out;
}
// Two words together («allto», «ofits», «froma»): one of them, one of the small ones, and the other one well known. The words that are like that by
// themselves (and bits of words cut in two) were looked for by hand.
const SMALL = new Set("a an the of to in on is it its as at by be we he or and for from with that this was are not has have had his her their our all no so if who which will can may even".split(" "));
const WHOLE = new Set("sannyasin sannyasis iswar betook moreno novices indistinctive exhibitor exhibitors besought matron bequest aver aera wherewith besetting swamis betaken notabilities instated betaking bhagahat betakes bethought pulpit pulpits insecurity thereto indignity atindra adays hereon aswin harmon forgoes aali monan belabour aced inseparate hea bepin inaptitude herod bestirred bespoke withstanding bespeak towing notina indwells intra toran asharm misson alal bejoy bejoya aray candiya inconsiderable ariat aara feetan ingenerous orget oftener arear tatat indite distin pushan talat betide akita hersin aarat assistan basher neverthe blessin anit orgap bevan sebaits oreat hereto heyes hebe monat aaya ithat pather nothings vishas interpretor inity begone nowise dirthas addas indetermined anaba monis infilled chesthe orhe heese enamour inexpressed serif preat offas thereat srimay iyaat aby alit itheir weston toper patehas inhumanity atag toibe systematicall asus mation abreast asceti lalso akan inharmonious vagas hisdila prain insufficiently bethinks inever annot soter carson agait becalmed arsi ause inconclusively perfrom atin aity disappearan sither aindu noa godhe hekas thenam herring amone dhyanas tahis insincerely forgone algono sedan seaton sumour vaishnavis jagadis ballabhis injan incor ahanker sounder sourge sorest bhaktiran sorey soa froman ashakti paramat accordin indominant indis mathis behera brahmand andry acon aring aas assis ashanta comits arecha donas mathon visher inqui itive bhakat anath maypur beera insakhya ismail ared hornby strait buton signor inpra insen ataas areata assed farat atarat beare waster foraward onsite indivi andal ashira candar inver alights acount beby aat hation berane inane durgaman palmall hasthas besins atiat aare thisa aan itin atat bein ahad aday inthis".split(" "));
const ASIDE = { areview: 1, ason: 1, aslight: 1, astone: 1, asloka: 1, aselected: 1, atime: 1, asaint: 1, astand: 1, ateach: 2, asits: 2, notat: 3, notany: 3, theear: 3, theearth: 3, itsown: 3 };
export function apart(word) {
  if (word.length < 4 || known(word) > 2 || /\p{L}\p{Lu}{2}/u.test(word)) return word;
  const low = word.toLowerCase();
  if (WHOLE.has(low)) return word;
  let best = null;
  for (let i = 1; i < low.length; i++) {
    const a = low.slice(0, i), b = low.slice(i);
    if (ASIDE[low] ? ASIDE[low] !== i : !((SMALL.has(a) && (SMALL.has(b) || (b.length > 2 && known(b) > 200))) || (SMALL.has(b) && b !== "a" && a.length > 2 && known(a) > 200))) continue;
    const n = ASIDE[low] ? 1e9 : Math.min(known(a), known(b));
    if (!best || n > best.n) best = { n, is: word.slice(0, i) + " " + word.slice(i) };
  }
  return best?.is ?? word;
}
/** how many were mended, and those that are still unknown */
export const report = () => ({ fixed: [...fixed].filter(([a, b]) => a !== b), unknown: [...fixed].filter(([a, b]) => a === b).map(([a]) => a) });
/** what is read wrong always in the same way: «T'o», «remem. bered», «full.moon», and two words together */
export const polish = (t) => t
  .replace(/(?<![\p{L}\d])[‘'’"]?[IlT1][‘'’](?=(?:o|he|his|hat|hen|hey|heir|here|hese|hus|hose|ridand[ia]|hakur|rue|ruth)\b)/gu, "T")
  .replace(/(\p{Ll}{2,})[.:] (\p{Ll}{2,})/gu, (m, a, b) => (known(a + b) > 20 && !(known(a) > 20 && known(b) > 20) ? a + b : m))
  .replace(/(?<![\p{L}.])(\p{L}{4,})\.(\p{L}{4,})(?![\p{L}.])/gu, (_, a, b) => a + (known(a + b) > 3 ? (/^\p{Lu}/u.test(b) ? "-" : "") : /^(?:self|pseudo|foot|birth|full|lotus|well|whole|world|back|semi|holy|indo|much|foundation)$/i.test(a) ? "-" : " ") + b)
  .replace(/\p{L}[\p{L}&]*/gu, (w) => { const m = mend(w); if (m !== w) return m; const two = apart(w); if (two !== w) fixed.set(w, two); return two; });
/** a line of names of persons, that are in no dictionary: read with assurance, and with capitals */
const names = (l) => {
  const long = l.w.filter((w) => /\p{L}{4}/u.test(w[4]));
  return long.length > 1 && q(l.w.map((w) => w[5]), 0.5) >= 65 && long.filter((w) => /^\W*\p{Lu}\p{Ll}/u.test(w[4]) || known(w[4].replace(/[^\p{L}]+/gu, "")) > 2).length >= long.length * 0.6;
};
const RUBBISH = /^[^\p{L}\p{N}]*$/u;

const cutWord = (a, b) => {
  const head = /(\p{L}+)\.$/u.exec(a)?.[1] ?? "", tail = /^\p{L}+/u.exec(b)[0];
  return known(head + tail) > 3 && !(known(head) > 20 && known(tail) > 20);
};

/** [{ text, page }]: the paragraphs from (page a, height ya) to (page b, height yb). `skip`: lines that are not of the text (the title) */
// («verse»: it is known that it is in verses)
export function textOf(vol, a, ya, b, yb, skip = () => false, verse = false) {
  const out = [];
  let lost = 0, seen = 0;
  for (let n = a; n <= b; n++) {
    const p = pageOf(vol, n);
    if (!p || skip(n)) continue;
    // (a page in Sanskrit letters: nothing of it)
    if (sense(p.words) < 0.5 && p.words.length > 25) {
      seen += 30, lost += 30;
      if (out.at(-1)?.text !== "[…]") out.push({ text: "[…]", page: n, closed: true });
      continue;
    }
    const words = p.words.filter((w) => (n > a || mid(w) > ya) && (n < b || mid(w) < yb) && !skip(n, w));
    let k = 0;
    for (const bl of blocks(p, words)) {
      const L = q(bl.lines.map((l) => l.x0), 0.25), R = q(bl.lines.map((l) => l.x1), 0.75), gap = q(bl.lines.slice(1).map((l, i) => l.y - bl.lines[i].y), 0.5) || p.tall * 1.6;
      let before = null;
      // (verses: nearly every line begins with a capital)
      // (but not a list of gentlemen: those lines go on to the margin)
      const firsts = bl.lines.filter((l) => l.w.length > 2), capitals = firsts.filter((l) => /^[\W\d]*\p{Lu}/u.test(l.text)).length / firsts.length, margin = q(firsts.map((l) => l.x1), 0.9);
      const song = firsts.length > 5 && capitals > 0.5 && (verse || capitals > 0.85 || firsts.filter((l) => l.x1 > margin - p.tall * 1.5).length < firsts.length * 0.7);
      for (const l of bl.lines) {
        const t = say(l), s = sense(l.w);
        if (RUBBISH.test(t) || (l.w.length < 3 && s === 0 && !/^\W*\d+\W*$/.test(t))) continue;
        seen++;
        // (Devanāgarī and Bengali, that come out as nonsense)
        if (s < 0.34 && !/^[\W\d]*$/.test(t) && !names(l)) {
          lost++;
          if (out.at(-1)?.text !== "[…]") out.push({ text: "[…]", page: n, closed: true });
          before = null;
          continue;
        }
        const num = /^\(?\d{1,3}[.,)] ?(?=\p{L}|[“‘"'])/u.test(t);
        const last = out.at(-1), centred = Math.abs((l.x0 + l.x1) / 2 - (L + R) / 2) < 8 && l.x0 > L + p.tall * 1.6 && l.x1 < R - p.tall * 1.6;
        const indent = l.x0 > L + p.tall * 0.75, far = before && l.y - before.y > gap * 1.5, short = before && before.x1 < R - (R - L) * 0.16;
        const cut = /\p{L}-$/u.test(last?.text ?? ""), ended = !last || last.closed || (!cut && /[.!?:”"’')\]—-]$/.test(last.text));
        // (the lines beside the big letter of an article are both farther in)
        const again = before && (before.w[0][8] === "cap" || bl.lines[bl.lines.indexOf(before) - 1]?.w[0][8] === "cap" || (before.x0 > L + p.tall * 0.75 && Math.abs(before.x0 - l.x0) < p.tall * 2.5 && !short));
        const fresh = !last || last.closed || centred || bl.head || (before ? (indent && !again && (ended || short)) || far || (short && ended && !again) : k === 0 || bl.wide ? ended && (indent || bl.wide) : ended && indent);
        if (song && last && !last.closed && !num && /^[\W\d]*\p{Lu}/u.test(t)) (last.text += "  \n" + t);
        else if (song ? num || !last || last.closed : fresh || (num && ended)) out.push({ text: t, page: n, closed: (centred || !!bl.head) && !song });
        else if (/[\p{Ll}]-$/u.test(last.text)) {
          // (a word cut at the end of the line)
          const [, head] = /([\p{L}]+)-$/u.exec(last.text), tail = /^[\p{L}]+/u.exec(t)?.[0] ?? "";
          const one = known(head + tail) > 0 || !(known(head) > 5 && known(tail) > 5);
          last.text = last.text.slice(0, one ? -1 : undefined) + t;
        } else if (/\p{Ll}\.$/u.test(last.text) && /^\p{Ll}/u.test(t) && cutWord(last.text, t)) last.text = last.text.slice(0, -1) + t; // («object. ionable»: the hyphen, read as a stop)
        else last.text += " " + t;
        if (process.env.SEE) console.log("   L", Math.round(L), "R", Math.round(R), "x", Math.round(l.x0), Math.round(l.x1), JSON.stringify({ centred, indent, far: !!far, short: !!short, ended, head: !!bl.head, closed: !!last?.closed }), t.slice(0, 50));
        before = l;
      }
      k++;
    }
  }
  for (const p of out) if (p.text !== "[…]") p.text = polish(p.text).replace(/ ([,;:!?])/g, "$1").replace(/\s*[|\\_~•]+\s*/g, " ").replace(/[ \t]{2,}(?!\n)/g, " ").trim();
  return { paragraphs: out.filter((p) => p.text), lost, seen };
}
