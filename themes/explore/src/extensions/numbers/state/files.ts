// The files with the numbers, which CommunityDragon works out from the game's own (Server repo,
// numbers/): cdragon/champions, items, runes and augments of the test server and every patch since 11.1.
import { written } from "../../../lib/amounts";
import { langAttributeOf, riotLocale } from "../../../lib/localized";
import { askService, ServiceError } from "../../../lib/service";
import type { GameWord } from "../../../lib/words";
import type { Page } from "./address";

/** a number, times the stat in `by` */
export interface Part {
  /** "ap", "bonus ad", "ad*crit chance" */
  by?: string;
  text?: string;
  /** per rank, or one for all */
  values?: number[];
  /** per champion level instead */
  levels?: number[];
  ranksAndLevels?: number[][];
}

/** a calculation: the sum of its parts */
export interface Formula {
  /** "35/60/85/110/135 (+50% AP)" */
  text: string;
  percent?: boolean;
  parts: Part[];
}

/** the numbers behind a text, by the names the game has for them */
export interface Numbers {
  values?: Record<string, number[]>;
  formulas?: Record<string, Formula>;
}

/** what is different in a game mode */
export interface ModeNumbers extends Numbers {
  description?: string;
  markup?: string;
}

/** something with a name and a text */
export interface Described extends Numbers {
  name: string;
  icon?: string;
  /** a few words without numbers */
  summary?: string;
  description: string;
  /** the description with the game's tags, and <number> around each number */
  markup?: string;
  /** the lines the game shows while Shift is down */
  details?: string;
  modes?: Record<string, ModeNumbers>;
}

/** something an ability throws or shoots */
export interface Missile {
  /** the speed it starts at */
  speed?: number;
  minSpeed?: number;
  maxSpeed?: number;
  /** units per second, every second; below zero it slows down */
  acceleration?: number;
}

export interface Ability extends Described {
  /** P, Q, W, E or R */
  slot: string;
  spell: string;
  ranks: number;
  cooldown?: number[];
  cost?: number[];
  /** "55/65/75/85/95 Mana" */
  costText?: string;
  range?: number[];
  charges?: number[];
  recharge?: number[];
  /** in seconds; 0 for one that goes off at once */
  castTime?: number;
  /** in seconds */
  channel?: number[];
  missiles?: Missile[];
  /** what the same key does in another form */
  shapes?: Ability[];
}

/** by the name Riot's match data has for it: "TOP", "UTILITY" */
export type Lane = string;

export interface Champion {
  id: number;
  alias: string;
  name: string;
  title: string;
  roles: string[];
  icon: string;
  /** "Mana", "Energy" */
  resource?: string;
  stats: Record<string, number>;
  abilities: Ability[];
  /** "melee" or "ranged" */
  attackType?: string;
  /** "physical", "magic" or "mixed" */
  damageType?: string;
  /** 1 to 3 */
  difficulty?: number;
  /** "damage", "mobility": 1 to 3 */
  strengths?: Record<string, number>;
  /** "Burst", in the language of the texts */
  tags?: string[];
  /** the patch it came with, where the game says so */
  since?: string;
  /** the one it is most often in first */
  positions?: { position: Lane }[];
  /** the basic attack of a ranged one: the seconds before the shot at the base attack speed */
  attack?: { castTime?: number; missileSpeed?: number };
  /** what the file calls the ids in it */
  words?: GameWord[];
}

export interface Item extends Described {
  id: number;
  price: number;
  priceTotal: number;
  from: number[];
  /** what it is made of by name, once somebody asked (withParts) */
  parts?: string[];
  to: number[];
  categories: string[];
  inStore: boolean;
  playedIn: string[];
  stats: Record<string, number>;
  /** the gold it gives back */
  sell?: number;
  /** how many items of a group fit in one inventory */
  limits?: { group: string; most: number }[];
}

export interface Rune extends Described {
  id: number;
  tree?: number;
  treeName?: string;
  /** keystone, 1, 2, 3 or shard; none for old ones */
  row?: string;
}

