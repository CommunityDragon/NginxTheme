// URLs of the game-data views (champion, runes, emblem, tftplan): the patch's plugin data, its
// exported game files and the folder's plain listing.

/** patch of the page, League's latest outside one */
export const patchOrLatest = (patch: string) => patch || "lol/latest";
/** plugin game data root (the "default" locale holds every asset) */
export const gameDataRoot = (patch: string) =>
  `/${patchOrLatest(patch)}/plugins/rcp-be-lol-game-data/global/default/`;
/** "/lol-game-data/assets/<path>" -> <gameDataRoot>/<lowercased path>, as documented in
 *  CommunityDragon's assets.md */
export const lolGameDataUrl = (patch: string, path?: string | null) =>
  !path
    ? ""
    : path.startsWith("/lol-game-data/assets/")
      ? gameDataRoot(patch) + path.slice(22).toLowerCase()
      : path;
/** game path from TFT data ("ASSETS/.../x.tex") -> exported PNG under /<patch>/game/ */
export const gameUrl = (patch: string, path: string) =>
  `/${patchOrLatest(patch)}/game/${path.toLowerCase().replace(/\.(tex|dds)$/, ".png")}`;
/** the folder's plain listing, without any view */
export const plainListingUrl = () => `${location.pathname}?view=files`;
