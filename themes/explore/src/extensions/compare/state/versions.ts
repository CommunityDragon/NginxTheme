// The versions of a game, from the listing nginx writes of its folder.
import { askService } from "../../../lib/service";
import { serviceUrl } from "../../../lib/service-url";

const NUMBERED = /^\d+(?:\.\d+)+$/;
const TEST_SERVER = "pbe";

/** 16.10 comes after 16.9 */
const byVersion = new Intl.Collator("en", { numeric: true }).compare;

/** the game's versions, newest first, after its test server if it has one */
export async function versionsOf(game: string, signal: AbortSignal): Promise<string[]> {
  const folders = await askService<{ name: string; type: string }[]>(
    serviceUrl("json", `/${game}/`),
    signal,
  );
  const names = folders.map(({ name }) => name);
  const numbered = names.filter((name) => NUMBERED.test(name)).sort((a, b) => byVersion(b, a));
  return names.includes(TEST_SERVER) ? [TEST_SERVER, ...numbered] : numbered;
}

/** the version that `channel` shows: latest is the newest number */
export const versionShown = (versions: string[], channel: string) =>
  channel === "latest" ? (versions.find((name) => name !== TEST_SERVER) ?? "") : channel;

/** the version before one, "" for the oldest */
export const versionBefore = (versions: string[], version: string) =>
  versions[versions.indexOf(version) + 1] ?? "";
