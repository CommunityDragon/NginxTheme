// nginx's JSON listings and the export folders in them: fetched, filtered and in version order
import { fetchWatched } from "../../../lib/fetch-watched.ts";

/** an entry of nginx's JSON listing */
export type Entry = { name: string; type: string; mtime: string };

/** a URL's JSON; a failed response rejects with it */
export const fetchJson = <T>(url: string) =>
  fetchWatched(url).then((response) =>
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
    if (diff) {
      return diff;
    }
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
