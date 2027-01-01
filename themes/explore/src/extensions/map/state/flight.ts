// The camera over a map. Dragging takes hold of the ground, the wheel or two fingers go nearer to what is
// under them, the right button, Shift or a twist of two fingers turns the view. From the keyboard: arrows
// or WASD move, Q and E turn, + and - zoom, 0 goes back to the whole map.
import { axes, type Shot, type View, viewFrom } from "../../../lib/scene/view.ts";

/** how the camera looks at the ground */
export interface Lens {
  /** the height of what it sees, in radians */
  angle: number;
  /** how far it may tilt: from close to the ground to straight down */
  tilts: [number, number];
  /** the nearest it goes */
  nearest: number;
  /** what is nearer than this is not seen */
  near: number;
}

/** about the game's, in League's units: a champion is about 180 high */
const LENS: Lens = { angle: 0.7, tilts: [0.12, 1.55], nearest: 250, near: 8 };
/** the game looks from the south, this steep */
const START = { turn: Math.PI, tilt: 0.98 };
const TURN_SPEED = 0.006;
const ZOOM_SPEED = 0.0015;
/** how quickly it comes to where it is going, by the second */
const EASE = 12;
/** seconds of a drag's speed it goes on for */
const GLIDE = 0.22;
/** what the keys do in a second: move by this share of the distance, turn, and zoom */
const KEY_MOVE = 0.9;
const KEY_TURN = 1.4;
const KEY_ZOOM = 1.6;
/** a picture this wide for its height shows the whole of a map from its start; a narrower one from further away */
const ROOMY = 1.1;
/** how far the camera is from a place that one looks for, in League's units: a tower and what is round it */
const PLACE_DISTANCE = 2600;
/** a ray that hardly comes down would take hold of a place far behind the map */
const SHALLOWEST = 0.08;

/** where the camera is */
export interface Stand {
  /** the place on the ground it looks at: x and z of the viewer's space */
  x: number;
  z: number;
  distance: number;
  turn: number;
  tilt: number;
}

/** what the camera flies over */
export interface Ground {
  /** the lowest and the highest x and z of where the game is played */
  low: number[];
  high: number[];
  height: number;
  /** how far away the farthest of its scenery is */
  far: number;
  /** League's, unless it says otherwise */
  lens?: Lens;
  /** where the camera is at the start; without it the whole of the ground is in view */
  start?: Stand;
}

export type Flight = ReturnType<typeof createFlight>;

