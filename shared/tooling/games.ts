// The games of shared/games/ (shared/games/types.ts) for a theme's build: each one's folder, data
// and English names, in the order every list of games is in (home.order; games without a home
// tile last, then by id). Raw lists them in its nav and footer from this; explore reads more of
// each (themes/explore/tooling/extensions/games.ts) but orders them the same.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { Game } from "../games/types.ts";

/** shared/games/, absolute */
export const GAMES = fileURLToPath(new URL("../games/", import.meta.url));

export interface GameFolder {
  id: string;
  /** its folder, absolute */
  dir: string;
  game: Game;
  /** English: games.<id> and games.<id>Short of i18n/en.json */
  name: string;
  short: string;
}

/** sorts a list of games, in place, into the order every list of them is in; `game` gives an
 *  item's data */
export function inListOrder<T extends { id: string }>(items: T[], game: (item: T) => Game): T[] {
  const order = (item: T) => game(item).home || { order: Number.POSITIVE_INFINITY };
  return items.sort((a, b) => order(a).order - order(b).order || (a.id < b.id ? -1 : 1));
}

/** every game, in list order; throws on a folder without its data or names */
export async function readGames(): Promise<GameFolder[]> {
  const ids = readdirSync(GAMES).filter((id) => existsSync(join(GAMES, id, "game.ts")));
  const games = await Promise.all(
    ids.map(async (id) => {
      const dir = join(GAMES, id);
      const file = join(dir, "game.ts");
      // the modification time in the URL: a rebuild in the same process reads an edited file anew
      const url = `${pathToFileURL(file).href}?${statSync(file).mtimeMs}`;
      const game: Game = (await import(url)).default;
      if (!game || typeof game !== "object") {
        throw new Error(`shared/games/${id}/game.ts: no default export`);
      }
      const en = JSON.parse(readFileSync(join(dir, "i18n/en.json"), "utf8")).games ?? {};
      const text = (key: string) => {
        if (typeof en[key] === "string" && en[key]) {
          return en[key] as string;
        }
        throw new Error(`shared/games/${id}/i18n/en.json: no games.${key}`);
      };
      return { id, dir, game, name: text(id), short: text(`${id}Short`) };
    }),
  );
  if (games.filter((g) => g.game.main).length !== 1) {
    throw new Error("shared/games: exactly one game is the main one");
  }
  return inListOrder(games, (folder) => folder.game);
}
