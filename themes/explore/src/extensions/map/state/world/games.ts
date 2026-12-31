// What differs between the games whose maps are .glb files: what their files call the maps, the headings they
// stand under, how a map is looked at when it opens, and the colours behind it. Each game has a file of its
// own (valorant.ts, two-xko.ts); everything else is the same for them. League's maps, which are put together
// here from the game's own files, are in ../viewer.ts.
import type { Box } from "../../../../lib/scene/sight.ts";
import type { Sky } from "../../../../lib/tiles/renderer.ts";
import type { OpenOverview } from "./overview.ts";
import { twoXkoWorlds } from "./two-xko.ts";
import { valorantWorlds } from "./valorant.ts";

/** a place on a map that players have a word for */
export interface Callout {
  name: string;
  position: number[];
  /** the lang attribute of the name, when it is not in the page's language */
  lang?: string;
  /** what the list of the maps calls it, when the name is in another language */
  english?: string;
}

/** a map as the version's list has it (cdragon/models/maps.json). Metres, with Y up */
export interface ListedWorld {
  key: string;
  /** the one that it has in the game's other files */
  id: string;
  /** in English */
  name: string;
  /** null for one that could not be made */
  file: string | null;
  bytes: number;
  camera: {
    position: number[];
    target: number[];
    /** how wide its view is, in degrees */
    fieldOfView?: number;
  };
  places?: Callout[];
}

/** what they say about one map */
export interface WorldWords {
  name: string;
  picture: string | null;
  /** its places by their English names */
  places?: Map<string, string>;
  /** not for matches of the usual kind: a place to practise, or the map of a mode of its own */
  isApart?: boolean;
}

/** what the game's files say about the maps in the visitor's language */
export interface WorldNames {
  names: Map<string, WorldWords>;
  /** the lang attribute of the names, when they are not in the page's language */
  lang: string | undefined;
}

export interface WorldGame {
  /** the map that the page opens with */
  first: string;
  /** the headings in their order: the keys of their texts */
  headings: string[];
  headingOf: (key: string, words: WorldWords | undefined) => string;
  loadNames: (version: string, ended: AbortSignal) => Promise<WorldNames>;
  /** players have words for the places on its maps */
  hasCallouts: boolean;
  /** the page about a map; undefined when the version has none */
  pageOf: (version: string, id: string) => string | undefined;
  /** the key of the text of the link to it */
  pageText: string;
  /** the camera that shows a map as a whole */
  openOverview: OpenOverview<ListedWorld>;
  /** where one may walk */
  areaOf: (world: ListedWorld) => Box;
  /** about how high the ground is at a place of a map, if the game's files tell */
  groundAt: (world: ListedWorld, x: number, z: number) => number | undefined;
  /** where one starts to walk while the camera shows the whole map, and which way one looks there: without
   *  that to where the most is to be seen */
  entranceOf: (world: ListedWorld) => { x: number; z: number; turn?: number };
  /** how far one sees when walking, in metres */
  far: number;
  sky: Sky;
  /** the keys of the texts that the game has words of its own for */
  texts: {
    title: string;
    filter: string;
    overview: string;
    reset: string;
    hint: string;
    hintTouch: string;
  };
}

const GAMES: Record<string, WorldGame> = { val: valorantWorlds, "2xko": twoXkoWorlds };

/** the game of a version: "val/latest" */
export const worldGameOf = (version: string): WorldGame =>
  GAMES[version.split("/")[0]] ?? valorantWorlds;
