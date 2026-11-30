// Card pictures: an image file is its own thumbnail; a champion's skins folder shows each skin's
// splash tile.
import type { Route } from "../../../core/route";
import { kindOf, type Row } from "../../../lib/rows";

/** game data's champion folders, inside a LoL patch */
const GDS = "plugins/rcp-be-lol-game-data/global/default/assets/characters/";

export function thumbnails(route: Route) {
  const skins = /characters\/([^/]+)\/skins\/$/.exec(route.prefix)?.[1];
  // a champion's skins: the splash tiles are game data's (its skins folder, by the same name); the
  // game's own skins folder (models, no pictures) shows them once game data is found to have the
  // champion, one request for the folder instead of one failing picture per skin
  const sk = skins && `/${route.patch}/${GDS}${skins}/skins/`;
  let tiles = !!sk && route.prefix.startsWith(GDS);
  // thumbnails that failed (chroma-only skin folders have no splash tile): icon from then on
  const bad = new Set<string>();
  return {
    /** a row's picture, "" for its icon */
    of(r: Row) {
      let src = "";
      if (tiles && r.dir) {
        const m = /^(base|skin(\d+))$/.exec(r.name);
        if (m) src = `${sk}${r.name}/images/${skins}_splash_tile_${m[2] ? +m[2] : 0}.jpg`;
      } else if (!r.dir && kindOf(r.name) === "image") src = r.href;
      return bad.has(src) ? "" : src;
    },
    /** a picture failed to load */
    failed(src: string) {
      bad.add(src);
    },
    /** in the game's own skins folder: ask game data for the champion, `found` runs if it has it */
    probe(found: () => void) {
      if (sk && !tiles)
        fetch(`/json${sk}`, { method: "HEAD" })
          .then((r) => {
            if (!r.ok) return;
            tiles = true;
            found();
          })
          .catch(() => {});
    },
  };
}
