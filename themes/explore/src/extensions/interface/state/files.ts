// The files of the interface as the server writes them (cdragon/interface/ below a patch of League).
import type { ListedIn } from "../../../lib/list-state.ts";

/** left, top, right, bottom */
export type Edges = [number, number, number, number];

/** a frame that can grow: its edges keep their size, and what is between them is stretched */
export interface Slices {
  /** in pixels of the picture */
  cut: Edges;
  /** in units of the screen */
  draw: Edges;
}

/** a film strip: its pictures lie in rows, one after the other */
export interface Frames {
  count: number;
  columns: number;
  /** in a second */
  fps: number;
}

/** what a patch did to a picture or a screen: "changed" when it looks different */
export type News = "new" | "changed";

/** changes.json: ids by what happened to them since the patch before. What is gone is in that one's files */
export interface ChangesFile {
  before: string;
  pictures: Record<News | "gone", string[]>;
  screens: Record<News | "gone", string[]>;
}

/** what the page adds to the files' lists */
interface WithNews {
  news?: News;
}

/** one of pictures.json */
export interface Picture extends WithNews {
  /** where it lies, without its ending: "assets/ux/itemshop/gold_icon" */
  id: string;
  name: string;
  /** the picture that it is cut out of, below the patch's folder */
  sheet: string;
  /** where on the sheet: left, top, width, height; none for all of it */
  box?: [number, number, number, number];
  width: number;
  height: number;
  slices?: Slices;
  frames?: Frames;
  /** "lol" or "tft", where it is known */
  game?: string;
  /** the makers' folder of a game mode: "cherry" */
  mode?: string;
  /** the ids of those that show it */
  screens: string[];
}

/** one of screens.json */
export interface ListedScreen extends WithNews {
  id: string;
  name: string;
  game?: string;
  mode?: string;
  /** how many parts it has */
  elements: number;
  size: [number, number];
  /** the id of the picture that says most about it */
  picture?: string;
}

/** a part of a screen */
export interface Part {
  id: string;
  /** "icon", "text", "button" and so on, or a number where nobody knows the makers' word */
  kind: string;
  layer: number;
  hidden?: boolean;
  /** left, top, width, height */
  rect?: [number, number, number, number];
  /** the size of the screen that the rect is for, when it is not the file's */
  size?: [number, number];
  /** which share of the room that is left over goes to its left and top; four numbers say it for both corners */
  anchor?: number[];
  picture?: string;
  /** in place of those of the picture */
  slices?: Slices;
  /** red, green, blue and how solid it is, from 0 to 255 */
  color?: [number, number, number, number];
  flip?: "x" | "y" | "xy";
  /** its words in the texts */
  key?: string;
  font?: number;
  /** 0 starts, 1 is in the middle, 2 ends */
  align?: [number, number];
  /** the parts that belong to it */
  parts?: string[];
  /** where a button answers to the pointer */
  hit?: string;
  /** how a button starts, and the parts that each state shows */
  state?: string;
  states?: Record<string, string[]>;
  /** the scene that shows only inside of its rect */
  clip?: string;
}

/** parts that open and close together */
export interface Scene {
  id: string;
  layer: number;
  parent?: string;
  hidden?: boolean;
  /** in the order in which they are drawn */
  elements: Part[];
}

/** screens/<id>.json; the scenes are in the order in which they are drawn */
export interface ScreenFile {
  size: [number, number];
  scenes: Scene[];
}

/** <language>.json, by the keys in the parts */
export interface TextsFile {
  texts: Record<string, string>;
}

/** the two lists */
export interface Lists {
  pictures: Picture[];
  screens: ListedScreen[];
}

export type Listed = ListedIn<Lists>;
