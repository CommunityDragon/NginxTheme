// URLs of the game-data views (champion, runes, emblem, tftplan): the patch's plugin data, its
// exported game files and the folder's plain listing.
import { type Side, smallPicture } from "./small-picture.ts";

/** patch of the page, League's latest outside one */
export const patchOrLatest = (patch: string) => patch || "lol/latest";

/** plugin game data root (the "default" locale holds every asset) */
export const gameDataRoot = (patch: string) =>
  `/${patchOrLatest(patch)}/plugins/rcp-be-lol-game-data/global/default/`;

const LOL_GAME_DATA_ASSETS = "/lol-game-data/assets/";

/** "/lol-game-data/assets/<path>" -> <gameDataRoot>/<lowercased path>, as documented in
 *  CommunityDragon's assets.md */
export function lolGameDataUrl(patch: string, path?: string | null) {
  if (!path) {
    return "";
  }
  if (!path.startsWith(LOL_GAME_DATA_ASSETS)) {
    return path;
  }
  return gameDataRoot(patch) + path.slice(LOL_GAME_DATA_ASSETS.length).toLowerCase();
}

/** the same for a picture that is shown small */
export function smallClientPicture(patch: string, path: string | null | undefined, side: Side) {
  const url = lolGameDataUrl(patch, path);
  return smallPicture(url, side) || url;
}

/** game path from TFT data -> its exported PNG: under /<patch>/ in TFT's own export
 *  ("tft/plugins/.../x.png"), under /<patch>/game/ in League's ("ASSETS/.../x.tex") */
export function gameUrl(patch: string, path: string) {
  const root = patchOrLatest(patch);
  const image = path.toLowerCase().replace(/\.(tex|dds)$/, ".png");
  return root.startsWith("tft/") ? `/${root}/${image}` : `/${root}/game/${image}`;
}

/** the folder's plain listing, without any view */
export function plainListingUrl() {
  const { pathname, gameRoot } = window.CD;
  const folder = gameRoot && pathname === `/${gameRoot}/` ? `/${gameRoot}/latest/` : pathname;
  return `${folder}?view=files`;
}
