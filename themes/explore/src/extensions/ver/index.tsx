// Version cache (cd.ver) behind the [data-ver] pills and the patch crumb: "<game>/<channel>" ->
// the version, read as each game's manifest says (contributes.game.version: a JSON file under the
// channel, its fields tried in turn, else the newest version folder of /json/<game>/).
// Loaded on idle only when the cache is older than 6 hours or lacks the page's game (see meta.ts).
import GAMES from "virtual:cd-games-ver";
import type { Ctx } from "../../core/ext/api";

// a game's newest version folder: /json/lor/ -> "7.11.16"
const newest = (g: string) =>
  fetch(`/json/${g}/`)
    .then((x) => x.json())
    .then(
      (es: { name: string; type: string }[]) =>
        es
          .filter((e) => e.type === "directory" && /^\d+(\.\d+)+$/.test(e.name))
          .map((e) => e.name)
          .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
          .pop() || "",
    );
// a field ("meta.pin") of the JSON, through the regex: its group 1, else the match, "-" read as "."
const read = (j: unknown, field: string, re?: RegExp) => {
  let v = j;
  for (const k of field.split("."))
    v = v && typeof v === "object" ? (v as Record<string, unknown>)[k] : "";
  if (typeof v !== "string") return "";
  if (!re) return v;
  const m = re.exec(v);
  return m ? (m[1] ?? m[0]).replace(/-/g, ".") : "";
};

export default async function mount({ CD }: Ctx) {
  let ver: Record<string, string | number> = {};
  try {
    ver = JSON.parse(CD.getStored("cd.ver") || "{}");
  } catch {}
  const pairs = await Promise.all(
    GAMES.flatMap(([g, chs, url, fields, nw]) =>
      chs.map((ch) => {
        const c = `${g}/${ch}`;
        return fetch(`/${c}/${url}`)
          .then((x) => x.json())
          .then((j) => {
            for (const [f, re] of fields) {
              const v = read(j, f, re);
              if (v) return v;
            }
            return nw ? newest(g) : "";
          })
          .then((v) => [c, v] as const)
          .catch(() => [c, String(ver[c] || "")] as const);
      }),
    ),
  );
  const next: Record<string, string | number> = { at: Date.now() };
  for (const [c, v] of pairs) if (v) next[c] = v;
  CD.setStored("cd.ver", JSON.stringify(next));
  if (pairs.some(([c, v]) => v && v !== ver[c])) {
    CD.fillVersions();
    if (document.getElementById("crumbs")) CD.fillCrumbs();
  }
}
