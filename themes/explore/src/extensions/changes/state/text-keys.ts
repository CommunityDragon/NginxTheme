// What a text of the game is about, by its key: "spell_ahriq_tooltip" is of Ahri's Q, "item_3078_name" of
// an item, "summoner_icon_description_7355" of an icon.

/** the groups of the page, in its order */
export const TEXT_GROUPS = [
  "champions",
  "items",
  "runes",
  "augments",
  "skins",
  "collection",
  "events",
  "tft",
  "client",
  "other",
  "unnamed",
] as const;

export type TextGroup = (typeof TEXT_GROUPS)[number];

/** what a key says */
export interface Subject {
  group: TextGroup;
  /** a champion's name in the files: "monkeyking" */
  champion?: string;
  /** the key of an ability, P for a passive */
  slot?: string;
  /** which of its group it is: an item's id, a rune's or an augment's name in the files */
  thing?: string;
  /** the mode it is a copy for: "jade" */
  mode?: string;
}

/** the names that keys can have in them */
export interface KnownNames {
  champions: { key: string; id: number }[];
  /** ids of runes: a buff has only the number, as an item's has */
  runes: ReadonlySet<string>;
  /** augments have keys that start with nothing but their name: "steadfastpresence_tooltip" */
  augments: ReadonlySet<string>;
}

/** the game puts these together from other texts */
const GENERATED = "generatedtip_";

export const isGenerated = (key: string) => key.startsWith(GENERATED);

/** a text whose name nobody knows yet: "{09c5ebc449}" */
export const isUnnamed = (key: string) => key.startsWith("{");

const TEAMFIGHT = /^(?:tft|companion_|spelltft_)|^(?:game_)?[a-z]+_(?:[a-z]+_)?tft(?:\d|_)/;
const SKINS = /^(?:game_character_skin_|chroma_|skin_|skinline_)/;

/** what stands in front of a champion's name: "game_character_lore_", "buff_desc_" */
const OF_CHAMPION =
  /^(?:spell_(?:listtype_)?|passive_|character_|buff_(?:desc_|buff)?|game_spell_[a-z]+_|game_buff_[a-z]+_|game_character_(?:opposing_)?[a-z]+_)/;

const OF_ABILITY = /^(?:spell_|passive_|buff_|game_spell_|game_buff_)/;
/** a monster has these too */
const OF_CHARACTER = /^game_character_/;
const IN_SKIN = /^(?:game_character_skin_[a-z]+_|skin_border_name_(?:eos\d{4})?)/;
/** an id of a skin or a chroma: its champion's times a thousand, plus its number */
const SKIN_ID = /^(?:chroma|skin)_[a-z_]+_(\d{4,6})$/;
const SKINS_PER_CHAMPION = 1000;

const ITEM = /^(?:[a-z]+_)*?item_(?:[a-z]+_)*(\d{4,6})(?:_|$)/;
const ITEMS = /^(?:game_)?item_/;
const NUMBERED_BUFF = /^buff_(?:desc_)?(\d{4,6})/;

const RUNE =
  /^perk(?:style)?_(?:(?:long_desc|short_desc|desc|tooltip|displayname|display_stat|name)_)?(\w+)/;

const MODE_TEXT =
  /augment|bark_text_|^(?:buff_(?:desc_)?)?(?:kiwi|cherry|strawberry|crepe|brawl|goh|bark|ap\d{4}|lolmodes?)_/;

/** an augment's name in its key: "kiwi_augment_bigshot_tooltip", "cherry_dualwield_name" */
const AUGMENT = /^(?:kiwi_|cherry_)?(?:augment_)?(?:special_)?([a-z\d_]+?)_[a-z]+$/;

const COLLECTION =
  /^(?:summoner_|game_summoner_|sight_ward|loadout_|regalia_|player_title|loot|currency_|boost_|rppackage_|package_|stat_stone|universe_)/;

const EVENTS =
  /^(?:mission|event|quest|reward|challenge|srt_|battlepass|learning_|npe|newplayer|tutorial|bountyhunter|game_quest|game_tutorial|game_advanced_tutorial)/;

const CLIENT =
  /^(?:game_|options|queue|voicechat|player_|ping_|standalone_|loading|replayui|anticheat|hud_|ui_|scoreboard|shop_|chat_|tips_|10year|extra_awesome|number_|keyboard_|radial_|disc_|stats_|data_|map_|tooltip_|linktooltip_|momentsui|template_|champion|buffedstat|nerfedstat|ornnstat|surrender|loadouts|itemshop|objectives?_|quit|reminder|offscreen|protips|esports|replaycamera|vanguard|language|season_)/;

