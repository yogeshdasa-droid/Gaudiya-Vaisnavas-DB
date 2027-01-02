// src/phrase.ts
var PLAIN = /^[a-z0-9]$/;
var ODD = { \u00DF: "ss", \u00E6: "ae", \u0153: "oe", \u00F8: "o", \u0142: "l", \u0111: "d", \u0131: "i", "\uFB01": "fi", "\uFB02": "fl", "\uFB00": "ff", "\uFB03": "ffi", "\uFB04": "ffl" };
function lettersOf(text, change) {
  const at = [];
  const out = [];
  for (let i = 0; i < text.length; i++) {
    let c = text[i];
    if (change) c = change(c);
    const code = c.charCodeAt(0);
    if (code < 128) {
      const low = c.toLowerCase();
      if (PLAIN.test(low)) out.push(low), at.push(i);
      continue;
    }
    for (const x of ODD[c.toLowerCase()] ?? c.normalize("NFD").toLowerCase()) if (PLAIN.test(x)) out.push(x), at.push(i);
  }
  return { s: out.join(""), at };
}
var allowed = (n) => n < 10 ? 0 : Math.max(1, Math.floor(n / 8));
function findPhrase(text, phrase, most) {
  const q = lettersOf(phrase).s;
  if (q.length < 3) return [];
  const place = (a, b, wrong) => ({ from: text.at[a], to: text.at[b - 1] + 1, wrong, s: text.s.slice(a, b) });
  const out = [];
  for (let i = text.s.indexOf(q); i >= 0; i = text.s.indexOf(q, i + q.length)) out.push(place(i, i + q.length, 0));
  if (out.length) return out;
  const near = nearest(text.s, q, most ?? allowed(q.length));
  return near ? [place(near.from, near.to, near.wrong)] : [];
}
function nearest(s, q, most) {
  const n = q.length;
  if (!most || !n || !s.length) return null;
  const cost = new Uint16Array(n + 1);
  const from = new Uint32Array(n + 1);
  for (let i = 0; i <= n; i++) cost[i] = i;
  let best = null;
  let last = Math.min(n, most + 1);
  for (let j = 0; j < s.length; j++) {
    const c = s.charCodeAt(j);
    let diag = cost[0];
    let diagFrom = from[0];
    cost[0] = 0;
    from[0] = j + 1;
    for (let i = 1; i <= last; i++) {
      const up = cost[i];
      const upFrom = from[i];
      let k = diag + (q.charCodeAt(i - 1) === c ? 0 : 1);
      let f = i === 1 && diag === 0 ? j : diagFrom;
      if (up + 1 < k) k = up + 1, f = upFrom;
      if (cost[i - 1] + 1 < k) k = cost[i - 1] + 1, f = from[i - 1];
      cost[i] = k;
      from[i] = f;
      diag = up;
      diagFrom = upFrom;
    }
    while (last > 0 && cost[last] > most) last--;
    if (last === n) {
      if (!best || cost[n] < best.wrong) best = { from: from[n], to: j + 1, wrong: cost[n] };
    } else {
      last++;
      cost[last] = Math.min(65e3, cost[last - 1] + 1, most + 1);
      from[last] = from[last - 1];
    }
  }
  return best;
}

