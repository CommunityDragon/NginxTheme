// seo.ts's fixed data: the site, and the views' titles and descriptions (English, as in en.json).
export const ORIGIN = "https://explore.communitydragon.org";
export const SITE = "CommunityDragon";
/** the tools are the same for every game; the other views are about one game's data */
export const TOOL = new Set(["bin", "cdn", "docs"]);
/** view -> [title key, title]; its description is seo.v.<view> (DESC) */
export const VIEW: Record<string, [string, string]> = {
  bin: ["tools.bin", "BIN viewer"],
  cdn: ["seo.cdn", "CDN links"],
  docs: ["tools.docs", "Docs"],
  champion: ["seo.champion", "Champions"],
  runes: ["seo.runes", "Runes"],
  emblem: ["seo.emblem", "Emblems"],
  tftplan: ["seo.tftplan", "TFT set data"],
};
export const DESC: Record<string, string> = {
  "seo.v.bin": "Read League's .bin property files in the browser and jump to the assets they use.",
  "seo.v.cdn": "Short, stable URLs for champion art, icons and game data.",
  "seo.v.docs":
    "How raw game files are organised: folders, patches, hashed names and how to link to them.",
  "seo.v.champion": "Every champion's abilities, stats and art, read straight from the game data.",
  "seo.v.runes": "Every rune with its icon and description, read straight from the game data.",
  "seo.v.emblem": "Every emblem icon in this folder, ready to preview and link.",
  "seo.v.tftplan": "Teamfight Tactics champions, traits and items from the game data.",
};