/** what stands in front of a champion's name for a mode: "jade_ahri", "jadeudyre" */
const MODE_START = /^(?:jade_?|(?:cherry|kiwi|strawberry|ultbook)_)/;

/** where the rest goes, by the first that fits */
const GROUPS: [RegExp, TextGroup][] = [
  [COLLECTION, "collection"],
  [ITEMS, "items"],
  [OF_ABILITY, "champions"],
  [OF_CHARACTER, "champions"],
  [EVENTS, "events"],
  [CLIENT, "client"],
];

/** modes with champions of their own: "jade_ahri", and "elisee_jade" for an ability */
const MODES = /^(jade)|(?:^|_)(jade|cherry|kiwi|strawberry|ultbook)(?:_|$)/;

/** champions that have another name in some files */
const OTHER_NAMES: Record<string, string> = { blindmonk: "leesin" };

/** names this short start other words too: Vi is not in "vision" */
const SHORT = 3;
const AFTER_SHORT = /^(?:$|_|\d|[pqwr](?:$|_|\d|\w{3})|e(?:$|_|\d)|basic|crit|ult)/;
const SLOT = /^(p|q|w|e|r|passive)(?:\d|_|$|amp|wrapper|buff|mark|slow|shield|passive|damage)/;

/** reads keys, with the names there are */
export function createKeyReader({ champions, runes, augments }: KnownNames) {
  // "viktor" before "vi"
  const names = [...champions.map(({ key }) => key), ...Object.keys(OTHER_NAMES)].sort(
    (one, other) => other.length - one.length,
  );
  const byId = new Map(champions.map(({ id, key }) => [id, key]));

  const championAt = (text: string) =>
    names.find(
      (name) =>
        text.startsWith(name) && (name.length > SHORT || AFTER_SHORT.test(text.slice(name.length))),
    );

  /** a champion behind what stands in front, and the ability if it is about one */
  function championIn(key: string, front: RegExp): Subject | undefined {
    const start = front.exec(key)?.[0];
    if (start === undefined) {
      return undefined;
    }
    const named = key.slice(start.length);
    const rest = named.replace(MODE_START, "");
    const name = championAt(rest);
    if (!name) {
      return undefined;
    }

    const slot = OF_ABILITY.test(key) ? SLOT.exec(rest.slice(name.length))?.[1] : undefined;
    const mode = MODES.exec(named);
    return {
      group: "champions",
      champion: OTHER_NAMES[name] ?? name,
      slot: slot?.charAt(0).toUpperCase(),
      mode: mode?.[1] ?? mode?.[2],
    };
  }

  function skinOf(key: string): Subject {
    const id = Number(SKIN_ID.exec(key)?.[1] ?? 0);
    const champion =
      byId.get(Math.floor(id / SKINS_PER_CHAMPION)) ?? championIn(key, IN_SKIN)?.champion;
    return { group: "skins", champion };
  }

  /** an item, or a buff with the number of an item or a rune */
  function numbered(key: string): Subject | undefined {
    const thing = ITEM.exec(key)?.[1] ?? NUMBERED_BUFF.exec(key)?.[1];
    return thing ? { group: runes.has(thing) ? "runes" : "items", thing } : undefined;
  }

  /** something of a group that has a name or a number of its own */
  const oneOf = (key: string): Subject | undefined => {
    if (SKINS.test(key)) {
      return skinOf(key);
    }
    if (COLLECTION.test(key)) {
      return undefined;
    }
    return numbered(key) ?? championIn(key, OF_CHAMPION) ?? runeOrAugment(key);
  };

  function runeOrAugment(key: string): Subject | undefined {
    const rune = RUNE.exec(key)?.[1];
    if (rune) {
      return { group: "runes", thing: rune };
    }
    const augment = AUGMENT.exec(key)?.[1];
    const isAugment = augment !== undefined && augments.has(augment);
    return isAugment || (MODE_TEXT.test(key) && !ITEMS.test(key))
      ? { group: "augments", thing: augment }
      : undefined;
  }

  return function subjectOf(fullKey: string): Subject {
    if (isUnnamed(fullKey)) {
      return { group: "unnamed" };
    }
    const key = isGenerated(fullKey) ? fullKey.slice(GENERATED.length) : fullKey;
    if (TEAMFIGHT.test(key)) {
      return { group: "tft" };
    }
    return oneOf(key) ?? { group: GROUPS.find(([pattern]) => pattern.test(key))?.[1] ?? "other" };
  };
}
