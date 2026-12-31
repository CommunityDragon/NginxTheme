// The files of a set, which CommunityDragon puts together from the game's own (Server repo, tftdata/):
// cdragon/champions, traits, items and augments below a version of Teamfight Tactics, and cdragon/rules.json
// with the numbers of a match. Those of its time in League's client are in cdragon/tft/ below the patch.
import { written } from "../../../lib/amounts";
import { askService, ServiceError } from "../../../lib/service";
import { oldSetOf } from "../../../lib/tft-old-sets";
import { setLocale } from "../../../lib/tft-set";
import type { GameWord } from "../../../lib/words";
import type { ListKind } from "./address";
import type { Rules } from "./rules";

/** a text and the numbers in it */
export interface Described {
  description: string;
  /** the text with the game's tags, and <number> around each number */
  markup: string;
  /** by the names the game has for them; one for each star when they differ */
  values: Record<string, number[]>;
}

interface Thing {
  /** short, for addresses: "elise" */
  key: string;
  /** the game's: "DA_Elise19" */
  id: string;
  name: string;
  icon: string;
}

/** what the game leaves empty is null */
export interface ChampionStats {
  /** one for each star */
  health: (number | null)[] | null;
  attackDamage: (number | null)[];
  attackSpeed: number | null;
  armor: number | null;
  magicResist: number | null;
  mana: number | null;
  startingMana: number | null;
  /** in hexes */
  range: number | null;
  /** a share: 0.25 */
  critChance: number | null;
  critDamage: number | null;
}

/** one thing a player has to do */
interface Condition extends Described {
  /** keys of what it is about */
  champions?: string[];
  traits?: string[];
  items?: string[];
}

/** what has to happen before the shop offers a champion; null for one the files say nothing about */
export interface Unlock {
  description: string | null;
  markup: string | null;
  conditions: Condition[] | null;
  /** the rule in Double Up, when it is another one */
  doubleUp?: Unlock;
}

/** what takes a champion to the fourth star: a level of a trait, an item or an augment, with the game's words */
export interface WayToFour {
  /** its key, in one of the three */
  trait?: string;
  item?: string;
  augment?: string;
  /** how many of the trait it takes */
  units?: number;
  description: string;
}

/** only for champions that something of their set takes there; what the files do not say is null */
export interface FourthStar {
  how: WayToFour[];
  stats: { health: number | null; attackDamage: number | null };
  ability: { description: string | null; markup: string | null; values: Record<string, number[]> };
}

export interface Champion extends Thing {
  /** its place in the shop's odds, from 1 to 5 */
  cost: number;
  /** in gold; files from before it was in them have only the cost, which mostly is the same */
  price?: number;
  /** how many of it all players share; null for a form that the shop never offers */
  copies?: number | null;
  /** null for one that is there from the start; older sets do not have it */
  unlock?: Unlock | null;
  /** keys */
  traits: string[];
  portrait: string;
  stats: ChampionStats;
  ability: { name: string; icon: string } & Described;
  fourthStar?: FourthStar;
}

/** what a trait does with a number of its champions */
export interface TraitLevel extends Described {
  units: number;
  /** null for the last one */
  upTo: number | null;
  /** some traits count the stars of their champions */
  counts: "champions" | "stars";
  /** "bronze", "silver", "unique", "gold", "prismatic" */
  style: string;
}

export interface Trait extends Thing {
  /** of a single champion */
  isUnique: boolean;
  /** the text without what each level does */
  intro: string;
  levels: TraitLevel[];
  /** keys */
  champions: string[];
  /** a trait that other champions get in each match: the groups the game picks one from */
  lineUps?: string[][];
}

export interface Item extends Thing, Described {
  kind: string;
  /** shares are 0.3 for 30%; what ends in "Flat" is a plain number of a stat that others give a share of */
  stats: Record<string, number>;
  /** keys: the two it is made of, and what it is a part of */
  from: string[];
  to: string[];
  /** a champion can hold only one */
  isUnique: boolean;
  /** the better one, or the plain one that this is the better one of */
  radiant?: string;
  normal?: string;
  /** what an emblem gives */
  trait?: string;
}

export interface Augment extends Thing, Described {
  /** "silver", "gold", "prismatic"; null for those that are not offered */
  tier: string | null;
  /** keys */
  traits: string[];
}

/** everything of a set, by kind */
export interface Lists {
  champions: Champion[];
  traits: Trait[];
  items: Item[];
  augments: Augment[];
}

const folderOf = (version: string) => `/${version}/cdragon${oldSetOf(version) && "/tft"}`;

/** where the file of all things of a kind is; `version` is "tft/latest" or "lol/12.4" */
export const fileOf = (version: string, kind: ListKind) =>
  `${folderOf(version)}/${kind}/${setLocale(version)}.json`;

/** where the numbers of a match are, which have no texts */
export const rulesFile = (version: string) => `${folderOf(version)}/rules.json`;

/** a file has everything of a kind */
type SetFile<K extends ListKind> = {
  set: number;
  /** what the ids in it are called; only some have them */
  words?: GameWord[];
} & Pick<Lists, K>;

export const loadFile = <K extends ListKind>(version: string, kind: K, signal: AbortSignal) =>
  askService<SetFile<K>>(fileOf(version, kind), signal);

const NOT_FOUND = 404;

/** null for a version whose client does not have these numbers */
export const loadRules = (version: string, signal: AbortSignal): Promise<Rules | null> =>
  askService<Rules>(rulesFile(version), signal).catch((error) => {
    if (error instanceof ServiceError && error.status === NOT_FOUND) {
      return null;
    }
    throw error;
  });

/** every number of a text by its name in the files */
export const numbersOf = ({ values }: Described): [string, string][] =>
  Object.entries(values).map(([name, list]) => [name, list.map(written).join("/")]);
