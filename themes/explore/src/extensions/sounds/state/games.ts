// What the page has to know of each game with lists of its sounds: what its lists are called, and what its
// lines say. Everything else is the same for all of them (state/catalog.ts).
import type { Translate } from "../../../lib/dict.ts";
import {
  type Line,
  type ListedSounds,
  SOUND_KINDS,
  type SoundKind,
  type SoundList,
  type SoundsIndex,
} from "./files.ts";
import { loadRuneterraNames } from "./runeterra.ts";
import { loadTftNames } from "./tft.ts";
import { loadTwoXkoNames } from "./two-xko.ts";
import { loadValorantNames } from "./valorant.ts";

/** a list in the side column */
export interface Entry {
  id: string;
  /** the part of the column it is in: "agents" */
  group: string;
  name: string;
  /** of the name, when it is not in the page's language */
  lang?: string;
  picture?: string;
  /** a class of the picture: "is-sign" for a white sign */
  look?: string;
  /** other names an address may have for it: a champion's key, the numbers of a little legend */
  aliases?: string[];
  /** other languages in which the visitor can search */
  search?: string[];
  /** its page in another view */
  page?: string;
  counts: Partial<Record<SoundKind, number>>;
}

/** what the page says about a line */
export interface Said {
  /** the part of the page it is in: "kill" */
  moment: string;
  title: string;
  /** the title says nothing of its own: "General" comes before the others */
  isGeneral?: boolean;
  lang?: string;
  /** whom it is about: the id of an agent, a fighter or a champion */
  about?: string;
  /** the skins of a fighter or the forms of a card it belongs to; undefined when it is for all of them */
  skins?: readonly string[];
  search?: string;
}

/** a skin with sounds of its own */
export interface SkinChoice {
  id: string;
  name: string;
  picture?: string;
}

/** somebody that lines are about */
export interface Person {
  name: string;
  picture?: string;
}

/** the names of a version, in the reader's language where the game has it */
export interface Names {
  entries: Entry[];
  read: (line: Line, kind: SoundKind, list: ListedSounds) => Said;
  person: (id: string) => Person | undefined;
  /** the title of a moment that only this game has */
  titleOf?: (moment: string, list?: ListedSounds) => string | undefined;
  /** names or shared recordings needed only by the chosen list */
  prepare?: (id: string) => Promise<void>;
  /** what the page needs of a list, which is there now, in another form than the file has it */
  opened?: (list: SoundList) => SoundList;
  /** the names of the lists in all languages, for a search that finds nothing in the reader's */
  everyName?: () => Promise<Map<string, string[]>>;
  shared?: (skin: string) => Line[];
  /** those of a list, the plain one first; none in games where a line is for every skin */
  skinsOf?: (list: string) => SkinChoice[];
}

/** what names are made with */
export interface NameSources {
  /** "val/latest" */
  version: string;
  index: SoundsIndex;
  t: Translate;
  /** the English words of the files in the reader's language, as far as they are known */
  translated: (words: string) => string;
  signal: AbortSignal;
}

interface Game {
  loadNames: (sources: NameSources) => Promise<Names>;
  /** what the plain page starts with */
  first: string;
  /** the parts of the side column, in order; the last one is for everything else */
  groups: readonly string[];
  /** those of them with lines about somebody: agents talk to each other */
  talking: readonly string[];
  /** what its lists can have */
  kinds: readonly SoundKind[];
  /** the moments in the order of the page; those that are not here come after them */
  moments: readonly string[];
}

const GAMES: Record<string, Game> = {
  val: {
    loadNames: loadValorantNames,
    first: "wushu",
    groups: ["weapons", "agents", "announcers", "maps", "others"],
    talking: ["agents"],
    kinds: SOUND_KINDS,
    moments: [
      ...["pick", "matchstart", "conversation", "roundstart", "barrier"],
      ...["kill", "multikill", "lastkill", "ability", "ultimate", "cantuse"],
      ...["spike", "countdown", "roundwin", "matchwin", "deathmatch"],
      ...["command", "effort", "inspect", "mastery", "training"],
    ],
  },
  "2xko": {
    loadNames: loadTwoXkoNames,
    first: "ahri",
    groups: ["fighters", "others"],
    talking: ["fighters"],
    kinds: SOUND_KINDS,
    moments: [
      ...["conversation", "intro", "taunt", "tag", "assist", "special", "super", "ultimate"],
      ...["normal", "throw", "defense", "hit", "effort", "move", "emote"],
    ],
  },
  tft: {
    loadNames: loadTftNames,
    first: "ahri",
    groups: ["champions", "sets", "arenas", "companions", "booms", "traits", "portals", "others"],
    talking: [],
    kinds: SOUND_KINDS,
    moments: [
      ...["shop", "move", "meet", "attack", "ability", "kill", "emote", "life"],
      ...["match", "round", "streak", "upgrade", "trait"],
    ],
  },
  lor: {
    loadNames: loadRuneterraNames,
    first: "01PZ040",
    groups: ["champions", "followers", "cards", "guardians", "boards", "others"],
    talking: ["champions", "followers", "cards"],
    kinds: SOUND_KINDS,
    moments: [
      ...["pick", "summon", "conversation", "meet", "attack", "challenge", "block", "strike"],
      ...["damage", "hurt", "ability", "spell", "levelup", "transform", "imbue", "draw"],
      ...["discard", "round", "idle", "trap", "fallen", "death", "victory", "defeat", "remove"],
    ],
  },
};

/** the game of a version ("val/latest"), undefined for one without lists */
export const gameOf = (version: string): Game | undefined => GAMES[version.split("/")[0]];
