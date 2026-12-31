// Which parts of a screen show. The files say what is hidden until the game needs it. That is the whole of a screen that
// opens on a key, such as the shop: the page opens it, with those of its closed scenes that have room beside each other.
import type { Part, Scene } from "./files.ts";
import {
  type Box,
  boxOf,
  isDrawn,
  overlapOf,
  type Placed,
  type Plan,
  withParents,
} from "./plan.ts";

/** what the visitor turned on and off, on top of what the files say */
export interface Looking {
  /** everything at once, whatever is hidden */
  isAll: boolean;
  /** single scenes and parts by their ids: shown, or hidden */
  scenes: ReadonlyMap<string, boolean>;
  parts: ReadonlyMap<string, boolean>;
  /** the states of buttons by their ids: "hover" */
  states: ReadonlyMap<string, string>;
}

/** as the files have it */
export const UNTOUCHED: Looking = {
  isAll: false,
  scenes: new Map(),
  parts: new Map(),
  states: new Map(),
};

const START = "default";

/** the state that a button has in the files */
export const firstState = ({ state = START }: Part) => state;

/** two scenes have room beside each other when they share no more than this much of the smaller one */
const SHARED = 0.1;

const areaOf = ({ w, h }: Box) => w * h;

/** the scenes that the page opens, by their ids; none where the files show something themselves */
export function openedIn(plan: Plan): ReadonlySet<string> {
  const drawn = new Map<Scene, Placed[]>(plan.scenes.map((scene) => [scene, []]));
  for (const placed of plan.parts.filter(isDrawn)) {
    drawn.get(placed.scene)?.push(placed);
  }
  const countOf = (scene: Scene) => drawn.get(scene)?.length ?? 0;
  const isShown = (scene: Scene) => withParents(plan, scene).every(({ hidden }) => !hidden);
  if (plan.scenes.some((scene) => isShown(scene) && drawn.get(scene)?.some(isOpen))) {
    return new Set();
  }

  /** with all scenes that come with it */
  const sizeOf = (root: Scene) =>
    plan.scenes
      .filter((scene) => withParents(plan, scene).includes(root))
      .reduce((sum, scene) => sum + countOf(scene), 0);
  const [main] = plan.scenes
    .filter(({ parent }) => !parent)
    .sort((one, other) => sizeOf(other) - sizeOf(one));
  if (!main) {
    return new Set();
  }

  const opened = new Set([main.id]);
  const taken: Box[] = [];
  const closed = plan.scenes
    .filter((scene) => scene.hidden && scene !== main && withParents(plan, scene).includes(main))
    .map((scene) => ({ scene, size: sizeOf(scene), box: boxOfScene(plan, scene) }))
    .sort((one, other) => other.size - one.size);
  for (const { scene, box } of closed) {
    const parents = withParents(plan, scene).slice(1);
    const isReached = parents.every(({ id, hidden }) => !hidden || opened.has(id));
    if (box && isReached && taken.every((other) => hasRoom(box, other))) {
      opened.add(scene.id);
      taken.push(box);
    }
  }
  return opened;
}

const isOpen = ({ part }: Placed) => !part.hidden;

const hasRoom = (one: Box, other: Box) => {
  const shared = overlapOf(one, other);
  return !shared || areaOf(shared) <= SHARED * Math.min(areaOf(one), areaOf(other));
};

/** what is to be seen of a scene once it is open, with those that come with it */
function boxOfScene(plan: Plan, root: Scene) {
  const isWith = (scene: Scene) => {
    const parents = withParents(plan, scene);
    const inside = parents.slice(0, parents.indexOf(root));
    return parents.includes(root) && inside.every(({ hidden }) => !hidden);
  };
  const parts = plan.parts.filter(
    (placed) => isDrawn(placed) && isOpen(placed) && isWith(placed.scene),
  );
  return boxOf(parts.flatMap(({ box }) => box ?? []));
}

/** whether a scene shows, with everything that it comes with */
export const isSceneOn = (
  plan: Plan,
  scene: Scene,
  opened: ReadonlySet<string>,
  { isAll, scenes }: Looking,
) =>
  withParents(plan, scene).every(
    ({ id, hidden }) => scenes.get(id) ?? (isAll || !hidden || opened.has(id)),
  );

/** whether a part shows in its scene */
export function isPartOn({ part, button }: Placed, { isAll, parts, states }: Looking) {
  const picked = parts.get(part.id);
  if (picked !== undefined) {
    return picked;
  }
  if (!button?.states) {
    return isAll || !part.hidden;
  }

  const first = firstState(button);
  const state = states.get(button.id) ?? first;
  const partsIn = (name: string) => button.states?.[name] ?? [];
  if (!partsIn(state).includes(part.id)) {
    return false;
  }
  // what only another state shows is hidden in the file as well
  return isAll || !part.hidden || !partsIn(first).includes(part.id);
}

/** the state of a button under the pointer, or pressed; many have none for it */
export function stateUnder(button: Part, pointer: "hover" | "clicked") {
  const first = firstState(button);
  const state = first === START ? pointer : `${first}${pointer}`;
  return button.states?.[state] ? state : first;
}

/** what is drawn, in that order */
export function shownIn(plan: Plan, opened: ReadonlySet<string>, looking: Looking): Placed[] {
  const open = new Set(
    plan.scenes.filter((scene) => isSceneOn(plan, scene, opened, looking)).map(({ id }) => id),
  );
  return plan.parts.filter(
    (placed) => isDrawn(placed) && open.has(placed.scene.id) && isPartOn(placed, looking),
  );
}

/** nothing of the screen shows until the game needs it, not even with the scenes that the page opens */
export const isBlank = (plan: Plan, opened: ReadonlySet<string>) =>
  shownIn(plan, opened, UNTOUCHED).length === 0;
