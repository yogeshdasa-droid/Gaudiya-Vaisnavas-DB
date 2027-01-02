// The issues of the old Harmonist and their articles, as they are in harmonist-indice.txt.   (1-1-2027)
import fs from "node:fs";

/** [{ no, vol, date, when, from, to, skip, articles: [{ page, at, title, fix: [{ was, is }] }] }] */
export function issues() {
  const list = [];
  for (const line of fs.readFileSync(new URL("harmonist-indice.txt", import.meta.url), "utf8").split(/\r?\n/)) {
    if (line.startsWith("## ")) {
      const [no, date, when, pages, twice] = line.slice(3).split(" | "), [a, b] = pages.trim().split(" ").map(Number);
      list.push({ no, vol: no.slice(0, 2), date, when, from: a, to: b, skip: (twice?.match(/\d+/g) ?? []).map(Number), articles: [] });
    } else if (line.startsWith(">= ")) {
      // (a page that no machine reads, as a programme in columns: its whole text by hand, a paragraph in each line; « / »: a new line)
      (list.at(-1).articles.at(-1).whole ??= []).push(line.slice(3).replaceAll(" / ", "  \n"));
    } else if (/^>~? /.test(line)) {
      // (how the article before it begins: what was read => what it says; «>~»: a slip further on, what goes before it stays)
      const inside = line[1] === "~", [was, is] = line.slice(inside ? 3 : 2).split(" => ");
      (list.at(-1).articles.at(-1).fix ??= []).push({ was, is: is.replaceAll(" / ", "  \n"), inside });
    } else {
      const m = /^(\d+) (?:@(\d+) )?(.+)$/.exec(line.trim());
      if (m) list.at(-1).articles.push({ page: +m[1], at: m[2] ? +m[2] / 100 : null, title: m[3].trim() });
    }
  }
  return list;
}
