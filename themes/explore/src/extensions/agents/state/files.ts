// The files of VALORANT, which CommunityDragon puts together from the game's own:
// cdragon/<kind>/<language>.json below a version of the game. A picture is null when the version does not
// have it: those before 11.02 have none.
import type { ListedIn } from "../../../lib/list-state.ts";
import type { ThingKind } from "./address.ts";

interface Named {
  /** the makers' name, the same in every language: "wushu" is Jett */
  id: string;
  name: string;
}

interface InGame extends Named {
  /** the place in the game, whose folders say what belongs together (state/owners.ts) */
  asset: string;
}

type Picture = string | null;

export interface Ability {
  /** the key players press at first */
  slot: "C" | "Q" | "E" | "X" | "passive";
  name: string;
  description: string;
  picture: Picture;
}

export type RoleId = "duelist" | "initiator" | "controller" | "sentinel";

export interface Agent extends InGame {
  /** who they are */
  description: string;
  role: { id: RoleId; name: string; description: string; icon: Picture };
  portraits: { full: Picture; icon: Picture };
  abilities: Ability[];
}

export type ClassId = "sidearm" | "smg" | "shotgun" | "rifle" | "sniper" | "heavy" | "melee";

export interface Weapon extends InGame {
  class: { id: ClassId; name: string };
  picture: Picture;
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

export interface Skin extends InGame {
  weapon: string;
  theme: string | null;
  /** the one a weapon comes with */
  isStandard: boolean;
  picture: Picture;
  levels: Level[];
  /** the first one is the skin as it is */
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

/** everything there is, by file */
export interface Lists {
  agents: Agent[];
  skins: Skin[];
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
}

export type Thing = Lists[ThingKind][number];

/** a thing with the kind that it is of, by which its page is found */
export type Listed = ListedIn<Lists>;
