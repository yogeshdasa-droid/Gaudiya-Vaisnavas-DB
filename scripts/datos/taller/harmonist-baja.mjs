// The old Harmonist (Sree Sajjanatoshani, 1927-1937), from archive.org: the eight volumes of the reprint «As It Is», its general index, and the
// two that the reprint does not have (Vol. 33 and 34, 1936-37). Slowly (6 MB/s), one after another; it goes on where it was, and each file is
// compared with the size and the md5 that archive.org says.   (01-01-2027)   node harmonist-baja.mjs
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { HOME } from "./cambia.mjs";

const DIR = path.join(HOME, "harmonist"), END = "-bhakti-siddhanta-sarasvati-";
const ITEMS = [
  ["Vol 25 (1927-28)", `GlfJ_the-harmonist-or-sri-sjjanatoshani-no.-1-june-1927-to-may-1928${END}goswa`], ["Vol 26 (1928-29)", `wqGL_the-harmonist-or-sri-sjjanatoshani-no.-2-june-1928-to-may-1929${END}goswa`],
  ["Vol 27 (1929-30)", `euBu_the-harmonist-or-sri-sjjanatoshani-no.-3-june-1929-to-may-1930${END}goswa`], ["Vol 28 (1930-31)", `CiEP_the-harmonist-or-sri-sjjanatoshani-no.-4-june-1930-to-may-1931${END}goswa`],
  ["Vol 29 (1931-32)", `uALG_the-harmonist-or-sri-sjjanatoshani-no.-5-june-1931-to-june-1932${END}gosw`], ["Vol 30 (1932-33)", `GQRV_the-harmonist-or-sri-sjjanatoshani-no.-6-june-1932-to-june-1933${END}gosw`],
  ["Vol 31 (1934-35)", `vIuZ_the-harmonist-or-sri-sjjanatoshani-no.-7-sept-1934-tyo-july-1935${END}gos`], ["Vol 32 (1935-36)", `UREw_the-harmonist-or-sri-sjjanatoshani-no.-8-sept-1935-to-june-1936${END}gosw`],
  ["Vol 33 (1936)", "in.ernet.dli.2015.92644"], ["Vol 34 (1937)", "in.ernet.dli.2015.92645"], ["General index", "OQCu_the-harmonist-or-sri-sjjanatoshani-general-index-bhakti-siddhanta-sarasvati-goswami"],
];
fs.mkdirSync(DIR, { recursive: true });
const md5 = (file) => { const h = createHash("md5"), fd = fs.openSync(file, "r"), b = Buffer.alloc(1 << 22); let n; while ((n = fs.readSync(fd, b)) > 0) h.update(b.subarray(0, n)); fs.closeSync(fd); return h.digest("hex"); };
let bad = 0;
for (const [name, id] of ITEMS) {
  const files = (await (await fetch(`https://archive.org/metadata/${id}`)).json()).files ?? [];
  for (const [ext, f] of [[".txt", files.find((x) => x.name.endsWith("_djvu.txt"))], [".pdf", files.find((x) => x.name.endsWith(".pdf") && !x.name.endsWith("_text.pdf"))]]) {
    const to = path.join(DIR, `The Harmonist ${name}${ext}`);
    if (!f) { console.log(`✗ ${name}${ext}: no está`); bad++; continue; }
    for (let k = 0; k < 6 && !(fs.existsSync(to) && fs.statSync(to).size === Number(f.size)); k++) spawnSync("curl", ["-sL", "-C", "-", "--limit-rate", "6M", "--retry", "3", "-o", to, `https://archive.org/download/${id}/${encodeURIComponent(f.name)}`]);
    const ok = fs.existsSync(to) && md5(to) === f.md5;
    if (!ok) bad++;
    console.log(`${ok ? "✓" : "✗"} ${path.basename(to)} · ${(Number(f.size) / 1e6).toFixed(0)} MB`);
  }
}
console.log(bad ? `${bad} mal` : "todos, y bien");
