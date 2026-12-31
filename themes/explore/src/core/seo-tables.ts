// seo.ts's fixed data: the site, and the views' titles and descriptions (English, as in en.json).
/** where each edition is at home, for canonical URLs and breadcrumbs */
export const ORIGINS = {
  global: "https://explore.communitydragon.org",
  cn: "https://explore.communitydragon.cn",
};

/** the site's name in titles and structured data */
export const SITE_NAME = "CommunityDragon";
/** the tools are the same for every game; the other views are about one game's data */
export const TOOL_VIEWS = new Set(["bin", "docs", "find", "inside", "sounds", "extensions", "ext"]);

/** view -> [title key, title]; its description is seo.v.<view> (VIEW_DESCRIPTIONS) */
export const VIEW_TITLES: Record<string, [string, string]> = {
  bin: ["tools.bin", "BIN viewer"],
  cdn: ["seo.cdn", "Short links (CDN)"],
  docs: ["tools.docs", "Docs"],
  find: ["tools.find", "Find a picture"],
  inside: ["tools.inside", "Search inside files"],
  sounds: ["tools.sounds", "Voice lines"],
  changes: ["tools.changes", "What changed"],
  numbers: ["tools.numbers", "Champions and items"],
  skins: ["tools.skins", "League skins"],
  tftset: ["tools.tftset", "TFT champions and traits"],
  collection: ["tools.collection", "TFT collection"],
  interface: ["tools.interface", "Game interface"],
  models: ["seo.models", "3D models"],
  cards: ["tools.cards", "Runeterra cards"],
  fighters: ["tools.fighters", "2XKO fighters"],
  agents: ["tools.agents", "VALORANT agents and skins"],
  compare: ["tools.compare", "Compare patches"],
  model: ["tools.model", "3D viewer"],
  map: ["tools.map", "3D maps"],
  extensions: ["tools.extensions", "Extensions"],
  ext: ["tools.ext", "Extension"],
  champion: ["seo.champion", "Champions"],
  runes: ["seo.runes", "Runes"],
  emblem: ["seo.emblem", "Emblems"],
  tftplan: ["seo.tftplan", "TFT set data"],
};

/** <game>/<view> -> the title, key and English, of a view that has more than that in this game */
export const GAME_VIEW_TITLES: Record<string, [string, string]> = {
  "val/sounds": ["tools.sounds_val", "Sounds"],
  "tft/sounds": ["tools.sounds_tft", "Sounds"],
  "lor/sounds": ["tools.sounds_lor", "Sounds"],
};

/** <game>/<view> -> the description, key and English, of a view that has other things in that game */
export const GAME_VIEW_DESCRIPTIONS: Record<string, [string, string]> = {
  "val/changes": [
    "views.changes_val",
    "What each patch changed: agents, skins and everything new.",
  ],
  "2xko/changes": [
    "views.changes_2xko",
    "What each patch changed: fighters, skins and everything new.",
  ],
  "lor/changes": [
    "views.changes_lor",
    "What each patch changed: cards, champions and everything new.",
  ],
  "val/sounds": [
    "views.sounds_val",
    "Play and download voices, music and the sounds of weapon skins, abilities and maps.",
  ],
  "2xko/sounds": [
    "views.sounds_2xko",
    "Every fighter's voice lines and effects, the announcer and the music, to play and download.",
  ],
  "tft/sounds": [
    "views.sounds_tft",
    "The sounds of champions, Little Legends, arenas and booms, the announcers and the music, to play and download.",
  ],
  "lor/sounds": [
    "views.sounds_lor",
    "What Runeterra's cards say in every language, the talks between them and their effects, to play and download.",
  ],
  "val/models": [
    "views.models_val",
    "Turn VALORANT's weapon skins, knives, gun buddies and agents around, in all of their colours.",
  ],
  "2xko/models": [
    "views.models_2xko",
    "Turn 2XKO's fighters around in every skin and colour, and watch them move.",
  ],
  "lor/models": [
    "views.models_lor",
    "Runeterra's guardians with all their animations, and the boards, in 3D.",
  ],
  "val/map": [
    "views.map_val",
    "Fly over VALORANT's maps, or walk through them from callout to callout.",
  ],
  "2xko/map": ["views.map_2xko", "Look around 2XKO's stages in 3D, or walk into them."],
};

