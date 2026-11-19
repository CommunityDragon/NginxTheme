// Version cache (cd.ver) behind the [data-ver] pills and the patch crumb:
//   lol/latest, lol/pbe   League channels, from /lol/<channel>/content-metadata.json ("16.23")
//   val/latest, ...       other games, the version their export was built from (cdragon/export.json)
// Loaded on idle only when the cache is older than 6 hours (see meta.ts).
import type { IslandCtx } from "../../core/islands";

const CHANNELS = ["lol/latest", "lol/pbe", "val/latest", "tft/latest"];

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
          (j: { version?: string; meta?: { version?: string } }) =>
            [
              c,
              j.meta?.version || /^\d+\.\d+/.exec(j.version || "")?.[0] || "",
            ] as const,
        )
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
