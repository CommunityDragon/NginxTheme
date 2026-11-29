// What the digest and the blocks share: nginx's JSON listings, version order, dates, links

export const d = document;

export type Entry = { name: string; type: string; mtime: string };
export const json = <T>(u: string) =>
  fetch(u).then((r) => (r.ok ? (r.json() as Promise<T>) : Promise.reject(r)));
export const dirs = (u: string) =>
  json<Entry[]>(u).then((es) => es.filter((e) => e.type === "directory"));

/** version order, any number of parts: 16.23 > 16.9, 13.10.00.5893614 > 13.9.1 */
export const cmp = (a: string, b: string) => {
  const x = a.split(".").map(Number);
  const y = b.split(".").map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d) return d;
  }
  return 0;
};
export const major = (v: string) => +v.split(".")[0];
/** a game's export folders, newest first */
export const versions = (es: Entry[]) =>
  es
    .filter((e) => /^\d+(\.\d+)+$/.test(e.name))
    .map((e) => [e.name, Date.parse(e.mtime)] as [string, number])
    .sort((a, b) => cmp(b[0], a[0]));

// "12 minutes ago", "3 hours ago", "Yesterday", then "18 Nov" ("11 Jan 2025" in another year)
export function when(ts: number, lang: string): string {
  const ago = Date.now() - ts;
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  if (ago < 36e5) return rtf.format(-Math.max(1, Math.round(ago / 6e4)), "minute");
  if (ago < 864e5) return rtf.format(-Math.round(ago / 36e5), "hour");
  if (ago < 2 * 864e5) return rtf.format(-1, "day");
  const o: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  if (new Date(ts).getFullYear() !== new Date().getFullYear()) o.year = "numeric";
  // en-GB's September is "Sept", one letter longer than every other month
  return new Date(ts)
    .toLocaleDateString(lang === "en" ? "en-GB" : lang, o)
    .replace(/\bSept\b(?!\.)/, "Sep");
}
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** a file opens in its folder with the details panel on it; a folder opens itself */
export const open = (p: string) => {
  const i = p.lastIndexOf("/") + 1;
  return p.endsWith("/") ? p : `${p.slice(0, i)}#f=${p.slice(i)}`;
};
/** n placeholders (a list of bars, A2-n7) */
export const bars = (n: number, el: (i: number) => preact.JSX.Element) =>
  Array.from({ length: n }, (_, i) => el(i));
