// The files of 2XKO, which CommunityDragon puts together from the game's own:
// cdragon/<kind>/<language>.json below a version of the game. Every version has all of them.
import type { ListedIn } from "../../../lib/list-state.ts";
import type { ThingKind } from "./address.ts";

interface Named {
  /** the same in every language: "ahri" */
  id: string;
  name: string;
}

/** what a fighter can do */
export interface Move extends Named {
  /** "normal", "superAssist"; null for a move of which the game's files do not say it */
  kind: string | null;
  /** its buttons (state/buttons.ts), null when the files do not say them */
  input: string | null;
  /** the same as players write it: "2S1", "j.H" */
  notation: string | null;
  description: string;
  /** what stands beside the name: what it costs, when it can be used */
  notes: string[];
  video: string | null;
  /** the ids of its attacks (state/frames.ts); older versions do not have it */
  frames?: string[];
}

/** a video of the game's list of commands */
export interface MoveVideo {
  input: string | null;
  notation: string | null;
  /** what the makers call it: "jS2" */
  label: string;
  /** the id of the move, when it is known */
  move: string | null;
  video: string;
}

/** a portrait's path, null for the few a version does not have */
type PortraitName = "small" | "large" | "wide";

export interface Fighter extends Named {
  nickname: string;
  /** how they fight */
  bio: string;
  /** who they are */
  story: string;
  portraits: Record<PortraitName, string | null>;
  /** the skin that they come in */
  skin: string | null;
  moves: Move[];
  videos: MoveVideo[];
  /** what they can pick up in the survival mode; older versions do not have it */
  augments: (Named & { description: string })[];
}

export interface Colour extends Named {
  isDefault: boolean;
  /** only the first one and a few others have one */
  picture: string | null;
}

/** what skins and collectibles have in common */
interface Collectible extends Named {
  description: string;
  /** the fighter it is about */
  fighter: string | null;
  rarity: string | null;
}

export interface Skin extends Collectible {
  fighter: string;
  /** the one a fighter comes with */
  isBase: boolean;
  picture: string | null;
  colours: Colour[];
}

export interface Taunt extends Collectible {
  picture: string | null;
}

export interface Sticker extends Collectible {
  picture: string | null;
  /** all pictures of a moving one, four in a row */
  sheet: string | null;
}

export interface PlayerCard extends Collectible {
  icon: string | null;
  /** null for a moving one, which has two parts */
  picture: string | null;
  background: string | null;
  foreground: string | null;
}

export type Title = Collectible;

export interface Clothes extends Collectible {
  /** where it goes: "hat" */
  part: string;
  picture: string | null;
}

export interface Emote extends Collectible {
  /** for two players */
  isGroup: boolean;
  picture: string | null;
}

export interface Finisher extends Collectible {
  picture: string | null;
  video: string | null;
}

export interface Stage extends Collectible {
  icon: string | null;
  picture: string | null;
}

/** a way in which two fighters work as a team */
export interface Fuse extends Named {
  description: string;
  /** false for one that can no longer be picked */
  isPlayable: boolean;
  icon: string | null;
}

/** everything there is, by file */
export interface Lists {
  fighters: Fighter[];
  skins: Skin[];
  taunts: Taunt[];
  stickers: Sticker[];
  cards: PlayerCard[];
  titles: Title[];
  avatar: Clothes[];
  emotes: Emote[];
  finishers: Finisher[];
  stages: Stage[];
  fuses: Fuse[];
}

export type Thing = Lists[ThingKind][number];

/** a thing with the kind that it is of, by which its page is found */
export type Listed = ListedIn<Lists>;