/** seo.v.<view> -> the view's English description */
export const VIEW_DESCRIPTIONS: Record<string, string> = {
  "seo.v.bin": "Read League's .bin property files in the browser and jump to the assets they use.",
  "seo.v.cdn":
    "Short links to the pictures, sounds, 3D models and data of League of Legends, TFT, VALORANT, 2XKO and Legends of Runeterra. Find anything by its name and copy its link.",
  "seo.v.docs":
    "How raw game files are organised: folders, patches, hashed names and how to link to them.",
  "seo.v.find":
    "Find the file of an icon or a screenshot: show a picture or describe it, and see which picture of League of Legends, TFT, VALORANT, 2XKO or Legends of Runeterra it is.",
  "seo.v.inside": "Find text in every JSON, text and script file of a patch at once.",
  "seo.v.sounds":
    "Listen to every League of Legends champion's voice lines and sound effects, and download them.",
  "seo.v.changes":
    "See what each patch changed: numbers of champions and items before and after, everything that is new, and the files that are different.",
  "seo.v.numbers":
    "Every ability, item, rune and augment of League of Legends with its real numbers. Pick a level and items, and see what the damage comes to.",
  "seo.v.tftset":
    "Every champion, trait, item and augment of the current Teamfight Tactics set with its real numbers, for one, two and three stars.",
  "seo.v.collection":
    "Every little legend of Teamfight Tactics with its stars, and all arenas, booms, portals, emotes and icons, with their pictures, rarity and 3D models.",
  "seo.v.interface":
    "Every icon, frame and button of the interface of League of Legends and Teamfight Tactics as a PNG, and every screen drawn live from the game's own layout: the HUD, the shop, the scoreboard and the minimap.",
  "seo.v.models":
    "Turn the champions, monsters, little legends and arenas of Teamfight Tactics around in 3D, watch their animations and download the models.",
  "seo.v.cards":
    "Every card of Legends of Runeterra with its picture and its words explained, the star powers, relics and adventures of The Path of Champions, and all guardians, boards, card backs, emotes and icons.",
  "seo.v.fighters":
    "Every fighter of 2XKO with all moves, their buttons and videos, and the skins, stickers, player cards and everything else to collect.",
  "seo.v.skins":
    "Every skin of League of Legends with its chromas, all skin lines, and the summoner icons, emotes, wards and everything else to collect, with the patch each came in.",
  "seo.v.agents":
    "Every agent of VALORANT with their abilities, all weapon skins with levels and variants, the battle passes, bundles and seasons, and the player cards, sprays, gun buddies and everything else to collect.",
  "seo.v.compare":
    "Put two patches of a game file next to each other and see every value, line or picture that is different.",
  "seo.v.model":
    "Turn League of Legends champions and their skins around in 3D, watch their animations and download the models.",
  "seo.v.map":
    "Fly over the maps of League of Legends in 3D: Summoner's Rift as every dragon changes it, the Howling Abyss and all Teamfight Tactics arenas.",
  "seo.v.extensions": "Small extensions for the file explorer. Add one with a click.",
  "seo.v.ext": "A page drawn by an extension you added.",
  "seo.v.champion": "Every champion's abilities, stats and art, read straight from the game data.",
  "seo.v.runes": "Every rune with its icon and description, read straight from the game data.",
  "seo.v.emblem": "Every emblem icon in this folder, ready to preview and link.",
  "seo.v.tftplan": "Teamfight Tactics champions, traits and items from the game data.",
};

