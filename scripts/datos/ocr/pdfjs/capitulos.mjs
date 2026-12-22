// chapters(text, title): the Markdown of estructura.mjs → the book's sections for put_book (21-12-2026).
//  - one section per «## » heading (its text starts with the heading: the reader shows the section's own heading
//    only in its contents list); tiny chapters (< 1,500 letters: a heading per verse, a short poem) go with the one
//    before, so the contents list stays readable;
//  - a long chapter is cut at a paragraph near every ≈ 20,000 letters («Title (2)», «(3)»…);
//  - the title page (a few words before the first real chapter) goes on top of the first chapter.
export function chapters(text, title, max = 20000, min = 1500) {
  const body = text.replace(/\n?\f\n?/g, "\n\n").replace(/\n{3,}/g, "\n\n").trim();
  let parts = [];
  let cur = { heading: null, text: "" };
  for (const block of body.split(/\n\n/)) {
    const h = block.match(/^## (.+)$/);
    if (h) { if (cur.text.trim() || cur.heading) parts.push(cur); cur = { heading: h[1].trim(), text: "" }; continue; }
    cur.text += (cur.text ? "\n\n" : "") + block;
  }
  parts.push(cur);
  for (const p of parts) p.text = (p.heading ? `## ${p.heading}\n\n` : "") + p.text;
  // tiny chapters join the one before (the first ones are the title page)
  const merged = [];
  for (const p of parts) {
    const last = merged.at(-1);
    if (last && p.text.length < min && last.heading) { last.text += "\n\n" + p.text; continue; }
    merged.push(p);
  }
  // the title page: a few words on top of the first chapter
  while (merged.length > 1 && merged[0].text.replace(/^## .*$/gm, "").trim().length < 300) {
    const t = merged.shift();
    merged[0].text = t.text.trim() + "\n\n---\n\n" + merged[0].text;
  }
  // long chapters: cut at a paragraph (not inside a verse block)
  const out = [];
  for (const p of merged) {
    if (p.text.length <= max * 1.3) { out.push(p); continue; }
    let n = 1, acc = "", inVerse = false;
    for (const block of p.text.split(/\n\n/)) {
      if (acc.length > max && !inVerse && !/^(:::|>|<small)/.test(block)) {
        out.push({ heading: n === 1 ? p.heading || title : `${p.heading || title} (${n})`, text: acc });
        n++; acc = "";
      }
      if (/^::: verse/.test(block)) inVerse = !/\n:::$/.test(block);
      else if (inVerse && /(^|\n):::$/.test(block)) inVerse = false;
      acc += (acc ? "\n\n" : "") + block;
    }
    if (acc) out.push({ heading: n === 1 ? p.heading || title : `${p.heading || title} (${n})`, text: acc });
  }
  return out.map((p) => ({ heading: p.heading || null, text: p.text.trim() })).filter((p) => p.text);
}
