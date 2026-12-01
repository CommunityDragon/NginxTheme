// The games' virtual modules (games.ts re-exports them; tooling/plugin/virtual.ts serves them).
import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { BuildGame } from "./games.ts";
import { escapeRegex, regexLiteral, toSource } from "./literals.ts";

/** virtual:cd-games-views: a regex matching a folder that opens a path view, as its URL path
 *  (/<game>/<channel>/<path>/), for search's file links; never matches when no game has views */
export function viewsModule(games: BuildGame[]) {
  const gamePatterns = games
    .filter((game) => game.views?.length)
    .map(
      (game) =>
        `${escapeRegex(game.id)}/[^/]+/(?:${(game.views || []).map((view) => view.path.slice(1, -1)).join("|")})`,
    );
  return `export default ${gamePatterns.length ? regexLiteral(`^/(?:${gamePatterns.join("|")})$`) : "/$^/"};`;
}

/** virtual:cd-games-names: English names, for the tab titles and Settings */
export const namesModule = (games: BuildGame[]) =>
  `export default ${toSource(Object.fromEntries(games.map((game) => [game.id, game.name])))};`;

/** virtual:cd-games-ver: [game, channels, url, [field, regex?][], newest (0|1)][] */
export function verModule(games: BuildGame[]) {
  // a read list several games share is written once (the minifier keeps each regex literal)
  const readLists: string[] = [];
  const rows = games.map((game) => {
    const readList = `[${game.version.read
      .map(
        (entry) =>
          `[${toSource(entry.field)}${entry.regex ? `,${regexLiteral(entry.regex)}` : ""}]`,
      )
      .join(",")}]`;
    if (!readLists.includes(readList)) {
      readLists.push(readList);
    }
    return `[${toSource(game.id)},${toSource(game.channels)},${toSource(game.version.url)},r${readLists.indexOf(readList)},${game.version.newest ? 1 : 0}]`;
  });
  return `${readLists.map((list, i) => `const r${i}=${list};`).join("")}export default [${rows.join(",")}];`;
}

/** virtual:cd-games-land: MAIN, OTHER (in home order) and {game: {cards: {channel: [card art URL,
 *  position]}, popular, ...}}, the landing's per-game data (types.d.ts) */
export function landModule(games: BuildGame[]) {
  const imports: string[] = [];
  const entries = games.map((game) => {
    const cards: string[] = [];
    for (const file of readdirSync(game.dir).sort()) {
      const match = /^card(?:-([a-z]+))?\.webp$/.exec(file);
      if (!match) {
        continue;
      }
      const channel = match[1] || "latest";
      imports.push(`import c${imports.length} from ${toSource(join(game.dir, file))};`);
      cards.push(
        `${toSource(channel)}:[c${imports.length - 1},${toSource(game.cards?.[channel] || "50% 50%")}]`,
      );
    }
    const version = game.version;
    const ghost = game.home ? game.home.ghost : undefined;
    const exported = ghost?.export;
    // what is left out takes the landing's default (api.ts Game)
    const fields = [
      `cards:{${cards.join(",")}}`,
      `popular:${toSource(game.popular)}`,
      `color:${toSource(game.color)}`,
      version.patch && `patchPattern:${regexLiteral(version.patch)}`,
      version.build && `buildPattern:${regexLiteral(version.build)}`,
      version.dated && `dated:${toSource(version.dated)}`,
      version.shape && `shape:${toSource(version.shape)}`,
      version.empty && "empty:1",
      ghost?.version && `ghostVersion:${toSource(ghost.version)}`,
      exported &&
        `ghostExport:${toSource({ files: exported.files, bytes: exported.bytes, images: exported.images, took: exported.took, build: exported.build })}`,
    ];
    return `${toSource(game.id)}:{${fields.filter(Boolean).join(",")}}`;
  });
  const main = toSource(games.find((game) => game.main)?.id);
  const other = toSource(games.filter((game) => !game.main).map((game) => game.id));
  return `${imports.join("")}export const MAIN=${main};export const OTHER=${other};export default {${entries.join(",")}};`;
}
