// The language of a piece of text, by its commonest little words: the browser cuts the words at the end of a line by the
// rules of the language it is told (24-12-2026: English texts were cut as Spanish, «dra-wing», «fu-ture»).
const ES = new Set("de la que el en y los se del las un por con no una su para es al lo como más pero sus le ya o este sí porque esta entre cuando muy sin sobre también me hasta hay donde quien desde todo nos fue era él ella".split(" "));
const EN = new Set("the of and to in is that it was for on are as with his they at be this from have or by one had not but what all were when we there can an your which their said if will each about how up out them then she so some her would him into has you he my who".split(" "));

/** «es», «en», or «sa» when it is neither (verses in Sanskrit: their words are not cut) */
export function langOf(text: string): "es" | "en" | "sa" {
  let es = 0;
  let en = 0;
  let n = 0;
  for (const m of text.slice(0, 6000).matchAll(/\p{L}[\p{L}\p{M}]*/gu)) {
    const w = m[0].toLowerCase();
    n++;
    if (ES.has(w)) es++;
    if (EN.has(w)) en++;
  }
  const best = Math.max(es, en);
  return best < 2 || best < n * 0.06 ? "sa" : es > en ? "es" : "en";
}
