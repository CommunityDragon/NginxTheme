// Version cache (cd.ver) behind the [data-ver] pills and the patch crumb: "<game>/<channel>" ->
// the version, read as each game's manifest says (contributes.game.version: a JSON file under the
// channel, its fields tried in turn, else the newest version folder of /json/<game>/).
// Loaded on idle only when the cache is older than 6 hours or lacks the page's game (see meta.ts).
// mount() reads every channel's version at once, writes the cache and, when a version changed,
// fills the pills and the crumbs again.
import GAMES from "virtual:cd-games-ver";
import type { Ctx } from "../../core/ext/api";

// a game's newest version folder (/json/lor/ -> "7.11.16"), for a game whose JSON lacks it
const newestVersion = (game: string) =>
  fetch(`/json/${game}/`)
    .then((response) => response.json())
    .then(
      (entries: { name: string; type: string }[]) =>
        entries
          .filter((entry) => entry.type === "directory" && /^\d+(\.\d+)+$/.test(entry.name))
          .map((entry) => entry.name)
          .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
          .pop() || "",
    );
// a field ("meta.pin") of the JSON, through the regex: its group 1, else the match, "-" read as "."
const readField = (json: unknown, field: string, pattern?: RegExp) => {
  let value = json;
  for (const part of field.split("."))
    value = value && typeof value === "object" ? (value as Record<string, unknown>)[part] : "";
  if (typeof value !== "string") return "";
  if (!pattern) return value;
  const match = pattern.exec(value);
  return match ? (match[1] ?? match[0]).replace(/-/g, ".") : "";
};

/** refreshes cd.ver from every game's channels */
export default async function mount({ CD }: Ctx) {
  let cached: Record<string, string | number> = {};
  try {
    cached = JSON.parse(CD.getStored("cd.ver") || "{}");
  } catch {}
  const pairs = await Promise.all(
    GAMES.flatMap(([game, channels, url, fields, newestFallback]) =>
      channels.map((channel) => {
        const cacheKey = `${game}/${channel}`;
        return fetch(`/${cacheKey}/${url}`)
          .then((response) => response.json())
          .then((json) => {
            for (const [field, pattern] of fields) {
              const value = readField(json, field, pattern);
              if (value) return value;
            }
            return newestFallback ? newestVersion(game) : "";
          })
          .then((version) => [cacheKey, version] as const)
          .catch(() => [cacheKey, String(cached[cacheKey] || "")] as const);
      }),
    ),
  );
  const next: Record<string, string | number> = { at: Date.now() };
  for (const [cacheKey, version] of pairs) if (version) next[cacheKey] = version;
  CD.setStored("cd.ver", JSON.stringify(next));
  if (pairs.some(([cacheKey, version]) => version && version !== cached[cacheKey])) {
    CD.fillVersions();
    if (document.getElementById("crumbs")) CD.fillCrumbs();
  }
}