/** seo.s.<view> -> the view's English description when it shows one champion (CD.subject) */
export const SUBJECT_DESCRIPTIONS: Record<string, string> = {
  "seo.s.sounds": "{name} in {g}: every voice line and sound effect, to play and download.",
  "seo.s.changes": "{name} in {g}: every number and text a patch changed, before and after.",
  "seo.s.numbers": "{name} in {g}: the real numbers behind every text, for any level and items.",
  "seo.s.tftset": "{name} in {g}: what it does in the current set, with its real numbers.",
  "seo.s.collection":
    "{name} in {g}: how it looks, how rare it is, and all of its pictures in full size.",
  "seo.s.interface":
    "{name} in the interface of {g}: what it looks like, its size and where the game shows it.",
  "seo.s.models": "{name} in {g}: in 3D to turn around, with the model to download.",
  "seo.s.map": "{name} in {g}: fly over it in 3D or walk through it, with the model to download.",
  "seo.s.cards": "{name} in {g}: what it does, its picture, and everything that belongs to it.",
  "seo.s.fighters": "{name} in {g}: what it does, how it looks, and everything that belongs to it.",
  "seo.s.skins":
    "{name} in {g}: how it looks, the patch it came in, and everything that belongs to it.",
  "seo.s.agents": "{name} in {g}: what it does, how it looks, and everything that belongs to it.",
  "seo.s.cdn": "{name} in {g}: all of its short links, with pictures, ready to copy.",
  "seo.s.compare": "{name} in {g}: what is different between two patches, value by value.",
  "seo.s.model":
    "{name} in {g}: every skin in 3D to turn around, with its animations and the model to download.",
};

/** <view>.<page> -> title and description, key and English, of a second page, about one champion or
 *  about none (CD.subject.page) */
export const SUBJECT_PAGES: Record<
  string,
  { title: [string, string]; description: [string, string] }
> = {
  "numbers.history": {
    title: ["seo.history", "Patch history"],
    description: [
      "seo.s.history",
      "{name} in {g}: what every patch since January 2021 changed, number by number.",
    ],
  },
  "numbers.table": {
    title: ["seo.championStats", "Champion stats"],
    description: [
      "seo.s.championStats",
      "{g}: health, armor, attack damage and every other stat of all champions at any level in one table, and any of them side by side.",
    ],
  },
  "numbers.items": {
    title: ["seo.itemStats", "Item stats"],
    description: [
      "seo.s.itemStats",
      "{g}: price, gold value and every stat of all items in one table, and any of them side by side.",
    ],
  },
  "agents.numbers": {
    title: ["seo.weaponStats", "Weapon stats"],
    description: [
      "seo.s.weaponStats",
      "{g}: price, damage, fire rate and magazine of every weapon in one table, and any of them side by side.",
    ],
  },
  "agents.rules": {
    title: ["seo.matchRules", "Match rules"],
    description: [
      "seo.s.matchRules",
      "{g}: the money for wins, losses and kills, the times of the spike, the shields, and what each mode does differently.",
    ],
  },
  "agents.missions": {
    title: ["seo.weeklyMissions", "Weekly missions"],
    description: [
      "seo.s.weeklyMissions",
      "{g}: the missions of this week, the next ones and those before, and how much XP they give.",
    ],
  },
  "agents.patches": {
    title: ["seo.balance", "Balance changes"],
    description: [
      "seo.s.balance",
      "{g}: every patch that changed the numbers of agents, weapons or rules, the newest first.",
    ],
  },
  "agents.patch": {
    title: ["seo.balance", "Balance changes"],
    description: [
      "seo.s.balancePatch",
      "Patch {name} of {g}: every number of agents, weapons and rules that it changed, before and after.",
    ],
  },
  "tftset.table": {
    title: ["seo.championStats", "Champion stats"],
    description: [
      "seo.s.tftStats",
      "{g}: health, armor, attack damage and every other stat of all champions with one, two or three stars in one table, and any of them side by side.",
    ],
  },
  "tftset.old": {
    title: ["tools.tftset", "TFT champions and traits"],
    description: ["seo.s.tftold", "{name} in {g}: all real numbers from an earlier patch."],
  },
  "tftset.shop": {
    title: ["seo.shop", "Shop odds"],
    description: [
      "seo.s.shop",
      "{g}: how likely the shop offers a champion at each level, and the gold, experience and rounds of a match.",
    ],
  },
};
