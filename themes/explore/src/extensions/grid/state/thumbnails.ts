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
  const tiles = champion
    ? { folder: `/${route.patch}/${CHARACTERS_DIR}${champion}/skins/`, champion }
    : null;
  let showTiles = tiles !== null && route.prefix.startsWith(CHARACTERS_DIR);

  // thumbnails that failed (chroma-only skin folders have no splash tile): icon from then on
  const failedPictures = new Set<string>();

  return {
    /** a row's picture, "" for its icon */
    of(row: Row) {
      const src = pictureOf(row, showTiles ? tiles : null);
      return failedPictures.has(src) ? "" : src;
    },
    /** a picture failed to load */
    failed(src: string) {
      failedPictures.add(src);
    },
    /** in the game's own skins folder: ask game data for the champion, `found` runs if it has it */
    probe(found: () => void) {
      if (!tiles || showTiles) {
        return;
      }
      fetch(`/json${tiles.folder}`, { method: "HEAD" })
        .then((response) => {
          if (response.ok) {
            showTiles = true;
            found();
          }
        })
        .catch(() => {});
    },
  };
}

/** a champion's skins folder in game data, where the splash tiles are */
interface SkinTiles {
  folder: string;
  champion: string;
}

/** a row's picture: an image file is its own; a skin folder shows its splash tile while `tiles`
 *  are given; "" for the rest */
function pictureOf(row: Row, tiles: SkinTiles | null) {
  if (row.dir) {
    return tiles ? splashTile(row.name, tiles) : "";
  }
  return kindOf(row.name) === "image" ? row.href : "";
}

/** a skin folder's ("base", "skin12") splash tile, "" for any other folder */
function splashTile(folderName: string, tiles: SkinTiles) {
  const match = /^(base|skin(\d+))$/.exec(folderName);
  if (!match) {
    return "";
  }
  const skinNumber = match[2] ? Number(match[2]) : 0;
  return `${tiles.folder}${folderName}/images/${tiles.champion}_splash_tile_${skinNumber}.jpg`;
}
