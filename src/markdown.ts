import { marked } from "marked";
import DOMPurify from "dompurify";

const IMAGE_EXT = /\.(png|jpe?g|gif|bmp|webp|svg|avif)$/i;
// A `word` is not code in these books: it is a quotation mark that lost its pair, or a leftover of the OCR (24-12-2026: 179
// texts showed whole lines in another letter). The fenced blocks (```) stay.
marked.use({ tokenizer: { codespan: () => undefined } });

/** "Name#ficha-12": a link to record 12 made by hand («Enlazar con una ficha»). */
export const FICHA = /#ficha-(\d+)\s*$/;

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * A verse (21-11-2026, Whisper: «que se vea como la segunda foto»): in its lines, centred, with its reference.
 *   ::: verse SB 11.3.21
 *   tasmād guruṁ prapadyeta
 *   jijñāsuḥ śreya uttamam
 *   :::
 */
export const VERSE_BLOCK = /^:::[ \t]*verse[ \t]*([^\n]*)\n([\s\S]*?)\n:::[ \t]*$/gm;
export function verseHtml(ref: string, body: string): string {
  // (a blank line: another stanza, that the book translates together with this one)
  const lines = body
    .trim()
    .split(/\n\s*\n/)
    .flatMap((stanza, i) => stanza.split("\n").filter((l) => l.trim()).map((l, k) => `<span class="verse-line${i && !k ? " next" : ""}">${esc(l.trim())}</span>`))
    .join("");
  return `<div class="verse">${lines}${ref.trim() ? `<span class="verse-ref">${esc(ref.trim())}</span>` : ""}</div>`;
}

/** «**Prabhupāda:**Would you…», «…I am Kuvera.**¹⁷»: with a letter right after the sign, markdown does not see the bold. */
export const closeBold = (s: string) =>
  s.replace(/(?<![*\p{L}\p{N}])\*\*(?=[^\s*])([^*\n]*\p{P})\*\*(?=([\p{L}\p{N}]))/gu, (_m, x: string, next: string) => `<strong>${x}</strong>${/:$/.test(x) && /\p{L}/u.test(next) ? " " : ""}`);

/**
 * Obsidian-flavoured markdown → sanitized HTML.
 * Images and wikilinks become data-* placeholders the reader resolves later.
 */
