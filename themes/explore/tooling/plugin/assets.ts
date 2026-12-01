// The images: v5/<name>.<hash>.<ext>, and the map from name to URL that the shell and boot use.
// Explore's own (src/assets/img/), the brand images both themes use (shared/brand/) and the games'.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, extname, join } from "node:path";
import type { BuildGame } from "../extensions/games";
import { BASE, hash6, SOURCE_DIR } from "./common";

const IMAGE_FOLDERS = [join(SOURCE_DIR, "assets/img"), join(SOURCE_DIR, "../../../shared/brand")];

/** a game's art, badge and tile are art-<id>, badge-<id>, tile-<id> */
export function emitImages(
  ctx: {
    emitFile(asset: { type: "asset"; fileName: string; source: Buffer }): unknown;
  },
  games: BuildGame[],
) {
  const imageUrls: Record<string, string> = {};
  const emit = (name: string, file: string) => {
    const bytes = readFileSync(file);
    const fileName = `v5/${name}.${hash6(bytes)}${extname(file)}`;
    ctx.emitFile({ type: "asset", fileName, source: bytes });
    imageUrls[name] = BASE + fileName;
  };
  for (const dir of IMAGE_FOLDERS) {
    for (const entry of readdirSync(dir)) {
      const name = basename(entry, extname(entry));
      if (imageUrls[name]) {
        throw new Error(`two images called ${name}: ${entry} in ${dir}`);
      }
      emit(name, join(dir, entry));
    }
  }
  for (const game of games) {
    for (const kind of ["art", "badge", "tile"]) {
      const file = join(game.dir, `${kind}.webp`);
      if (existsSync(file)) {
        emit(`${kind}-${game.id}`, file);
      }
    }
  }
  return imageUrls;
}