export interface Augment extends Described {
  id: number;
  rarity: string;
  iconLarge: string;
  tags: string[];
  playedIn: string[];
  levels: number;
}

export const ENGLISH = "en_us";
export const locale = riotLocale() || ENGLISH;

/** the texts' lang attribute when they are not in the page's language */
export const textLang = langAttributeOf(locale);

/** where the file of all things of a kind or of one champion is */
export const fileOf = (patch: string, kind: string, champion?: string, language = locale) =>
  `/${patch}/cdragon/${kind}/${language}${champion ? `/${champion}` : ""}.json`;

/** where the histories are: only the newest patch has them */
const LIVE = "lol/latest";

/** the file of what a champion or a thing was in every patch */
export const historyOf = (kind: string, key: string, language = locale) =>
  fileOf(LIVE, `history/${kind}`, key, language);

/** the file a page is made from */
export function fileOfPage(patch: string, kind: string, key: string, page: Page) {
  if (page === "history") {
    return historyOf(kind, key);
  }
  return fileOf(patch, kind, kind === "champions" ? key : undefined);
}

const NOT_FOUND = 404;

export const isMissing = (error: unknown) =>
  error instanceof ServiceError && error.status === NOT_FOUND;

/** what an address says is there, or undefined */
export async function ifThere<T>(url: string, stopped: AbortSignal) {
  try {
    return await askService<T>(url, stopped);
  } catch (error) {
    if (isMissing(error)) {
      return undefined;
    }
    throw error;
  }
}

/** a file in the page's language, or in English: the game came later in some languages */
async function load<T>(patch: string, kind: string, signal: AbortSignal, champion?: string) {
  try {
    return await askService<T>(fileOf(patch, kind, champion), signal);
  } catch (error) {
    if (locale === ENGLISH || !isMissing(error)) {
      throw error;
    }
    return askService<T>(fileOf(patch, kind, champion, ENGLISH), signal);
  }
}

export const loadChampion = (patch: string, champion: string, signal: AbortSignal) =>
  load<Champion>(patch, "champions", signal, champion);

/** the lanes of every champion, by its key; none for a patch without the short list */
export async function loadLanes(patch: string, signal: AbortSignal) {
  const url = fileOf(patch, "champions/summary", undefined, ENGLISH);
  const file = await ifThere<{ champions: Champion[] }>(url, signal).catch(() => undefined);
  return new Map(
    file?.champions.map(({ alias, positions = [] }) => [
      alias.toLowerCase(),
      positions.map(({ position }) => position),
    ]),
  );
}

/** a list of a patch, and the words its file has for the ids in it */
export async function loadList<T>(
  patch: string,
  kind: "items" | "runes" | "augments",
  signal: AbortSignal,
) {
  type File = Record<typeof kind, T[]> & { words?: GameWord[] };
  const { [kind]: things, words = [] } = await load<File>(patch, kind, signal);
  return { things, words };
}

/** every formula and number of a thing by its name in the files, as they are written */
export const numbersOf = ({ formulas = {}, values = {} }: Numbers): [string, string][] => [
  ...Object.entries(formulas).map(([name, { text }]): [string, string] => [name, text]),
  ...Object.entries(values).map(([name, list]): [string, string] => [
    name,
    list.map(written).join("/"),
  ]),
];

/** things with the names of what they are made of, for comparing with patches that had other items */
export function withParts<T extends Item | Rune | Augment>(things: T[], thing: T): T {
  if (!("from" in thing)) {
    return thing;
  }
  const parts = thing.from.flatMap((id) => things.find((one) => one.id === id)?.name ?? []);
  return { ...thing, parts };
}

/** a thing with the numbers and texts it has in a mode */
export function inMode<T extends Described>(thing: T, mode: string): T {
  const own = thing.modes?.[mode];
  if (!own) {
    return thing;
  }
  return {
    ...thing,
    values: { ...thing.values, ...own.values },
    formulas: { ...thing.formulas, ...own.formulas },
    description: own.description ?? thing.description,
    markup: own.description ? own.markup : thing.markup,
  };
}