/** The text without Markdown marks, for the start of it (a card, «Hoy»). */
export function plainText(md: string): string {
  return md
    .replace(/^\s*(#{1,6}|>|[-*+])\s+/gm, "")
    .replace(/\[\[([^\]|]+)\|?([^\]]*)\]\]/g, (_, a, b) => b || a)
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function renderMarkdown(src: string): string {
  let s = closeBold(src)
    // verses: their own block (an HTML block for marked: blank lines around)
    .replace(VERSE_BLOCK, (_m, ref: string, body: string) => `\n\n${verseHtml(ref, body)}\n\n`)
    // VedaBase exports indent lines with spaces: don't turn them into code blocks.
    .replace(/^[ \t]{4,}(?=\S)/gm, "")
    // Obsidian block ids "text ^0f7dd6"
    .replace(/[ \t]\^[A-Za-z0-9-]{3,}[ \t]*$/gm, "")
    // Callouts "> [!example] TITLE" → bold title inside the quote.
    .replace(/^(>\s*)\[![\w-]+\][+-]?\s*(.*)$/gm, (_m, p: string, title: string) => (title ? `${p}**${title}**` : p))
    // Embeds ![[file|300]]
    .replace(/!\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]/g, (_m, name: string, opt?: string) => {
      const n = name.trim();
      if (IMAGE_EXT.test(n)) {
        const width = opt && /^\d+/.test(opt) ? ` width="${parseInt(opt, 10)}"` : "";
        return `<img data-attach="${esc(n)}" alt="${esc(n)}"${width}>`;
      }
      return `<a data-wikilink="${esc(n)}" class="embed">📎 ${esc(n)}</a>`;
    })
    // Wikilinks [[target|alias]]
    .replace(/\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g, (_m, target: string, alias?: string) => {
      const label = (alias || target.replace(/#.*/, "")).trim();
      // [[Name#ficha-12|name]]: linked by hand to that record (by its number, not its name)
      const id = FICHA.exec(target)?.[1];
      if (id) return `<a class="person-link" data-person="${id}">${esc(label)}</a>`;
      return `<a data-wikilink="${esc(target.trim())}">${esc(label)}</a>`;
    })
    // `so` → ‘so’; a lone one is an opening quote (not those of a fenced block)
    .replace(/(^|[^`])`([^`\n]+)`(?!`)/g, "$1‘$2’")
    .replace(/(^|[^`])`(?!`)/g, "$1‘")
    // #tags
    .replace(/(^|[\s(])#(\p{L}[\p{L}\p{N}_/-]*)/gmu, (_m, pre: string, tag: string) => `${pre}<span class="tag">#${tag}</span>`);

  const html = marked.parse(s, { gfm: true, breaks: true, async: false }) as string;
  return DOMPurify.sanitize(html, { ADD_ATTR: ["data-attach", "data-wikilink", "target"] });
}

/** Inline marks of one escaped source line: the markdown signs stay visible. */
function sourceInline(s: string): string {
  return (
    s
      // `code`
      .replace(/(`+)([^`]+?)\1/g, '<span class="md-code">$1$2$1</span>')
      // [[target|alias]] → clickable, brackets kept
      .replace(/(!?)\[\[([^\]|]+)((?:\|[^\]]*)?)\]\]/g, (_m, bang: string, target: string, alias: string) => {
        const id = FICHA.exec(target)?.[1];
        return id
          ? `<a data-person="${id}">${bang}[[${target}${alias}]]</a>`
          : `<a data-wikilink="${target.replace(/#.*/, "").trim()}">${bang}[[${target}${alias}]]</a>`;
      })
      // [text](https://…)
      .replace(/\[([^\]]+)\]\(((?:https?:|mailto:)[^)\s]+)\)/g, '<span class="md-punct">[</span><a href="$2">$1</a><span class="md-punct">]($2)</span>')
      // **bold** / __bold__
      .replace(/(\*\*|__)(?=\S)(.+?)(?<=\S)\1/g, '<strong class="md-b">$1$2$1</strong>')
      // *italic* / _italic_
      .replace(/(^|[^\w*])([*_])(?=\S)([^*_]+?)(?<=\S)\2(?![\w*])/g, '$1<em class="md-i">$2$3$2</em>')
      // #tags
      .replace(/(^|[\s(])#(\p{L}[\p{L}\p{N}_/-]*)/gu, '$1<span class="tag">#$2</span>')
  );
}

/**
 * Markdown shown as written, like a code editor: monospace, the signs
 * (##, **, `, -) visible and coloured. Each line is one block.
 */
export function renderSource(src: string): string {
  const lines = src
    .replace(/[ \t]\^[A-Za-z0-9-]{3,}[ \t]*$/gm, "")
    .replace(/\r\n?/g, "\n")
    // runs of empty lines (also "> " alone inside callouts) read as one
    .replace(/\n(?:[ \t>]*\n){2,}/g, "\n\n")
    .replace(/^\s+|\s+$/g, "")
    .split("\n");
  let fence = false;
  // a verse block: its lines centred (the «::: verse» lines faint), like in the reading view
  let verse = false;
  const out = lines.map((raw) => {
    const line = esc(raw);
    if (!fence && /^:::[ \t]*verse\b/.test(raw)) {
      verse = true;
      return `<div class="ln verse-mark">${line}</div>`;
    }
    if (verse && /^:::[ \t]*$/.test(raw)) {
      verse = false;
      return `<div class="ln verse-mark">${line}</div>`;
    }
    if (verse) return `<div class="ln verse-line">${line || " "}</div>`;
    if (/^\s*(```|~~~)/.test(raw)) {
      fence = !fence;
      return `<div class="ln fence">${line}</div>`;
    }
    if (fence) return `<div class="ln code">${line || " "}</div>`;
    if (!raw.trim()) return '<div class="ln blank"> </div>';
    let m = /^(#{1,6})(\s.*)$/.exec(line);
    if (m) return `<div class="ln h h${m[1].length}">${m[1]}${sourceInline(m[2])}</div>`;
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(raw)) return `<div class="ln rule">${line}</div>`;
    m = /^(\s*)([-*+]|\d+[.)])(\s+)(.*)$/.exec(line);
    if (m) {
      const w = m[1].length + m[2].length + m[3].length;
      return `<div class="ln li" style="padding-left:${w}ch;text-indent:-${w}ch">${m[1]}<span class="md-bullet">${m[2]}</span>${m[3]}${sourceInline(m[4])}</div>`;
    }
    m = /^(\s*(?:&gt;\s*)+)(.*)$/.exec(line);
    if (m) {
      // Obsidian callout "> [!example] TITLE": the tag dimmed, the title as a heading
      const c = /^(\[![\w-]+\][+-]?)(.*)$/.exec(m[2]);
      if (c) return `<div class="ln quote h"><span class="md-bullet">${m[1]}</span><span class="md-punct">${c[1]}</span>${sourceInline(c[2])}</div>`;
      return `<div class="ln quote"><span class="md-bullet">${m[1]}</span>${sourceInline(m[2])}</div>`;
    }
    return `<div class="ln">${sourceInline(line)}</div>`;
  });
  return DOMPurify.sanitize(out.join(""), { ADD_ATTR: ["data-wikilink"] });
}

/** Resolves <img data-attach> placeholders to local files. */
export async function resolveImages(
  root: HTMLElement,
  resolve: (names: string[]) => Promise<(string | null)[]>,
  toUrl: (path: string) => string,
): Promise<void> {
  const imgs = Array.from(root.querySelectorAll<HTMLImageElement>("img[data-attach]:not([src])"));
  if (!imgs.length) return;
  const paths = await resolve(imgs.map((i) => i.dataset.attach!));
  imgs.forEach((img, i) => {
    const p = paths[i];
    if (p) {
      img.src = toUrl(p);
      img.loading = "lazy";
    } else img.classList.add("missing");
  });
}
