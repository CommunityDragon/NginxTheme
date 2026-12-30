// League of Legends: champions with their skins, items, runes, what players collect, and the signs of a match.
// Its older patches have no lists of names; those are read from the client's own files then.
import { hasNumbers } from "../../../../lib/numbers-url.ts";
import { hasSkins, skinsLocale, skinsPageUrl } from "../../../../lib/skins.ts";
import { byVersion } from "../../../../lib/versions.ts";
import type { Data, GameFacts, Variant } from "./facts.ts";

/** a skin's id is its champion's times this, plus its number: 103007 */
const SKINS_PER_CHAMPION = 1000;
const ABILITY_LINKS: Record<string, string> = { P: "passive" };

/** the game's files have the shards among the runes */
const isShard = (id: string) => /^5\d{3}$/.test(id);

/** some modes have copies of champions: "jade_ahri" */
const isOwnChampion = (alias: string) => alias !== "None" && !alias.includes("_");

const RANKS = [
  "iron",
  "bronze",
  "silver",
  "gold",
  "platinum",
  "emerald",
  "diamond",
  "master",
  "grandmaster",
  "challenger",
];

// the game has no list of these, and the service only says them when a link has another word
const DRAGONS = ["infernal", "ocean", "mountain", "cloud", "hextech", "chemtech", "elder"];
const CAMPS = ["blue-buff", "red-buff", "gromp", "krug", "wolf", "raptor", "scuttle-crab"];

const OBJECTIVES = [
  "baron",
  "rift-herald",
  "voidgrub",
  "atakhan",
  "voracious-atakhan",
  "dragon",
  ...DRAGONS.map((element) => `${element}-dragon`),
  "vilemaw",
  ...CAMPS,
  "tower",
  "inhibitor",
  "nexus",
];

const EMOTES = "emote";
const ICONS = "icon";
const WARDS = "ward";
const COLLECTED = [EMOTES, ICONS, WARDS];

/** a skin in a champion's file */
interface Skin {
  id: number;
  name: string;
  tilePath?: string;
}

const skinsIn = (data: Data) => (data.skins ?? []) as Skin[];
const numberOf = ({ id }: Skin) => String(id % SKINS_PER_CHAMPION);

const toVariant = (skin: Skin): Variant => ({
  id: numberOf(skin),
  name: skin.name,
  picture: skin.tilePath ?? "",
});

/** since the patch the files of the characters are complete */
const MODELS_SINCE = "9.7";

