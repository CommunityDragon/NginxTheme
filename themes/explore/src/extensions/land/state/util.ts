// What the digest and the blocks share: nginx's JSON listings, version order, dates, links

/** the document, in a name that minifies */
export const doc = document;

/** an entry of nginx's JSON listing */
export type Entry = { name: string; type: string; mtime: string };
/** a URL's JSON; a failed response rejects with it */
export const fetchJson = <T>(url: string) =>
  fetch(url).then((response) =>
    response.ok ? (response.json() as Promise<T>) : Promise.reject(response),
  );
/** the folders of nginx's JSON listing at a URL */
export const listFolders = (url: string) =>
  fetchJson<Entry[]>(url).then((entries) => entries.filter((entry) => entry.type === "directory"));

/** version order, any number of parts: 16.23 > 16.9, 13.10.00.5893614 > 13.9.1 */
export const compareVersions = (a: string, b: string) => {
  const aParts = a.split(".").map(Number);
  const bParts = b.split(".").map(Number);
  for (let i = 0; i < Math.max(aParts.length, bParts.length); i++) {
    const diff = (aParts[i] || 0) - (bParts[i] || 0);
    if (diff) return diff;
  }
  return 0;
};
/** a version's major number */
export const majorOf = (version: string) => +version.split(".")[0];
/** a game's export folders, newest first */
export const versionFolders = (entries: Entry[]) =>
  entries
    .filter((entry) => /^\d+(\.\d+)+$/.test(entry.name))
    .map((entry) => [entry.name, Date.parse(entry.mtime)] as [string, number])
    .sort((a, b) => compareVersions(b[0], a[0]));

/** "12 minutes ago", "3 hours ago", "Yesterday", then "18 Nov" ("11 Jan 2025" in another year) */
export function when(time: number, lang: string): string {
  const ago = Date.now() - time;
  const relative = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  if (ago < 36e5) return relative.format(-Math.max(1, Math.round(ago / 6e4)), "minute");
  if (ago < 864e5) return relative.format(-Math.round(ago / 36e5), "hour");
  if (ago < 2 * 864e5) return relative.format(-1, "day");
  const options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  if (new Date(time).getFullYear() !== new Date().getFullYear()) options.year = "numeric";
  // en-GB's September is "Sept", one letter longer than every other month
  return new Date(time)
    .toLocaleDateString(lang === "en" ? "en-GB" : lang, options)
    .replace(/\bSept\b(?!\.)/, "Sep");
}
/** the text with its first letter in capitals */
export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** a file opens in its folder with the details panel on it; a folder opens itself */
export const openHref = (path: string) => {
  const cut = path.lastIndexOf("/") + 1;
  return path.endsWith("/") ? path : `${path.slice(0, cut)}#f=${path.slice(cut)}`;
};
/** n placeholders (a list of bars, A2-n7) */
export const bars = (count: number, bar: (i: number) => preact.JSX.Element) =>
  Array.from({ length: count }, (_, i) => bar(i));
