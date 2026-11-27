// Version cache (cd.ver) behind the [data-ver] pills and the patch crumb:
//   lol/latest, lol/pbe   League channels, from /lol/<channel>/content-metadata.json ("16.23")
//   val/latest, ...       other games, the version their export was built from (cdragon/export.json);
//                         LoR's carries none: the newest version folder of its root (/json/lor/)
// Loaded on idle only when the cache is older than 6 hours or lacks the page's game (see meta.ts).
import type { IslandCtx } from "../../core/islands";

const CHANNELS = [
  "lol/latest",
  "lol/pbe",
  "val/latest",
  "tft/latest",
  "2xko/latest",
  "lor/latest",
];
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

export default async function mount({ CD }: IslandCtx) {
  let ver: Record<string, string | number> = {};
  try {
    ver = JSON.parse(CD.get("cd.ver") || "{}");
  } catch {}
  const pairs = await Promise.all(
    CHANNELS.map((c) =>
      fetch(
        `/${c}/${c.startsWith("lol/") ? "content-metadata" : "cdragon/export"}.json`,
      )
        .then((x) => x.json())
        .then(
          (j: {
            version?: string;
            meta?: { version?: string; pin?: string };
          }) =>
            j.meta?.version ||
            // TFT and 2XKO exports carry the version only in the pin id
            // (tft-live-windows-rls-18.7.0-…, 2xko-live-windows-rls-patch-1-3-3-…)
            /-rls-(?:patch-)?(\d+(?:[.-]\d+)+?)-\d{5,}-/
              .exec(j.meta?.pin || "")?.[1]
              ?.replace(/-/g, ".") ||
            /^\d+\.\d+/.exec(j.version || "")?.[0] ||
            "",
        )
        .then((v) => v || (c.startsWith("lol/") ? "" : newest(c.split("/")[0])))
        .then((v) => [c, v] as const)
        .catch(() => [c, String(ver[c] || "")] as const),
    ),
  );
  const next: Record<string, string | number> = { at: Date.now() };
  for (const [c, v] of pairs) if (v) next[c] = v;
  CD.set("cd.ver", JSON.stringify(next));
  if (pairs.some(([c, v]) => v && v !== ver[c])) {
    CD.v();
    if (document.getElementById("crumbs")) CD.c();
  }
}