export const LEAGUE: GameFacts = {
  prefix: "",
  shelves: 6,
  kinds: {
    champion: {
      from: [
        {
          client: "champion-summary",
          id: "alias",
          otherId: "id",
          about: "description",
          icon: "squarePortraitPath",
          only: isOwnChampion,
        },
      ],
      isByName: true,
      variants: {
        part: "/skin/{skinId}",
        of: (data) => skinsIn(data).map(toVariant),
        pick: (data, id) => ({
          ...data,
          variant: skinsIn(data).find((skin) => numberOf(skin) === id) ?? skinsIn(data)[0],
        }),
      },
      files: {
        "splash-art/centered": "variant.splashPath",
        "splash-art": "variant.uncenteredSplashPath",
        portrait: "variant.loadScreenPath",
        tile: "variant.tilePath",
        square: "squarePortraitPath",
        "ability-icon/passive": "passive.abilityIconPath",
        "ability-icon/q": "spells.0.abilityIconPath",
        "ability-icon/w": "spells.1.abilityIconPath",
        "ability-icon/e": "spells.2.abilityIconPath",
        "ability-icon/r": "spells.3.abilityIconPath",
        "champ-select/sounds/choose": "chooseVoPath",
        "champ-select/sounds/ban": "banVoPath",
        "champ-select/sounds/sfx": "stingerSfxPath",
        "chroma/{chromaId}": "chromaPath",
      },
      always: ["model"],
      parts: { chromaId: { in: "variant.chromas", id: "id" } },
      others: ["chroma"],
      look: "is-square",
      page: "champion",
    },
    item: {
      from: [{ names: "item" }, { client: "items", icon: "iconPath" }],
      files: { "": "iconPath" },
      look: "is-square",
      page: "item",
      isSmall: true,
    },
    perk: {
      from: [{ names: "rune" }, { client: "perks", icon: "iconPath", only: (id) => !isShard(id) }],
      label: "rune",
      files: { "": "iconPath" },
      look: "is-sign",
      page: "rune",
      isSmall: true,
    },
    "summoner-spell": {
      from: [{ client: "summoner-spells", icon: "iconPath" }],
      files: { "": "iconPath" },
      look: "is-square",
      isSmall: true,
    },
    augment: {
      from: [
        { names: "augment" },
        { client: "cherry-augments", name: "nameTRA", icon: "augmentSmallIconPath" },
      ],
      files: { large: "augmentLargeIconPath", "": "augmentSmallIconPath" },
      look: "is-sign",
      page: "augment",
      isSmall: true,
    },
    "profile-icon": {
      from: [{ collectibles: ICONS }],
      files: { "": "icon" },
      look: "is-square",
      page: ICONS,
      isSmall: true,
    },
    emote: {
      from: [{ collectibles: EMOTES }],
      files: { "": "inventoryIcon" },
      look: "is-square",
      page: EMOTES,
      isSmall: true,
    },
    ward: {
      from: [{ collectibles: WARDS }],
      files: { "": "icon" },
      look: "is-square",
      page: WARDS,
      isSmall: true,
    },
    tactician: {
      from: [{ client: "companions", id: "itemId", about: "speciesName", icon: "loadoutsIcon" }],
      files: { "": "loadoutsIcon" },
      look: "is-square",
      list: { id: "itemId" },
      isSmall: true,
    },
    "perk-style": {
      from: [{ client: "perkstyles", at: "styles", icon: "iconPath" }],
      files: { "": "iconPath" },
      look: "is-sign",
      list: { in: "styles" },
      isSmall: true,
    },
    "stat-mod": {
      from: [{ client: "perks", icon: "iconPath", only: isShard }],
      files: { "": "iconPath" },
      look: "is-sign",
      page: "rune",
      isSmall: true,
    },
    objective: {
      from: [
        {
          words: OBJECTIVES,
        },
      ],
      parts: { teamId: { words: ["100", "200"] } },
      isSmall: true,
    },
    position: {
      from: [{ words: ["top", "jungle", "middle", "bottom", "utility", "fill"] }],
      isSmall: true,
    },
    class: {
      from: [{ words: ["assassin", "fighter", "mage", "marksman", "support", "tank"] }],
      isSmall: true,
    },
    rank: {
      from: [
        {
          words: ["unranked", ...RANKS],
        },
      ],
      isSmall: true,
    },
    mastery: {
      from: [{ words: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"] }],
      isSmall: true,
    },
    honor: {
      from: [{ words: ["0", "1", "2", "3", "4", "5"] }],
      parts: { level: { words: ["0", "1", "2", "3"] } },
      isSmall: true,
    },
    challenge: {
      from: [{ client: "challenges", at: "challenges", icon: "levelToIconPath.GOLD" }],
      files: { "level/{challengeLevel}": "value" },
      parts: { challengeLevel: { in: "levelToIconPath", words: RANKS } },
      list: { in: "challenges", isObject: true },
      look: "is-square",
      isSmall: true,
    },
    map: { from: [{ client: "maps" }] },
    mode: {
      from: [
        {
          client: "map-assets/map-assets",
          id: "gameMode",
          name: "gameModeName",
          icon: "assets.icon-victory",
        },
      ],
      files: { "": "assets.icon-victory" },
      look: "is-square",
      isSmall: true,
    },
    queue: { from: [{ client: "queues", name: "detailedDescription" }] },
  },
  doors: {
    skin: {
      from: { collectibles: "skin" },
      label: "championSkin",
      to: (key) => ({
        kind: "champion",
        key: String(Math.floor(Number(key) / SKINS_PER_CHAMPION)),
        variant: String(Number(key) % SKINS_PER_CHAMPION),
      }),
    },
    ability: {
      from: { names: "ability" },
      to: (id) => {
        const [key, slot] = id.split("/");
        const link = ABILITY_LINKS[slot] ?? slot.toLowerCase();
        return { kind: "champion", key, link: `ability-icon/${link}` };
      },
    },
  },
  hasPlainLists: true,
  locale: skinsLocale,
  hasModels: (version) => {
    const [, patch] = version.split("/");
    return !/^\d/.test(patch) || byVersion(patch, MODELS_SINCE) >= 0;
  },
  modelUrl: (version, kind, key, variant) =>
    kind === "champion"
      ? `/${version}/game/data/characters/${key.toLowerCase()}/?view=model${variant && `#skin=${variant}`}`
      : undefined,
  pageUrl: (version, kind, key) => {
    if (COLLECTED.includes(kind)) {
      return hasSkins(version) ? skinsPageUrl(version, kind, key) : undefined;
    }
    return hasNumbers(version) ? `/${version}/?view=numbers&${kind}=${key}` : undefined;
  },
};
