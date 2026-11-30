// The games' virtual modules (games.ts re-exports them; tooling/plugin/virtual.ts serves them).
import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { G } from "./games.ts";
import { esc, re, S } from "./literals.ts";

/** virtual:cd-games-views: a regex matching a folder that opens a path view, as its URL path
 *  (/<game>/<channel>/<path>/), for search's file links; never matches when no game has views */
export function viewsModule(gs: G[]) {
  const alt = gs
    .filter((g) => g.views?.length)
    .map(
      (g) => `${esc(g.id)}/[^/]+/(?:${(g.views || []).map((v) => v.path.slice(1, -1)).join("|")})`,
    );
  return `export default ${alt.length ? re(`^/(?:${alt.join("|")})$`) : "/$^/"};`;
}

/** virtual:cd-games-seo: English names, for the tab titles */
export const seoModule = (gs: G[]) =>
  `export default ${S(Object.fromEntries(gs.map((g) => [g.id, g.name])))};`;

/** virtual:cd-games-ver: [game, channels, url, [field, regex?][], newest (0|1)][] */
export function verModule(gs: G[]) {
  // a read list several games share is written once (the minifier keeps each regex literal)
  const rs: string[] = [];
  const rows = gs.map((g) => {
    const r = `[${g.version.read
      .map((r) => `[${S(r.field)}${r.regex ? `,${re(r.regex)}` : ""}]`)
      .join(",")}]`;
    if (!rs.includes(r)) rs.push(r);
    return `[${S(g.id)},${S(g.channels)},${S(g.version.url)},r${rs.indexOf(r)},${g.version.newest ? 1 : 0}]`;
  });
  return `${rs.map((r, i) => `const r${i}=${r};`).join("")}export default [${rows.join(",")}];`;
}

/** virtual:cd-games-land: MAIN, OTHER (in home order) and {game: {cards: {channel: [card art URL,
 *  position]}, popular, ...}}, the landing's per-game data (types.d.ts) */
export function landModule(gs: G[]) {
  const imp: string[] = [];
  const o = gs.map((g) => {
    const c: string[] = [];
    for (const f of readdirSync(g.dir).sort()) {
      const m = /^card(?:-([a-z]+))?\.webp$/.exec(f);
      if (!m) continue;
      const ch = m[1] || "latest";
      imp.push(`import c${imp.length} from ${S(join(g.dir, f))};`);
      c.push(`${S(ch)}:[c${imp.length - 1},${S(g.cards?.[ch] || "50% 50%")}]`);
    }
    const v = g.version;
    const gh = g.home ? g.home.ghost : undefined;
    const x = gh?.export;
    // what is left out takes the landing's default (api.ts Game)
    const f = [
      `cards:{${c.join(",")}}`,
      `popular:${S(g.popular)}`,
      `color:${S(g.color)}`,
      v.patch && `patchPattern:${re(v.patch)}`,
      v.build && `buildPattern:${re(v.build)}`,
      v.dated && `dated:${S(v.dated)}`,
      v.shape && `shape:${S(v.shape)}`,
      v.empty && "empty:1",
      gh?.version && `ghostVersion:${S(gh.version)}`,
      x &&
        `ghostExport:${S({ files: x.files, bytes: x.bytes, images: x.images, took: x.took, build: x.build })}`,
    ];
    return `${S(g.id)}:{${f.filter(Boolean).join(",")}}`;
  });
  const main = S(gs.find((g) => g.main)?.id);
  const other = S(gs.filter((g) => !g.main).map((g) => g.id));
  return `${imp.join("")}export const MAIN=${main};export const OTHER=${other};export default {${o.join(",")}};`;
}
