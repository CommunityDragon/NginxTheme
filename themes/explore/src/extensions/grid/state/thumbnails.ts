// Card pictures: an image file is its own thumbnail; a champion's skins folder shows each skin's
// splash tile.
import type { Route } from "../../../core/route";
import { kindOf, type Row } from "../../../lib/rows";

/** game data's champion folders, inside a LoL patch */
const CHARACTERS_DIR = "plugins/rcp-be-lol-game-data/global/default/assets/characters/";

/** the cards' pictures in this folder: of(row), failed(src) and the skins' tiles probe */
export function thumbnails(route: Route) {
  const champion = /characters\/([^/]+)\/skins\/$/.exec(route.prefix)?.[1];
  // a champion's skins: the splash tiles are game data's (its skins folder, by the same name); the
  // game's own skins folder (models, no pictures) shows them once game data is found to have the
  // champion, one request for the folder instead of one failing picture per skin
  const tilesFolder = champion && `/${route.patch}/${CHARACTERS_DIR}${champion}/skins/`;
  let showTiles = !!tilesFolder && route.prefix.startsWith(CHARACTERS_DIR);
  // thumbnails that failed (chroma-only skin folders have no splash tile): icon from then on
  const failedPictures = new Set<string>();
  return {
    /** a row's picture, "" for its icon */
    of(row: Row) {
      let src = "";
      if (showTiles && row.dir) {
        const match = /^(base|skin(\d+))$/.exec(row.name);
        if (match)
          src = `${tilesFolder}${row.name}/images/${champion}_splash_tile_${match[2] ? +match[2] : 0}.jpg`;
      } else if (!row.dir && kindOf(row.name) === "image") src = row.href;
      return failedPictures.has(src) ? "" : src;
    },
    /** a picture failed to load */
    failed(src: string) {
      failedPictures.add(src);
    },
    /** in the game's own skins folder: ask game data for the champion, `found` runs if it has it */
    probe(found: () => void) {
      if (tilesFolder && !showTiles)
        fetch(`/json${tilesFolder}`, { method: "HEAD" })
          .then((response) => {
            if (!response.ok) return;
            showTiles = true;
            found();
          })
          .catch(() => {});
    },
  };
}
