// What differs from game to game: its lists, whose names and pictures its models have, and how they stand on
// the stage. Each game has a file of its own (tft.ts, valorant.ts, two-xko.ts, runeterra.ts); everything else on
// the page is the same for all of them.
import type { ReadonlySignal } from "@preact/signals";
import type { ClipList } from "../../../lib/character/clips.ts";
import type { Translate } from "../../../lib/dict.ts";
import type { Outset } from "../../../lib/viewer/camera.ts";
import type { Form, ListedModel, Unit } from "./files.ts";
import { runeterraGame } from "./runeterra.ts";
import { tftGame } from "./tft.ts";
import { twoXkoGame } from "./two-xko.ts";
import { valorantGame } from "./valorant.ts";

/** how the tiles of a list look (components/ArtTile) */
export interface TileLook {
  /** how wide one is at least */
  width: number;
  /** how high its picture is for that */
  ratio: number;
  /** the classes of the link around it */
  look: string;
  /** there is no line about them */
  isNameOnly?: boolean;
  /** those of the picture */
  picture?: string;
}

/** a list of the overview */
export interface ModelList {
  /** the key of its title, and its name in the address */
  id: string;
  tile: TileLook;
  /** about how many it has: the page is as high before the list is there */
  count: number;
  /** the browser's own list gets slow with hundreds of names */
  isLong?: boolean;
  /** two of its units can have one name: what is said about them stands beside it */
  hasTwins?: boolean;
  /** none of its models moves: their parts take the room of the animations */
  isStill?: boolean;
  /** and nothing is under the stage that would play something */
  hasNoPlayer?: boolean;
  /** its models come in colours, for whose row there is room from the start */
  hasColours?: boolean;
  /** the key of the text of a filter by its headings, for a list with many: all guns, all fighters */
  filter?: string;
  /** that filter shows the pictures of the headings, and not a list of their names */
  hasFaces?: boolean;
}

/** units under one title */
export interface Heading {
  id: string;
  /** the game's name for it; without one the page has a text with this id */
  name?: string;
  lang?: string;
  /** the address of a small picture of it, which the filter shows in place of a list of names */
  picture?: string;
}

/** the units of a version, in the order of their lists, and the headings they stand under */
export interface Contents {
  units: Unit[];
  headings: Heading[];
}

/** what the files of a version say about its models */
export interface Names {
  versionName: ReadonlySignal<string>;
  /** the language they are in, and its lang attribute when it is not the page's */
  locale: ReadonlySignal<string>;
  lang: ReadonlySignal<string | undefined>;
  /** gets them; without a file the models it names have their keys as names. The models are asked for at the
   *  same time, for a game whose names need to know them */
  load: (asked: Promise<ListedModel[]>) => Promise<(models: ListedModel[]) => Contents>;
}

/** another page about the same thing */
export interface UnitLink {
  href: string;
  /** the key of its text */
  text: string;
}

export interface Game {
  /** the lists in the order they lie beside each other; the first one is what the plain page shows */
  lists: readonly ModelList[];
  /** `t` has the page's words, for what the game's files leave out */
  openNames: (version: string, ended: AbortSignal, t: Translate) => Names;
  linksOf: (version: string, unit: Unit, form: Form) => UnitLink[];
  /** the animations of a model as the player lists them */
  clipsOf: (model: ListedModel, unit: Unit, t: Translate) => ClipList;
  /** what its makers call it in the folders of its files: "shootergame". None for a game whose models have the plain
   *  places of their pictures (textures.ts) */
  project?: string;
  /** its models have surfaces and come in colours (painter.ts); others are drawn as League's champions are */
  hasSurfaces?: boolean;
  /** what is painted has no dark line around it, as 2XKO's fighters have */
  hasNoContours?: boolean;
  /** the side that a model is looked at from at first, and whether it hangs in the air; undefined for one
   *  that is looked at as all are */
  poseOf?: (model: ListedModel) => { start: Outset; isHanging?: boolean } | undefined;
}

const GAMES: Record<string, Game> = {
  tft: tftGame,
  val: valorantGame,
  "2xko": twoXkoGame,
  lor: runeterraGame,
};

/** the game of a version: "tft/latest" */
export const gameOf = (version: string): Game => GAMES[version.split("/")[0]] ?? tftGame;
