// The files of Legends of Runeterra, which CommunityDragon puts together from the game's own:
// cdragon/<kind>/<language>.json below a version of the game.
import { byVersion } from "../../../lib/versions.ts";
import type { ThingKind } from "./address.ts";

/** a text, plain and with the game's tags */
export interface Described {
  description: string;
  /** <keyword of="Challenger">, <term of="Strike">, <card of="01DE012"> and <number of="…"> in it */
  markup: string;
}

interface Named {
  /** the game's: "01DE012", "R0006" */
  id: string;
  name: string;
}

/** what the lists know of a card: the light file has no more (lib/file-library), so a list that needs something else
 *  has to get it there first */
export interface ListedCard extends Named {
  description: string;
  /** "unit", "spell": the words of the game name all of them */
  type: string | null;
  rarity: string | null;
  isChampion: boolean;
  isCollectible: boolean;
  cost: number;
  attack: number;
  health: number;
  /** ids, as are the others */
  regions: string[];
  /** what the game shows and nobody plays is of no set: "Nexus" */
  set: string | null;
  keywords: string[];
  subtypes: string[];
  /** how a champion levels up */
  levelUp: Pick<Described, "description"> | null;
  /** the cards it makes, and a champion's other levels */
  associatedCards: string[];
  /** other versions of it */
  alternateCards: string[];
  picture: string | null;
}

export interface Card extends ListedCard, Described {
  /** of a spell: "burst" */
  speed: string | null;
  formats: string[];
  levelUp: Described | null;
  flavor: string;
  /** the card that this is another version of */
  baseCard: string | null;
  championSpell: string | null;
  /** files made before the end of 2026 do not say it */
  artist?: string | null;
}

/** a keyword, or a term that the texts use */
export interface Keyword extends Named, Described {
  icon: string | null;
}

export interface Region extends Named {
  isListed: boolean;
  icon: string | null;
}

export interface CardSet extends Named {
  icon: string | null;
}

/** a name of the game for one of "types", "rarities", "subtypes", "formats", "playStyles" and "difficulties" */
export interface Word extends Named {
  kind: string;
}

/** an item, on a card when it says which */
export interface GivenItem {
  card: string | null;
  /** of a star it can be a relic */
  item: string;
}

/** the powers and items that a star or a level gives */
interface Gifts {
  powers: string[];
  items: GivenItem[];
}

interface Given extends Described, Gifts {
  name: string;
}

export interface Price {
  /** "championFragment" */
  currency: string;
  region: string | null;
  amount: number;
}

/** one star of a champion's constellation */
export interface Star extends Given {
  node: number;
  /** 1 to 7 for the star powers, null for the stars between them */
  star: number | null;
  /** the nodes with a line to it that the file has on this side */
  leadsTo: number[];
  /** where the game draws it: x, height, z */
  position: [number, number, number];
  /** empty when the game's files do not have it */
  price: Price[];
}

export interface Level extends Given {
  level: number;
  /** from the first level on */
  experience: number;
}

/** what the lists know of a champion */
export interface ListedChampion extends Named {
  title: string;
  card: string;
  regions: string[];
  difficulty: number | null;
  playStyle: string | null;
  starPowers: (Gifts & { star: number; description: string })[];
  constellation: (Gifts & Pick<Star, "star">)[];
  levels: (Gifts & Pick<Level, "level">)[];
  picture: string | null;
}

export interface Champion extends ListedChampion {
  lore: string;
  deck: { card: string; count: number }[];
  starPowers: (Given & { star: number })[];
  constellation: Star[];
  levels: Level[];
  /** the champion without a background */
  background: string | null;
}

/** what relics, powers and items have in common */
interface Gift extends Named, Described {
  rarity: string | null;
  isListed: boolean;
  associatedCards: string[];
  icon: string | null;
}

export interface Relic extends Gift {
  keywords: string[];
  champions: string[];
}

export interface Power extends Gift {
  /** where it comes from: "champion", "adventure", "foe" or "relic" */
  kind: string | null;
  /** a foe's text, as the player reads it who has it */
  asYours?: Described;
  champions: string[];
}

export interface Item extends Gift {
  keywords: string[];
  /** it stays on the card after the adventure */
  isPermanent: boolean;
}

export interface Adventure extends Named {
  description: string;
  /** "adventure", "monthly", "arcane" */
  kind: string;
  stars: number | null;
  region: string | null;
  /** a card */
  boss: string | null;
  powers: string[];
  /** the only ones that can go on it; empty for all */
  champions: string[];
  picture: string | null;
}

export interface Encounter extends Named {
  description: string;
  type: string | null;
  card: string | null;
  battles: { level: number; health: number | null; mana: number | null; powers: string[] }[];
  adventures: string[];
}

/** what players collect besides cards */
export interface Collectible extends Named {
  description: string;
  /** what it belongs to: "RUINATION COLLECTION" */
  collection: string | null;
  rarity: string | null;
  /** in coins, null for what is not in the store */
  price: number | null;
  /** the day it came out: "2021-11-23" */
  released: string | null;
  /** only there for a time */
  isLegacy: boolean;
  /** everybody has it from the start */
  isFree: boolean;
  /** false for what no player can own */
  isCollectible: boolean;
  picture: string | null;
}

/** a companion beside the board */
export interface Guardian extends Collectible {
  /** in front of its background */
  portrait: string | null;
  background: string | null;
  /** in a match */
  pictures: string[];
}

export interface Board extends Collectible {
  /** what shows while a match loads */
  background: string | null;
  /** in a match */
  pictures: string[];
}

export interface PlayerIcon extends Collectible {
  region: string | null;
}

/** everything there is, by file */
export interface Lists {
  cards: ListedCard[];
  champions: ListedChampion[];
  relics: Relic[];
  powers: Power[];
  items: Item[];
  adventures: Adventure[];
  guardians: Guardian[];
  boards: Board[];
  cardbacks: Collectible[];
  emotes: Collectible[];
  icons: PlayerIcon[];
  encounters: Encounter[];
  keywords: Keyword[];
  regions: Region[];
  sets: CardSet[];
  words: Word[];
}

/** everything about a thing, where the lists know less */
export interface Whole {
  cards: Card;
  champions: Champion;
}

export type FileKind = keyof Lists;

export type Thing = Lists[ThingKind][number];

/** a thing with the kind that it is of, by which its page is found */
export type Listed = { [K in ThingKind]: { kind: K; thing: Lists[K][number] } }[ThingKind];

/** the first version that has a file; the others are there from the start */
const SINCE: Partial<Record<FileKind, string>> = {
  champions: "2.13",
  powers: "2.13",
  items: "2.13",
  adventures: "2.13",
  encounters: "2.13",
  relics: "3.08",
};

/** whether a version ("lor/3.17.28") has the file */
export function hasFile(version: string, kind: FileKind) {
  const [, number] = version.split("/");
  return number === "latest" || byVersion(number, SINCE[kind] ?? "") >= 0;
}
