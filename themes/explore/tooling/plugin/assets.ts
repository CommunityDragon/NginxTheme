// The images: v5/<name>.<hash>.<ext>, and the map from name to URL that the shell and boot use.
// Explore's own (src/assets/img/), the brand images both themes use (shared/brand/) and the games'.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, extname, join } from "node:path";
import type { G } from "../extensions/games";
import { BASE, hash6, SRC } from "./common";

const IMG_DIRS = [join(SRC, "assets/img"), join(SRC, "../../../shared/brand")];

/** a game's art, badge and tile are art-<id>, badge-<id>, tile-<id> */
export function emitImages(
  ctx: {
    emitFile(f: { type: "asset"; fileName: string; source: Buffer }): unknown;
  },
  gs: G[],
) {
  const img: Record<string, string> = {};
  const emit = (name: string, file: string) => {
    const buf = readFileSync(file);
    const fileName = `v5/${name}.${hash6(buf)}${extname(file)}`;
    ctx.emitFile({ type: "asset", fileName, source: buf });
    img[name] = BASE + fileName;
  };
  for (const dir of IMG_DIRS)
    for (const f of readdirSync(dir)) {
      const name = basename(f, extname(f));
      if (img[name]) throw new Error(`two images called ${name}: ${f} in ${dir}`);
      emit(name, join(dir, f));
    }
  for (const g of gs)
    for (const k of ["art", "badge", "tile"]) {
      const f = join(g.dir, `${k}.webp`);
      if (existsSync(f)) emit(`${k}-${g.id}`, f);
    }
  return img;
}
