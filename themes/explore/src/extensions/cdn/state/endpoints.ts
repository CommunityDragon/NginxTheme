// The endpoints of cdn.communitydragon.org the builder offers, and the sample values it picks from.
// Every pattern here was checked against the live CDN (200 for latest and full versions; pbe is
// not served).

/** the CDN's root */
export const CDN = "https://cdn.communitydragon.org/";
/** the CDN's root for the latest patch */
export const CDN_LATEST = `${CDN}latest/`;
const GAME_DATA_V1 = "latest/plugins/rcp-be-lol-game-data/global/default/v1/";
const SPLASH = `latest/plugins/rcp-be-lol-game-data/global/default/assets/characters/ahri/skins/skin15/images/ahri_splash_`;

/** an endpoint: its group, its URL after {patch}, its MIME label, its preview shape (the
 *  cdn-preview--<word> modifiers) and the same file on raw (for the default values) */
export type Endpoint = [group: string, path: string, mime: string, shape: string, rawPath?: string];

/** the endpoints by name, in the side list's order */
export const ENDPOINTS: Record<string, Endpoint> = {
  square: [
    "champion",
    "champion/{champion}/square",
    "PNG",
    "small checkered",
    `${GAME_DATA_V1}champion-icons/103.png`,
  ],
  tile: [
    "champion",
    "champion/{champion}/tile/skin/{skin}",
    "JPEG",
    "square",
    `${SPLASH}tile_15.jpg`,
  ],
  portrait: ["champion", "champion/{champion}/portrait", "JPEG", "tall"],
  centered: [
    "champion",
    "champion/{champion}/splash-art/centered/skin/{skin}",
    "JPEG",
    "wide",
    `${SPLASH}centered_15.jpg`,
  ],
  splash: [
    "champion",
    "champion/{champion}/splash-art/skin/{skin}",
    "JPEG",
    "wide",
    `${SPLASH}uncentered_15.jpg`,
  ],
  ability: [
    "champion",
    "champion/{champion}/ability-icon/{ability}",
    "PNG",
    "small checkered",
    "latest/game/assets/characters/ahri/hud/icons2d/icons_ahri_q.png",
  ],
  data: ["champion", "champion/{champion}/data", "JSON", "", `${GAME_DATA_V1}champions/103.json`],
  profile: [
    "account",
    "profile-icon/{id}",
    "JPEG",
    "small checkered",
    `${GAME_DATA_V1}profile-icons/29.jpg`,
  ],
};

/** the values the builder starts with */
export const DEFAULTS = {
  patch: "latest",
  champion: "Ahri",
  skin: "15",
  ability: "q",
  id: "29",
};

/** a parameter of the endpoints' URLs */
export type Param = keyof typeof DEFAULTS;
/** a value for every parameter */
export type Values = Record<Param, string>;

/** the sample champions: id, title, roles (from champions/<id>.json); every one has four spells */
export const CHAMPIONS: Record<string, [number, string, string]> = {
  Ahri: [103, "the Nine-Tailed Fox", "mage,assassin"],
  Jinx: [222, "the Loose Cannon", "marksman"],
  Yasuo: [157, "the Unforgiven", "fighter,assassin"],
  Lux: [99, "the Lady of Luminosity", "mage,support"],
  Thresh: [412, "the Chain Warden", "support,tank"],
  Ekko: [245, "the Boy Who Shattered Time", "assassin,mage"],
};

/** the first ten skins of each sample champion (all 200 on the CDN) */
export const SKINS: Record<string, string> = {
  Ahri: "0 1 3 4 5 14 15 27 28 42",
  Jinx: "0 1 2 3 4 12 13 20 29 37",
  Yasuo: "0 1 2 3 9 10 17 18 35 36",
  Lux: "0 1 2 3 4 5 6 7 8 14",
  Thresh: "0 1 2 3 4 5 6 13 14 15",
  Ekko: "0 1 2 3 11 12 19 28 36 45",
};

/** the values each parameter offers (a champion's skins are in SKINS) */
export const OPTIONS: Record<Param, string[]> = {
  patch: ["latest", "16.23.1", "16.22.1"],
  champion: Object.keys(CHAMPIONS),
  skin: [],
  ability: ["p", "q", "w", "e", "r"],
  id: ["29", "588", "4568", "5367", "6"],
};
