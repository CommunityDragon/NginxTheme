// The versions of a game, from the listing nginx writes of its folder.
import { askService } from "./service.ts";
import { serviceUrl } from "./service-url.ts";

const NUMBERED = /^\d+(?:\.\d+)+$/;
export const TEST_SERVER = "pbe";

/** 16.10 comes after 16.9 */
export const byVersion = new Intl.Collator("en", { numeric: true }).compare;

/** a version's folder */
export interface VersionFolder {
  name: string;
  /** when it was last written, as nginx has it */
  mtime: string;
}

/** the game's versions, newest first, after its test server if it has one. The number that only the test
 *  server has so far is the same folder, and is left out */
export async function versionFoldersOf(
  game: string,
  signal: AbortSignal,
): Promise<VersionFolder[]> {
  const folders = await askService<VersionFolder[]>(serviceUrl("json", `/${game}/`), signal);
  const timeOf = (name: string) => folders.find((folder) => folder.name === name)?.mtime;
  const testTime = timeOf(TEST_SERVER) === timeOf("latest") ? undefined : timeOf(TEST_SERVER);
  const numbered = folders
    .filter(({ name, mtime }) => NUMBERED.test(name) && mtime !== testTime)
    .sort((a, b) => byVersion(b.name, a.name));
  return [...folders.filter(({ name }) => name === TEST_SERVER), ...numbered];
}

/** their names */
export const versionsOf = async (game: string, signal: AbortSignal) =>
  (await versionFoldersOf(game, signal)).map(({ name }) => name);

/** when the versions came out, which is when their folders were written. A folder that was written
 *  again after the version that follows it says nothing about that: it has no time here */
export function releaseTimes(folders: VersionFolder[]) {
  const times = new Map<string, number>();
  let nextTime = Number.POSITIVE_INFINITY;
  for (const { name, mtime } of folders) {
    const time = Date.parse(mtime);
    if (name !== TEST_SERVER && time < nextTime) {
      times.set(name, time);
      nextTime = time;
    }
  }
  return times;
}

/** the version that `channel` shows: latest is the newest number */
export const versionShown = (versions: string[], channel: string) =>
  channel === "latest" ? (versions.find((name) => name !== TEST_SERVER) ?? "") : channel;

/** the version before one, "" for the oldest */
export const versionBefore = (versions: string[], version: string) =>
  versions.find(
    (name) => name !== TEST_SERVER && (version === TEST_SERVER || byVersion(name, version) < 0),
  ) ?? "";
