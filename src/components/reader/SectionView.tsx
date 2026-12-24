// One part of a text, drawn: its names linked, what was underlined, the words looked for (out of Reader.tsx, 24-12-2026).
import { memo, useLayoutEffect, useMemo, useRef } from "react";
import type { Bookmark, SectionText } from "../../api";
import { highlightDom, Term } from "../../fold";
import { langOf } from "../../langOf";
import { setLeaders } from "../../leaders";
import { renderMarkdown, renderSource } from "../../markdown";
import { linkNames, NameIndex } from "../../personLinks";
import { findQuote } from "../../quotes";
import { wrap } from "../../textpos";

/** what is underlined in a part */
export type Line = Pick<Bookmark, "id" | "quote" | "colour" | "nth" | "note">;

interface Props {
  s: SectionText;
  terms: Term[];
  multi: boolean;
  source: boolean;
  /** book look (the record's text): a paragraph that is all a quotation is set as one */
  book?: boolean;
  /** names of the records, to link them in the text */
  names: NameIndex | null;
  /** the text's own record (not linked) */
  self: number | null;
  /** it begins with a big letter («Kindle»): the beginning of the text, or a true chapter */
  cap?: boolean;
  /** it begins on a new page */
  fresh?: boolean;
  /** (the same list on every render, or the text is written again) */
  lines?: Line[];
}

/** (memo: the reader draws itself again often — the part being read, the menus — and the text must not.) */
export const SectionView = memo(function SectionView({ s, terms, multi, source, names, self, book, cap, fresh, lines }: Props) {
  const ref = useRef<HTMLElement>(null);
  const html = useMemo(() => (source ? renderSource(s.text) : renderMarkdown(s.text)), [s.text, source]);
  // the words at the end of a line are cut by the rules of this language
  const lang = useMemo(() => langOf(s.text), [s.text]);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.innerHTML = html;
    if (!source) setLeaders(el);
    linkNames(el, names, self);
    if (lines?.length) {
      const text = el.textContent ?? "";
      for (const l of lines) {
        const at = l.colour ? findQuote(text, l.quote, l.nth) : null;
        if (at) wrap(el, at[0], at[1], `line ${l.colour}${l.note ? " noted" : ""}`, l.id);
      }
    }
    highlightDom(el, terms);
    // Obsidian image embeds point at files that are not in the database.
    el.querySelectorAll("img[data-attach]").forEach((i) => i.classList.add("missing"));
    // Kindle drop cap: only when the first paragraph starts with a letter (not «(», «"», «—», a digit…) and has a few lines.
    const firstP = el.querySelector(":scope > p");
    const first = (firstP?.textContent ?? "").trim();
    if (first.length < 150 || !/^\p{L}/u.test(first)) firstP?.classList.add("no-cap");
    el.querySelectorAll<HTMLElement>("p, li, .ln").forEach((p) => {
      const x = (p.textContent ?? "").trim();
      // a verse in Sanskrit inside an English text: its words are not cut
      if (lang !== "sa" && x.length > 24 && x.length < 900 && langOf(x) === "sa") p.lang = "sa";
      if (book && p.parentElement === el && p.tagName === "P" && x.length < 900 && /^[“"«]/.test(x) && /[”"»][.)]?$/.test(x)) p.classList.add("quote");
    });
  }, [html, source, terms, names, self, book, lang, lines]);
  return <section ref={ref} className={`sec${multi ? " multi" : ""}${cap ? " cap" : ""}${fresh ? " fresh" : ""}`} lang={lang} data-ord={s.ordinal} />;
});
