// What a figure does at a moment of its animation: which of its parts show, and which of its states hold.
import { nameHash } from "../scene/name-hash.ts";
import type { Clip } from "./clips.ts";
import type { Situation } from "./drivers.ts";
import type { Figure } from "./figure.ts";
import type { MeshPart } from "./skn.ts";
import { isShownIn, type SkinState } from "./states.ts";

/** the game counts a clip's frames at this rate */
const FRAMES_PER_SECOND = 30;

/** the animation it plays, and how far that is */
export interface Act extends Omit<Situation, "clip" | "isShown"> {
  clip: Clip | undefined;
}

export interface Moment {
  parts: MeshPart[];
  now: Situation;
  states: SkinState[];
}

const NOTHING: ReadonlyMap<string, boolean> = new Map();

/** `switched` are the parts somebody switched on or off, by name: nothing else changes those */
export function momentOf(
  { mesh, look, states }: Pick<Figure, "mesh" | "look" | "states">,
  { clip, ...act }: Act,
  switched = NOTHING,
): Moment {
  const frame = (act.time * FRAMES_PER_SECOND) | 0;
  /** as the skin and the clip have it */
  const isOn = (part: MeshPart) => {
    const name = part.name.toLowerCase();
    let isShown = !look.hidden.has(name);
    for (const change of clip?.partChanges ?? []) {
      if (frame >= change.from && frame <= change.to) {
        isShown = (isShown || change.shown.includes(name)) && !change.hidden.includes(name);
      }
    }
    return isShown;
  };
  const on = new Set(mesh.parts.filter((part) => switched.get(part.name) ?? isOn(part)));

  const numbers = new Set([...on].map(({ name }) => nameHash(name)));
  const now = { ...act, clip: clip?.name ?? "", isShown: (part: number) => numbers.has(part) };
  const held = states.filter(({ holds }) => holds(now));
  const parts = mesh.parts.filter((part) => {
    const isShown = on.has(part);
    return switched.has(part.name) ? isShown : isShownIn(held, nameHash(part.name), isShown);
  });
  return { parts, now, states: held };
}
