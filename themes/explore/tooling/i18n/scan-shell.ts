// i18n-check.ts's shell checks (an .html file, its game lists expanded): a data-i element's text,
// data-ia attribute values and the hero's data-* copies against en.json.
import { ent } from "./source-text.ts";

/** `want`: report the text `got` that key `k` has at `where` when it is not en.json's */
export function scanShell(
  s: string,
  rel: string,
  en: Record<string, string>,
  want: (where: string, k: string, got: string) => void,
) {
  // shell: <el data-i=key>English</el> (text-only elements), data-ia attributes, hero copies
  // and a sentence around an element, <p data-i=k>… <a data-p=link …>…</a> …</p>, whose
  // en.json string has {link} where the element goes (boot/i18n.ts translateElement())
  const pEl = /<(\w+)\b[^>]*\bdata-p=("?)(\w+)\2[^>]*>[^<]*<\/\1>/g;
  for (const m of s.matchAll(
    /<(\w+)\b([^>]*)>((?:[^<]*<(\w+)\b[^>]*\bdata-p=[^>]*>[^<]*<\/\4>)*[^<]*)<\/\1>/g,
  )) {
    const k = /\bdata-i=("?)([\w.-]+)\1/.exec(m[2])?.[2];
    if (k) want(`${rel} data-i`, k, ent(m[3].replace(pEl, "{$3}").replace(/\s+/g, " ").trim()));
  }
  for (const m of s.matchAll(/<\w+\b[^>]*>/g)) {
    const tag = m[0];
    const attr = (n: string) => new RegExp(`\\s${n}=(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`).exec(tag);
    const ia = attr("data-ia");
    if (ia)
      for (const p of (ia[1] ?? ia[2] ?? ia[3]).split(";")) {
        const [at, k] = p.split(":");
        const v = attr(at);
        if (v) want(`${rel} data-ia`, k, ent(v[1] ?? v[2] ?? v[3]));
      }
    const id = attr("id")?.slice(1).find(Boolean);
    // data-<game> is the game's copy, data-v<view> a tool view's (vbin, vcdn, vdocs)
    const g = (n: string) => `games.${n}` in en;
    const map: ((n: string) => string) | null =
      id === "heroH1"
        ? (n: string) => (g(n) ? `games.${n}` : `tools.${n.slice(1)}`)
        : id === "heroP"
          ? (n: string) => (g(n) || n === "hub" ? `hero.${n}` : `views.${n.slice(1)}`)
          : id === "nfacts" || id === "erracts"
            ? (n: string) => `${id === "nfacts" ? "nf" : "err"}.${n}`
            : null;
    if (map)
      for (const a of tag.matchAll(/\sdata-([\w-]+)=(?:"([^"]*)"|([^\s>]+))/g))
        if (!/^(i|ia)$/.test(a[1]))
          want(`${rel} #${id} data-${a[1]}`, map(a[1]), ent(a[2] ?? a[3]));
  }
}
