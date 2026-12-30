// The files of VALORANT, which CommunityDragon puts together from the game's own:
// cdragon/<kind>/<language>.json below a version of the game. A picture is null when the version does not
// have it: those before 11.02 have none.
import type { ListedIn } from "../../../lib/list-state.ts";
import type { ThingKind } from "./address.ts";
import type { AbilityUse, WeaponStats } from "./number-files.ts";

interface Named {
  /** the makers' name, the same in every language: "wushu" is Jett */
  id: string;
  name: string;
  /** the game's own number of it, which the Riot API and matches have too */
  uuid?: string;
}

interface InGame extends Named {
  /** the place in the game, whose folders say what belongs together (state/owners.ts) */
  asset: string;
}

type Picture = string | null;

/** a version whose numbers nobody could read has none of them */
export interface Ability extends Partial<AbilityUse> {
  /** the key players press at first */
  slot: "C" | "Q" | "E" | "X" | "passive";
  name: string;
  description: string;
  picture: Picture;
}

export interface Agent extends InGame {
  /** who they are */
  description: string;
  role: { id: string; name: string; description: string; icon: Picture };
  portraits: { full: Picture; icon: Picture };
  abilities: Ability[];
}

export interface Weapon extends InGame {
  class: { id: string; name: string };
  picture: Picture;
  /** in credits; it and the numbers are not there in a version whose numbers nobody could read */
  price?: number;
  stats?: WeaponStats;
}

export interface Level extends Named {
  /** counted from 1 */
  level: number;
  /** what is new; the game says it for very few */
  description: string;
  picture: Picture;
}

export interface Colour extends Named {
  /** "Variant 1 Kumo", "" for the skin as it is */
  colour: string;
  picture: Picture;
  /** a small picture to choose it with */
  swatch: Picture;
}

/** what the lists know of a skin: the light file has no more (lib/file-library), so a list that needs something else
 *  has to get it there first */
export interface ListedSkin extends InGame {
  weapon: string;
  theme: string | null;
  /** the one a weapon comes with */
  isStandard: boolean;
  picture: Picture;
  levels: Pick<Level, "level">[];
  /** the first one is the skin as it is */
  colours: (Pick<Colour, "id" | "swatch"> & Partial<Colour>)[];
}

export interface Skin extends ListedSkin {
  levels: Level[];
  colours: Colour[];
}

/** a skin line, such as Reaver */
export interface Theme extends InGame {
  skins: string[];
  /** as the store shows the bundle */
  picture: Picture;
}

export interface PlayerCard extends InGame {
  large: Picture;
  wide: Picture;
  small: Picture;
}

/** a spray, a buddy, a flex item or a currency */
export interface Pictured extends InGame {
  picture: Picture;
}

export interface Title extends InGame {
  /** what stands under the player's name */
  text: string;
}

export interface Border extends Pictured {
  /** the account's level from which a player has it */
  level: number;
}

export interface GameMap extends Pictured {
  /** "" for the small ones */
  coordinates: string;
  minimap: Picture;
}

export interface Mode extends Pictured {
  description: string;
  icon: Picture;
}

export interface Rank extends Named {
  /** the game counts with it, from Unranked to Radiant */
  number: number;
  picture: Picture;
  /** the triangles of an act rank */
  up: Picture;
  down: Picture;
}

export interface Shield extends InGame {
  description: string;
  icon: Picture;
}

/** what a pass gives */
export interface Reward {
  /** "skins", "currencies": as the files of the things are called */
  kind: string;
  /** null for the two that are in none of the files: "Random Title" and "Default Title" */
  id: string | null;
  name: string;
  picture: Picture;
  /** null where the files do not say how many */
  amount: number | null;
  /** everybody gets it, without buying the pass */
  isFree: boolean;
}

export interface PassLevel {
  /** what it takes to get here from the level before */
  xp: number;
  reward: Reward;
}

export interface Chapter {
  /** what comes after the last chapter */
  isEpilogue: boolean;
  levels: PassLevel[];
  /** what everybody gets at its end */
  rewards: Reward[];
}

/** what the lists know of a pass */
export interface ListedPass extends Named {
  /** "battlepass", "event" */
  type: string;
  /** the act, the event or the agent that it belongs to */
  of: { kind: "seasons" | "events" | "agents"; id: string } | null;
  chapters: Chapter[];
}

export interface Pass extends ListedPass, InGame {
  /** only few have one */
  picture: Picture;
}

/** a bundle of the shop. What is in it and what it costs is not in the files */
export interface Bundle extends InGame {
  /** "CAPSULE" */
  subtitle: string;
  /** texts of the shop, often empty */
  details: string;
  promotion: string;
  picture: Picture;
  /** the same at the front of the shop, and high instead of wide */
  featured: Picture;
  banner: Picture;
}

/** both in UTC: "2026-10-14T00:00:00Z" */
export interface Dates {
  start: string;
  end: string;
}

export interface RankBorder {
  level: number;
  /** how many it takes */
  wins: number;
  picture: Picture;
}

/** an act, or the season it is in: since 2025 a year has two of those with the same name */
export interface Season extends InGame, Dates {
  /** "V26 // ACT VI" of an act; the files have only "ACT VI" of many (lib/valorant-seasons) */
  name: string;
  /** "DEFIANCE" of a season */
  title: string;
  type: "act" | "episode" | "era";
  parent: string | null;
  /** none for a season that is not played itself */
  ranked: { borders: RankBorder[] } | null;
}

export interface GameEvent extends InGame, Dates {}

/** everything there is, by file */
export interface Lists {
  agents: Agent[];
  skins: ListedSkin[];
  weapons: Weapon[];
  themes: Theme[];
  cards: PlayerCard[];
  sprays: Pictured[];
  buddies: Pictured[];
  titles: Title[];
  borders: Border[];
  flex: Pictured[];
  maps: GameMap[];
  modes: Mode[];
  ranks: Rank[];
  shields: Shield[];
  currencies: Pictured[];
  passes: ListedPass[];
  bundles: Bundle[];
  seasons: Season[];
  events: GameEvent[];
}

/** everything about a thing, where the lists know less */
export interface Whole {
  skins: Skin;
  passes: Pass;
}

export type Thing = Lists[ThingKind][number];

/** a thing with the kind that it is of, by which its page is found */
export type Listed = ListedIn<Lists>;