/** the camera of a canvas; `redraw` asks for a frame, `onRest` runs when it has stopped */
export function createFlight(
  canvas: HTMLElement,
  { redraw, onRest, signal }: { redraw(): void; onRest(): void; signal: AbortSignal },
) {
  let ground: Ground = { low: [0, 0], high: [1, 1], height: 0, far: 1 };
  let lens = LENS;
  let whole: Stand = { x: 0, z: 0, distance: 1, ...START };
  let now = whole;
  let goal = whole;
  /** where it was when `onRest` last heard of it */
  let rested = whole;
  const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** the fingers (or the mouse) on the canvas */
  const pointers = new Map<number, { x: number; y: number }>();
  const held = new Set<string>();
  /** how fast the ground moved under the last drag, by the second */
  let speed = [0, 0];
  let lastMove = 0;

  const listen = <Name extends keyof HTMLElementEventMap>(
    name: Name,
    handler: (e: HTMLElementEventMap[Name]) => void,
  ) => canvas.addEventListener(name, handler, { signal, passive: false });

  /** keeps the camera over the map and out of the ground */
  function within(stand: Stand): Stand {
    const clamp = (value: number, low: number, high: number) =>
      Math.min(high, Math.max(low, value));
    return {
      x: clamp(stand.x, ground.low[0], ground.high[0]),
      z: clamp(stand.z, ground.low[1], ground.high[1]),
      distance: clamp(stand.distance, lens.nearest, whole.distance * 1.6),
      turn: stand.turn,
      tilt: clamp(stand.tilt, ...lens.tilts),
    };
  }

  /** goes there at once, as under a finger */
  function put(stand: Partial<Stand>) {
    now = within({ ...now, ...stand });
    goal = now;
    redraw();
  }

  /** flies there */
  function go(stand: Partial<Stand>) {
    goal = within({ ...goal, ...stand });
    if (isCalm) {
      now = goal;
    }
    redraw();
  }

  /** the ground under a place of the canvas, counted from the one the camera looks at, for each unit of
   *  distance */
  function under({ x, y }: { x: number; y: number }) {
    const box = canvas.getBoundingClientRect();
    const half = Math.tan(lens.angle / 2);
    const across = ((x - box.left) / box.width) * 2 - 1;
    const upward = 1 - ((y - box.top) / box.height) * 2;
    const [right, up, back] = axes(now.turn, now.tilt);
    const wide = (half * box.width) / box.height;
    const ray = back.map((value, k) => right[k] * across * wide + up[k] * upward * half - value);
    const steps = back[1] / Math.max(SHALLOWEST, -ray[1]);
    return [back[0] + ray[0] * steps, back[2] + ray[2] * steps];
  }

  /** nearer or farther with the ground under `place` staying where it is */
  function zoom(factor: number, place: { x: number; y: number }, move: typeof go) {
    const from = move === go ? goal : now;
    const { distance } = within({ ...from, distance: from.distance * factor });
    const [x, z] = under(place);
    const nearer = from.distance - distance;
    move({ x: from.x + x * nearer, z: from.z + z * nearer, distance });
  }

  function drag(from: { x: number; y: number }, to: { x: number; y: number }) {
    const [before, after] = [under(from), under(to)];
    const [x, z] = before.map((value, k) => (value - after[k]) * now.distance);
    const passed = Math.max(0.008, (performance.now() - lastMove) / 1000);
    lastMove = performance.now();
    speed = [x / passed, z / passed];
    put({ x: now.x + x, z: now.z + z });
  }

  const rotate = (x: number, y: number) =>
    put({ turn: now.turn - x * TURN_SPEED, tilt: now.tilt + y * TURN_SPEED });

  listen("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    speed = [0, 0];
    put({});
  });
  listen("pointermove", (e) => {
    const last = pointers.get(e.pointerId);
    if (last === undefined) {
      return;
    }
    const place = { x: e.clientX, y: e.clientY };
    const other = [...pointers].find(([id]) => id !== e.pointerId)?.[1];
    pointers.set(e.pointerId, place);

    if (other) {
      const middle = (point: { x: number; y: number }) => ({
        x: (point.x + other.x) / 2,
        y: (point.y + other.y) / 2,
      });
      drag(middle(last), middle(place));
      zoom(sizeOf(last, other) / Math.max(1, sizeOf(place, other)), middle(place), put);
      put({ turn: now.turn + turnBetween(headingOf(other, last), headingOf(other, place)) });
    } else if (e.buttons === 2 || e.shiftKey) {
      rotate(place.x - last.x, place.y - last.y);
    } else {
      drag(last, place);
    }
  });
  const release = (e: PointerEvent) => {
    if (!pointers.delete(e.pointerId) || pointers.size > 0) {
      return;
    }
    // a hand that had stopped lets go of a map that lies still
    const isMoving = performance.now() - lastMove < 60 && !isCalm;
    if (isMoving) {
      go({ x: now.x + speed[0] * GLIDE, z: now.z + speed[1] * GLIDE });
    } else {
      redraw();
    }
  };
  listen("pointerup", release);
  listen("pointercancel", release);
  listen("contextmenu", (e) => e.preventDefault());
  listen("dblclick", (e) => zoom(0.45, { x: e.clientX, y: e.clientY }, go));
  listen("wheel", (e) => {
    e.preventDefault();
    const pixels = e.deltaY * (e.deltaMode === 1 ? 20 : 1);
    zoom(Math.exp(pixels * ZOOM_SPEED), { x: e.clientX, y: e.clientY }, go);
  });

  listen("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) {
      return;
    }
    if (e.key === "0") {
      go(whole);
    } else if (KEYS[e.code]) {
      held.add(e.code);
      redraw();
    } else {
      return;
    }
    e.preventDefault();
    // the page has keys of its own
    e.stopPropagation();
  });
  listen("keyup", (e) => held.delete(e.code));
  listen("focusout", () => held.clear());

  function rest() {
    if (now !== rested) {
      rested = now;
      onRest();
    }
  }

  /** what the keys held down do in so many seconds */
  function steer(seconds: number) {
    let [ahead, aside, turn, zoomed] = [0, 0, 0, 0];
    for (const code of held) {
      const key = KEYS[code];
      ahead += key.ahead ?? 0;
      aside += key.aside ?? 0;
      turn += key.turn ?? 0;
      zoomed += key.zoom ?? 0;
    }
    const [sin, cos] = [Math.sin(now.turn), Math.cos(now.turn)];
    const step = now.distance * KEY_MOVE * seconds;
    put({
      x: now.x + (aside * cos - ahead * sin) * step,
      z: now.z + (-aside * sin - ahead * cos) * step,
      turn: now.turn + turn * KEY_TURN * seconds,
      distance: now.distance * Math.exp(zoomed * KEY_ZOOM * seconds),
    });
  }

  return {
    /** moves on by so many seconds; whether it is still on its way */
    move(seconds: number) {
      if (held.size > 0) {
        steer(seconds);
        return true;
      }
      if (now === goal) {
        // a hand that holds it still has not let go yet
        if (pointers.size === 0) {
          rest();
        }
        return false;
      }

      const share = 1 - Math.exp(-EASE * seconds);
      const between = (from: number, to: number) => from + (to - from) * share;
      now = {
        x: between(now.x, goal.x),
        z: between(now.z, goal.z),
        distance: between(now.distance, goal.distance),
        turn: between(now.turn, goal.turn),
        tilt: between(now.tilt, goal.tilt),
      };

      const isThere =
        Math.abs(now.distance - goal.distance) < goal.distance * 0.0005 &&
        Math.hypot(now.x - goal.x, now.z - goal.z) < goal.distance * 0.0005 &&
        Math.abs(now.turn - goal.turn) + Math.abs(now.tilt - goal.tilt) < 0.0005;
      if (isThere) {
        now = goal;
        rest();
      }
      return !isThere;
    },
    /** a new map: looks at the whole of it, or from where it is told */
    land(on: Ground, stand: Stand | undefined) {
      ground = on;
      lens = on.lens ?? LENS;
      whole = wholeOf(on, lens.angle, canvas.clientWidth / Math.max(1, canvas.clientHeight));
      put(stand ?? whole);
      rested = now;
    },
    reset: () => go({ ...whole, turn: goal.turn + turnBetween(goal.turn, whole.turn) }),
    /** flies to a place on the ground, and no farther away from it than one is now */
    flyTo: ({ x, z }: { x: number; z: number }) =>
      go({ x, z, distance: Math.min(goal.distance, PLACE_DISTANCE) }),
    zoomBy(factor: number) {
      const box = canvas.getBoundingClientRect();
      zoom(factor, { x: box.left + box.width / 2, y: box.top + box.height / 2 }, go);
    },
    /** it goes round without an end */
    turnBy(angle: number) {
      go({ turn: goal.turn + angle });
      return true;
    },
    /** undefined while it shows the whole map, as it does at the start */
    stand: () => (isSame(goal, whole) ? undefined : goal),
    shot,
    look: (aspect: number): View => viewFrom(shot(aspect)),
  };

  /** what it sees now, on a picture that is so wide for its height */
  function shot(aspect: number): Shot {
    return {
      target: [now.x, ground.height, now.z],
      turn: now.turn,
      tilt: now.tilt,
      distance: now.distance,
      angle: lens.angle,
      aspect,
      near: Math.max(lens.near, now.distance / 60),
      far: ground.far + now.distance * 4,
    };
  }
}

