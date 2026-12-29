// The files with the numbers, which CommunityDragon works out from the game's own (Server repo,
// numbers/): cdragon/champions, items, runes and augments of the newest patch and the test server.
import { written } from "../../../lib/amounts";
import { langAttributeOf, riotLocale } from "../../../lib/localized";
import { askService } from "../../../lib/service";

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
  /** what the same key does in another form */
  shapes?: Ability[];
}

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
}

export interface Item extends Described {
  id: number;
  price: number;
  priceTotal: number;
  from: number[];
  to: number[];
  categories: string[];
  inStore: boolean;
  playedIn: string[];
  stats: Record<string, number>;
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

const locale = riotLocale() || "en_us";

/** the texts' lang attribute when they are not in the page's language */
export const textLang = langAttributeOf(locale);

/** where the file of all things of a kind or of one champion is */
export const fileOf = (patch: string, kind: string, champion?: string) =>
  `/${patch}/cdragon/${kind}/${locale}${champion ? `/${champion}` : ""}.json`;

export const loadChampion = (patch: string, champion: string, signal: AbortSignal) =>
  askService<Champion>(fileOf(patch, "champions", champion), signal);

export const loadItems = async (patch: string, signal: AbortSignal) =>
  (await askService<{ items: Item[] }>(fileOf(patch, "items"), signal)).items;

export const loadRunes = async (patch: string, signal: AbortSignal) =>
  (await askService<{ runes: Rune[] }>(fileOf(patch, "runes"), signal)).runes;

export const loadAugments = async (patch: string, signal: AbortSignal) =>
  (await askService<{ augments: Augment[] }>(fileOf(patch, "augments"), signal)).augments;

/** every formula and number of a thing by its name in the files, as they are written */
export const numbersOf = ({ formulas = {}, values = {} }: Numbers): [string, string][] => [
  ...Object.entries(formulas).map(([name, { text }]): [string, string] => [name, text]),
  ...Object.entries(values).map(([name, list]): [string, string] => [
    name,
    list.map(written).join("/"),
  ]),
];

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