// src/fold.ts
var phraseTerm = (phrase, one = 8) => {
  const n = lettersOf(phrase).s.length;
  return { words: [], prefix: false, phrase, wrong: n < 10 ? 0 : Math.max(1, Math.floor(n / one)) };
};
var MARKS = /\p{M}/gu;
var WORD = /[\p{L}\p{N}\p{M}]+/gu;
var isConsonant = (c) => !!c && c >= "a" && c <= "z" && !"aeiou".includes(c);
function phonetic(word) {
  const c = Array.from(word);
  let out = "";
  let i = 0;
  while (i < c.length) {
    const ch = c[i];
    const next = c[i + 1];
    if ((ch === "s" || ch === "c") && next === "h") {
      out += ch;
      i += 2;
      while (c[i] === "h") i++;
      continue;
    }
    if ((ch === "a" || ch === "i" || ch === "u") && next === ch) {
      out += ch;
      i += 2;
      continue;
    }
    if (ch === "r" && next === "i" && (i === 0 || isConsonant(c[i - 1])) && isConsonant(c[i + 2])) {
      out += "r";
      i += 2;
      continue;
    }
    if (ch === "w") out += "v";
    else if (ch === "x") out += "ks";
    else out += ch;
    i++;
  }
  return out;
}
function foldWord(word) {
  return phonetic(word.normalize("NFD").replace(MARKS, "").toLowerCase());
}
var foldName = (s) => s.split(/[\s,.;:()\-–—]+/).filter(Boolean).map(foldWord).join(" ");
function findMatches(folded, terms) {
  const sorted = terms.filter((t) => t.words.length).sort((a, b) => b.words.length - a.words.length);
  const out = [];
  let i = 0;
  outer: while (i < folded.length) {
    for (const t of sorted) {
      const n = t.words.length;
      if (i + n > folded.length) continue;
      const ok = t.words.every((w, k) => t.prefix && k === n - 1 ? folded[i + k].startsWith(w) : folded[i + k] === w);
      if (ok) {
        out.push([i, n]);
        i += n;
        continue outer;
      }
    }
    i++;
  }
  return out;
}
var matchSeq = 0;
function highlightDom(root, terms) {
  if (!terms.length) return;
  const phrase = terms.find((t) => t.phrase);
  if (phrase) return markPhrase(root, phrase.phrase, phrase.wrong ?? 0);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const words = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    for (const m of node.data.matchAll(WORD)) words.push({ node, s: m.index, e: m.index + m[0].length, f: foldWord(m[0]) });
  }
  const matches = findMatches(
    words.map((w) => w.f),
    terms
  );
  if (!matches.length) return;
  const perNode = /* @__PURE__ */ new Map();
  for (const [i, n] of matches) {
    const id = ++matchSeq;
    let k = i;
    while (k < i + n) {
      const node = words[k].node;
      let j = k;
      while (j + 1 < i + n && words[j + 1].node === node) j++;
      const list = perNode.get(node) ?? [];
      list.push({ s: words[k].s, e: words[j].e, id, start: k === i });
      perNode.set(node, list);
      k = j + 1;
    }
  }
  wrap(perNode);
}
function phraseIn(root, phrase, wrong, change) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  const from = [];
  let all = "";
  while (walker.nextNode()) {
    nodes.push(walker.currentNode);
    from.push(all.length);
    all += walker.currentNode.data;
  }
  return { places: findPhrase(lettersOf(all, change), phrase, wrong), nodes, from };
}
function markPhrase(root, phrase, wrong) {
  const { places, nodes, from } = phraseIn(root, phrase, wrong);
  const perNode = /* @__PURE__ */ new Map();
  for (const p of places) {
    const id = ++matchSeq;
    let first = true;
    for (let k = 0; k < nodes.length; k++) {
      const s = Math.max(0, p.from - from[k]);
      const e = Math.min(nodes[k].data.length, p.to - from[k]);
      if (s >= e || !nodes[k].data.slice(s, e).trim()) continue;
      const list = perNode.get(nodes[k]) ?? [];
      list.push({ s, e, id, start: first });
      perNode.set(nodes[k], list);
      first = false;
    }
  }
  wrap(perNode);
}
function wrap(perNode) {
  for (const [node, ranges] of perNode) {
    const text = node.data;
    const frag = document.createDocumentFragment();
    let pos = 0;
    for (const r of ranges) {
      frag.append(text.slice(pos, r.s));
      const mark = document.createElement("mark");
      mark.className = r.start ? "hl start" : "hl";
      mark.dataset.m = String(r.id);
      mark.textContent = text.slice(r.s, r.e);
      frag.append(mark);
      pos = r.e;
    }
    frag.append(text.slice(pos));
    node.replaceWith(frag);
  }
}
function highlightParts(text, terms) {
  if (!terms.length) return [{ s: text, hit: false }];
  const words = Array.from(text.matchAll(WORD), (m) => ({ s: m.index, e: m.index + m[0].length, f: foldWord(m[0]) }));
  const parts = [];
  let pos = 0;
  for (const [i, n] of findMatches(
    words.map((w) => w.f),
    terms
  )) {
    const s = words[i].s;
    const e = words[i + n - 1].e;
    if (s > pos) parts.push({ s: text.slice(pos, s), hit: false });
    parts.push({ s: text.slice(s, e), hit: true });
    pos = e;
  }
  if (pos < text.length) parts.push({ s: text.slice(pos), hit: false });
  return parts;
}
export {
  findMatches,
  foldName,
  foldWord,
  highlightDom,
  highlightParts,
  phraseIn,
  phraseTerm
};
