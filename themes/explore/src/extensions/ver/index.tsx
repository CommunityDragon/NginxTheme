// Version cache (cd.ver) behind the [data-ver] pills and the patch crumb: "<game>/<channel>" ->
// the version, read as each game's manifest says (contributes.game.version: a JSON file under the
// channel, its fields tried in turn, else the newest version folder of /json/<game>/).
// Loaded on idle only when the cache is older than 6 hours or lacks the page's game (see meta.ts).
// The setup reads every channel's version at once, writes the cache and, when a version changed,
// fills the pills and the crumbs again and tells the details panel.
import GAMES from "virtual:cd-games-ver";
import { defineExtension } from "../../api";
import { sendEvent, VERSIONS_EVENT } from "../../lib/events";
import { serviceUrl } from "../../lib/service-url";
import type manifest from "./manifest";

/** a version folder's name ("7.11.16") */
const VERSION_FOLDER = /^\d+(\.\d+)+$/;

/** a game's [game, channels, JSON under /<game>/<channel>/, [field, regex][] tried in turn, newest
 *  version folder as the fallback (1)] */
type GameRow = (typeof GAMES)[number];
/** cd.ver: "<game>/<channel>" -> the version, and when it was written (at) */
type VersionCache = Record<string, string | number>;

/** refreshes cd.ver from every game's channels */
export default defineExtension<typeof manifest>(async ({ CD, signal }) => {
  const cached = storedVersions(CD);
  const pairs = await Promise.all(
    GAMES.flatMap((row) => row[1].map((channel) => channelVersion(row, channel, cached))),
  );

  CD.setStored("cd.ver", JSON.stringify(versionCache(pairs)));
  const hasChanged = pairs.some(([cacheKey, version]) => version && version !== cached[cacheKey]);
  if (hasChanged && !signal.aborted) {
    CD.fillVersions();
    if (document.getElementById("crumbs")) {
      CD.fillCrumbs();
    }
    sendEvent(VERSIONS_EVENT);
  }
});

/** the cache as stored; empty when it is missing or unreadable */
function storedVersions(CD: CDGlobal): VersionCache {
  try {
    return JSON.parse(CD.getStored("cd.ver") || "{}");
  } catch {
    return {};
  }
}

/** [cache key, version] for a game's channel; the cached version when its JSON fails to load */
function channelVersion(row: GameRow, channel: string, cached: VersionCache) {
  const [game, , url] = row;
  const cacheKey = `${game}/${channel}`;
  return fetch(`/${cacheKey}/${url}`)
    .then((response) => response.json())
    .then((json) => versionIn(json, row))
    .then((version) => [cacheKey, version] as const)
    .catch(() => [cacheKey, String(cached[cacheKey] || "")] as const);
}

/** the first of the game's fields that holds a version, else its newest version folder when the
 *  game asks for it, else "" */
function versionIn(json: unknown, [game, , , fields, newestFallback]: GameRow) {
  for (const [field, pattern] of fields) {
    const value = readField(json, field, pattern);
    if (value) {
      return value;
    }
  }
  return newestFallback ? newestVersion(game) : "";
}

/** a field ("meta.pin") of the JSON, through the regex: its group 1, else the match, "-" read as "." */
function readField(json: unknown, field: string, pattern?: RegExp) {
  let value = json;
  for (const part of field.split(".")) {
    value = value && typeof value === "object" ? (value as Record<string, unknown>)[part] : "";
  }
  if (typeof value !== "string") {
    return "";
  }
  if (!pattern) {
    return value;
  }

  const match = pattern.exec(value);
  return match ? (match[1] ?? match[0]).replace(/-/g, ".") : "";
}

/** a game's newest version folder (/json/lor/ -> "7.11.16"), for a game whose JSON lacks it */
function newestVersion(game: string) {
  return fetch(serviceUrl("json", `/${game}/`))
    .then((response) => response.json())
    .then(
      (entries: { name: string; type: string }[]) =>
        entries
          .filter((entry) => entry.type === "directory" && VERSION_FOLDER.test(entry.name))
          .map((entry) => entry.name)
          .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
          .pop() || "",
    );
}

/** the new cache: when it was written, and every version read */
function versionCache(pairs: (readonly [string, string])[]) {
  const next: VersionCache = { at: Date.now() };
  for (const [cacheKey, version] of pairs) {
    if (version) {
      next[cacheKey] = version;
    }
  }
  return next;
}
