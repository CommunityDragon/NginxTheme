// URLs of the game-data views (champion, runes, emblem, tftplan): the patch's plugin data, its
// exported game files and the folder's plain listing.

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

/** game path from TFT data -> its exported PNG: under /<patch>/ in TFT's own export
 *  ("tft/plugins/.../x.png"), under /<patch>/game/ in League's ("ASSETS/.../x.tex") */
export function gameUrl(patch: string, path: string) {
  const root = patchOrLatest(patch);
  const image = path.toLowerCase().replace(/\.(tex|dds)$/, ".png");
  return root.startsWith("tft/") ? `/${root}/${image}` : `/${root}/game/${image}`;
}

/** the folder's plain listing, without any view */
export const plainListingUrl = () => `${window.CD.pathname}?view=files`;
