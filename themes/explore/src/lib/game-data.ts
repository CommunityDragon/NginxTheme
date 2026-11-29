// URLs of the game-data views (champion, runes, emblem, tftplan): the patch's plugin data, its
// exported game files and the folder's plain listing.

/** patch of the page, League's latest outside one */
export const P = (p: string) => p || "lol/latest";
/** plugin game data root (the "default" locale holds every asset) */
export const GD = (p: string) => `/${P(p)}/plugins/rcp-be-lol-game-data/global/default/`;
/** "/lol-game-data/assets/<path>" -> <GD>/<lowercased path>, as documented in CommunityDragon's assets.md */
export const lgd = (p: string, s?: string | null) =>
  !s ? "" : s.startsWith("/lol-game-data/assets/") ? GD(p) + s.slice(22).toLowerCase() : s;
/** game path from TFT data ("ASSETS/.../x.tex") -> exported PNG under /<patch>/game/ */
export const gameUrl = (p: string, s: string) =>
  `/${P(p)}/game/${s.toLowerCase().replace(/\.(tex|dds)$/, ".png")}`;
/** the folder's plain listing, without any view */
export const plain = () => `${location.pathname}?view=files`;