/** where one sees a place of League from close by, the way the game looks at it */
export const standAt = ({ x, z }: { x: number; z: number }): Stand => ({
  ...START,
  x,
  z,
  distance: PLACE_DISTANCE,
});

/** the keys by where they are on the keyboard */
const KEYS: Record<string, { ahead?: number; aside?: number; turn?: number; zoom?: number }> = {
  ArrowUp: { ahead: 1 },
  KeyW: { ahead: 1 },
  ArrowDown: { ahead: -1 },
  KeyS: { ahead: -1 },
  ArrowLeft: { aside: -1 },
  KeyA: { aside: -1 },
  ArrowRight: { aside: 1 },
  KeyD: { aside: 1 },
  KeyQ: { turn: -1 },
  KeyE: { turn: 1 },
  Equal: { zoom: -1 },
  NumpadAdd: { zoom: -1 },
  Minus: { zoom: 1 },
  NumpadSubtract: { zoom: 1 },
};

/** where the whole of the map is in view, from so high an angle, on a picture that is so wide for its height */
function wholeOf({ low, high, start }: Ground, angle: number, aspect: number): Stand {
  if (start) {
    return { ...start, distance: start.distance * Math.max(1, ROOMY / aspect) };
  }
  const [wide, deep] = [high[0] - low[0], high[1] - low[1]];
  const half = Math.tan(angle / 2);
  // the far side is smaller and the near side larger than the middle: a little more than half is enough
  const height = (deep / 2) * Math.sin(START.tilt) + (deep / 2) * Math.cos(START.tilt) * half;
  return {
    ...START,
    x: (low[0] + high[0]) / 2,
    z: (low[1] + high[1]) / 2,
    distance: Math.max(height / half, (wide * 0.56) / (half * aspect)),
  };
}

const isSame = (one: Stand, other: Stand) =>
  Math.hypot(one.x - other.x, one.z - other.z) < one.distance * 0.01 &&
  Math.abs(one.distance - other.distance) < one.distance * 0.01 &&
  Math.abs(one.tilt - other.tilt) < 0.01 &&
  Math.abs(turnBetween(one.turn, other.turn)) < 0.01;

const sizeOf = (one: { x: number; y: number }, other: { x: number; y: number }) =>
  Math.hypot(one.x - other.x, one.y - other.y);

const headingOf = (from: { x: number; y: number }, to: { x: number; y: number }) =>
  Math.atan2(to.y - from.y, to.x - from.x);

/** the shorter way round from one heading to another */
export function turnBetween(from: number, to: number) {
  const turn = (to - from) % (2 * Math.PI);
  if (turn > Math.PI) {
    return turn - 2 * Math.PI;
  }
  return turn < -Math.PI ? turn + 2 * Math.PI : turn;
}
