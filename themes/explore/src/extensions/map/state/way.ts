// The two ways in which a map of League is drawn: from its tiles (tiled.ts), which any machine can do, and all of it
// at once (whole.ts), for the patches and the maps that have no tiles. Each has a canvas of its own.
import type { Shot } from "../../../lib/scene/view.ts";
import type { Ground } from "./flight.ts";
import type { Choices, Layers } from "./layers.ts";

/** what the page needs to know of a map, however it is drawn */
export interface MapFacts {
  id: string;
  choices: Choices;
  ground: Ground;
  /** its file has nothing to draw */
  isEmpty: boolean;
}

/** why there is no map. "untiled" is one that can only be drawn whole, and "tooLarge" one that is too much for this
 *  machine like that */
export type Trouble = "missing" | "failed" | "untiled" | "tooLarge";

/** what a way tells the page */
export interface Host {
  onProgress(share: number): void;
  /** the map is known: the camera can go to its place, and the visitor can pick a version */
  onMap(facts: MapFacts): void;
  /** it stands, and only gets finer from here on */
  onStands(): void;
  onTrouble(trouble: Trouble): void;
  /** asks for another picture */
  redraw(): void;
}

/** what a picture shows */
export interface MapScene {
  /** where the camera is, in League's units */
  shot: Shot;
  layers: Layers;
  /** the map's clock */
  seconds: number;
}

export interface Way {
  /** begins with a map; stops when `stopped` does. `isForced` draws it even when it seems too large */
  open(id: string, stopped: AbortSignal, isForced?: boolean): void;
  /** says whether the next picture should follow at once */
  draw(scene: MapScene): boolean;
  /** hands the visitor what shows as a .glb; undefined for a way that leaves that to the server */
  save?(name: string, onProgress: (done: number, total: number) => void): Promise<number>;
  /** nobody looks: it asks for no more files until the next picture */
  rest?(): void;
  dispose(): void;
}
