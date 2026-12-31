// Where the parts of a screen stand. Its files are written for a monitor of one form, and say of each part which edge
// of a wider one it keeps to: the page draws it as such a monitor shows it, twice as wide as high at most.
import type { Part, Scene, ScreenFile } from "./files.ts";

/** a place in the units of the screen */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** a part with its place */
export interface Placed {
  part: Part;
  scene: Scene;
  /** undefined for a part that has none, not even by the parts in it */
  box?: Box;
  /** how much larger than in its file it is drawn */
  scale: number;
  /** the button that shows it in some of its states */
  button?: Part;
  /** it shows only inside of this place; most parts have none */
  clip?: Box;
}

/** a screen as it can be drawn */
export interface Plan {
  width: number;
  height: number;
  /** in the order in which they are drawn */
  scenes: Scene[];
  parts: Placed[];
  byId: Map<string, Placed>;
  sceneById: Map<string, Scene>;
}

/** the monitor that most people have */
const WIDE = 16 / 9;

/** two screens have no size: most have this one */
const USUAL: [number, number] = [1600, 1200];
const SMALLEST = 2;

/** the parts of all scenes with their places */
export function planOf(file: ScreenFile): Plan {
  const size = Math.min(...file.size) < SMALLEST ? USUAL : file.size;
  const height = size[1];
  const width = Math.max(size[0], Math.round(height * WIDE));

  const parts = file.scenes.flatMap((scene) =>
    scene.elements.map((part): Placed => ({ part, scene, ...placeOf(part, size, width, height) })),
  );
  const byId = new Map(parts.map((placed) => [placed.part.id, placed]));
  for (const { part } of parts) {
    for (const id of Object.values(part.states ?? {}).flat()) {
      const shown = byId.get(id);
      if (shown) {
        shown.button ??= part;
      }
    }
  }

  // what has no place of its own stands where its parts do
  for (const placed of parts) {
    placed.box ??= boxAround(placed.part, byId);
  }

  const sceneById = new Map(file.scenes.map((scene) => [scene.id, scene]));
  const plan = { width, height, scenes: file.scenes, parts, byId, sceneById };
  const clips = clipsOf(plan);
  for (const placed of parts) {
    placed.clip = clips.get(placed.scene.id);
  }
  return plan;
}

/** the file's place, made larger with the monitor and moved to the edge that the part keeps to */
function placeOf(part: Part, size: [number, number], width: number, height: number) {
  const { rect, anchor = [0, 0] } = part;
  const [fileWidth, fileHeight] = part.size ?? size;
  const scale = Math.min(width / fileWidth, height / fileHeight);
  if (!rect) {
    return { scale };
  }
  const [left, top, w, h] = rect;
  const [x, y, right = x, bottom = y] = anchor;
  const spareWidth = width - fileWidth * scale;
  const spareHeight = height - fileHeight * scale;
  const box: Box = {
    x: left * scale + spareWidth * x,
    y: top * scale + spareHeight * y,
    w: w * scale + spareWidth * (right - x),
    h: h * scale + spareHeight * (bottom - y),
  };
  return { box, scale };
}

/** a button is where it answers to the pointer */
function boxAround({ hit, parts = [] }: Part, byId: Map<string, Placed>) {
  const region = hit && byId.get(hit)?.box;
  return region || boxOf(parts.flatMap((id) => byId.get(id)?.box ?? []));
}

/** the box around several, undefined for none */
export function boxOf(boxes: Box[]): Box | undefined {
  if (boxes.length === 0) {
    return undefined;
  }
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  const right = Math.max(...boxes.map((box) => box.x + box.w));
  const bottom = Math.max(...boxes.map((box) => box.y + box.h));
  return { x, y, w: right - x, h: bottom - y };
}

/** what two boxes have in common, nothing when they do not touch */
export function overlapOf(one: Box, other: Box): Box | undefined {
  const x = Math.max(one.x, other.x);
  const y = Math.max(one.y, other.y);
  const w = Math.min(one.x + one.w, other.x + other.w) - x;
  const h = Math.min(one.y + one.h, other.y + other.h) - y;
  return w > 0 && h > 0 ? { x, y, w, h } : undefined;
}

/** whether there is something to see of a part: a picture or words */
export const isDrawn = ({ part, box }: Placed) =>
  box !== undefined && (part.picture !== undefined || part.key !== undefined);

/** the places inside of which the scenes show, by their ids. One that opens with another is cut off with it */
function clipsOf(plan: Plan) {
  const own = new Map<string, Box>();
  for (const { part, box } of plan.parts) {
    if (part.clip && box && !part.hidden) {
      own.set(part.clip, box);
    }
  }

  const clips = new Map<string, Box>();
  for (const scene of plan.scenes) {
    const [first, ...others] = withParents(plan, scene).flatMap(({ id }) => own.get(id) ?? []);
    if (first) {
      const nothing = { ...first, w: 0, h: 0 };
      const clip = others.reduce((inside, box) => overlapOf(inside, box) ?? nothing, first);
      clips.set(scene.id, clip);
    }
  }
  return clips;
}

/** a scene and those that it opens with, from the inside out */
export function withParents({ sceneById }: Plan, scene: Scene): Scene[] {
  const all: Scene[] = [];
  for (
    let one: Scene | undefined = scene;
    one && !all.includes(one);
    one = one.parent ? sceneById.get(one.parent) : undefined
  ) {
    all.push(one);
  }
  return all;
}
