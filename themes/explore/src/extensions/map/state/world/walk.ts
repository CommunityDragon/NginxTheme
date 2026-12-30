// Walking through a map at the height of a player's eyes. With a mouse: WASD or the arrows walk, moving it
// looks round, held down or after a click that hands it over to the map. With fingers: one on the left half
// walks, one on the right half looks round. Nothing is in the way, but the feet stay on the ground.
import type { Signal } from "@preact/signals";
import type { Box } from "../../../../lib/scene/sight.ts";
import type { Shot } from "../../../../lib/scene/view.ts";
import type { Floors } from "./floors.ts";

/** how high the eyes are over the feet, in metres */
export const EYES = 1.65;
/** the height of what they see, in radians */
const ANGLE = 1.15;
/** on a picture that is higher than wide they see less to the sides, but at least so much */
const LEAST_WIDE = 0.95;
/** metres in a second, walking and running */
const PACE = 5.4;
const FAST = 11;
/** how quickly one is at that pace, and how quickly the feet find the ground, by the second */
const START = 9;
const FALL = 11;
/** radians for a pixel, and for a second that a key is down */
const LOOK_SPEED = { mouse: 0.0024, touch: 0.0055 };
const KEY_TURN = 1.8;
/** straight up or down flips the view over */
const STEEPEST = 1.45;
/** a finger this far from where it came down walks at the full pace, in pixels */
export const STICK = 48;
/** a press that moved less than this is a click */
const CLICK = 5;
/** so slow is standing */
const STILL = 0.02;

/** where the eyes are and where they look */
export interface Eyes {
  place: number[];
  turn: number;
  tilt: number;
}

/** the finger that walks: where it came down on the pad, and how far it is from there, -1 to 1 */
export interface Stick {
  left: number;
  top: number;
  x: number;
  y: number;
}

interface Options {
  /** says where that finger is */
  stick: Signal<Stick | undefined>;
  redraw(): void;
  /** runs when one stands still again */
  onRest(): void;
  /** Escape was pressed */
  onLeave(): void;
  signal: AbortSignal;
}

export type Walk = ReturnType<typeof createWalk>;

/** the eyes of who walks; `pad` is over the picture and takes the keys, the mouse and the fingers */
export function createWalk(pad: HTMLElement, { stick, redraw, onRest, onLeave, signal }: Options) {
  let eyes: Eyes = { place: [0, 0, 0], turn: 0, tilt: 0 };
  let area: Box = { low: [0, 0, 0], high: [0, 0, 0] };
  let floors: Floors | undefined;
  /** the height of the ground they are on */
  let ground = 0;
  let velocity = [0, 0];
  const held = new Set<string>();
  /** the pointers on the pad: the one that walks has the stick, any other looks round */
  const pointers = new Map<number, { x: number; y: number; moved: number }>();
  let walking = -1;

  const listen = <Name extends keyof HTMLElementEventMap>(
    name: Name,
    handler: (e: HTMLElementEventMap[Name]) => void,
  ) => pad.addEventListener(name, handler, { signal, passive: false });
  const isLocked = () => document.pointerLockElement === pad;

  function look(x: number, y: number, speed: number) {
    eyes = {
      ...eyes,
      turn: eyes.turn - x * speed,
      tilt: Math.min(STEEPEST, Math.max(-STEEPEST, eyes.tilt + y * speed)),
    };
    redraw();
  }

  listen("pointerdown", (e) => {
    pad.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: 0 });
    const box = pad.getBoundingClientRect();
    const isLeft = e.clientX < box.left + box.width * 0.45;
    if (e.pointerType === "touch" && isLeft && walking < 0) {
      walking = e.pointerId;
      stick.value = { left: e.clientX - box.left, top: e.clientY - box.top, x: 0, y: 0 };
    }
  });
  listen("pointermove", (e) => {
    const last = pointers.get(e.pointerId);
    if (isLocked()) {
      look(e.movementX, e.movementY, LOOK_SPEED.mouse);
    } else if (last && e.pointerId === walking) {
      steer(e.clientX - last.x, e.clientY - last.y);
    } else if (last) {
      const [x, y] = [e.clientX - last.x, e.clientY - last.y];
      const moved = last.moved + Math.hypot(x, y);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, moved });
      look(x, y, e.pointerType === "touch" ? LOOK_SPEED.touch : LOOK_SPEED.mouse);
    }
  });

  /** the finger that walks is so many pixels from where it came down */
  function steer(x: number, y: number) {
    const far = Math.max(1, Math.hypot(x, y) / STICK);
    if (stick.value) {
      stick.value = { ...stick.value, x: x / STICK / far, y: y / STICK / far };
    }
    redraw();
  }

  const release = (e: PointerEvent) => {
    const last = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (e.pointerId === walking) {
      walking = -1;
      stick.value = undefined;
    }
    const isClick = e.type === "pointerup" && e.pointerType === "mouse" && e.button === 0;
    if (last && isClick && last.moved < CLICK && !isLocked()) {
      // some browsers have a promise, which fails when the visitor just gave the mouse back
      Promise.resolve(pad.requestPointerLock?.()).catch(() => undefined);
    }
    redraw();
  };
  listen("pointerup", release);
  listen("pointercancel", release);
  listen("contextmenu", (e) => e.preventDefault());
  listen("wheel", (e) => {
    if (isLocked()) {
      e.preventDefault();
    }
  });

  listen("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) {
      return;
    }
    if (e.key === "Escape") {
      onLeave();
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
  listen("focusout", () => {
    held.clear();
    redraw();
  });

  /** what the keys and the finger want: how fast ahead and aside, -1 to 1, and which way to turn */
  function wish() {
    const { x = 0, y = 0 } = stick.value ?? {};
    let [ahead, aside, turn] = [-y, x, 0];
    for (const code of held) {
      const key = KEYS[code];
      ahead += key.ahead ?? 0;
      aside += key.aside ?? 0;
      turn += key.turn ?? 0;
    }
    const most = Math.max(1, Math.hypot(ahead, aside));
    const pace = held.has("ShiftLeft") || held.has("ShiftRight") ? FAST : PACE;
    return { ahead: (ahead / most) * pace, aside: (aside / most) * pace, turn };
  }

  function step(seconds: number) {
    const { ahead, aside, turn } = wish();
    const heading = eyes.turn - turn * KEY_TURN * seconds;
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    const share = 1 - Math.exp(-START * seconds);
    velocity = [aside * cos - ahead * sin, -aside * sin - ahead * cos].map(
      (value, k) => velocity[k] + (value - velocity[k]) * share,
    );
    const inside = (value: number, k: number) =>
      Math.min(area.high[k], Math.max(area.low[k], value));
    const x = inside(eyes.place[0] + velocity[0] * seconds, 0);
    const z = inside(eyes.place[2] + velocity[1] * seconds, 2);

    // over a hole or behind a wall the last ground counts
    ground = floors?.under(x, z, ground) ?? ground;
    const y = eyes.place[1] + (ground + EYES - eyes.place[1]) * (1 - Math.exp(-FALL * seconds));
    eyes = { place: [x, y, z], turn: heading, tilt: eyes.tilt };
  }

  const isStill = () => {
    const { ahead, aside, turn } = wish();
    const isWalking = Math.hypot(...velocity) > STILL || ahead !== 0 || aside !== 0 || turn !== 0;
    return !isWalking && Math.abs(ground + EYES - eyes.place[1]) < STILL;
  };

  return {
    eyes: () => eyes,
    /** stands there from now on */
    stand(at: Eyes) {
      eyes = at;
      velocity = [0, 0];
      ground = at.place[1] - EYES;
      redraw();
    },
    /** where one may walk, and what one stands on once that is known */
    setGround(on: Box, known: Floors | undefined) {
      area = on;
      floors = known;
      redraw();
    },
    /** moves on by so many seconds; whether it is still on its way */
    move(seconds: number) {
      if (isStill()) {
        velocity = [0, 0];
        return false;
      }
      step(seconds);
      if (isStill()) {
        onRest();
      }
      return true;
    },
    /** gives the mouse back */
    free() {
      if (isLocked()) {
        document.exitPointerLock();
      }
    },
  };
}

/** what they see, `far` is how far */
export function shotOf({ place, turn, tilt }: Eyes, aspect: number, far: number): Shot {
  const angle = Math.max(ANGLE, 2 * Math.atan(Math.tan(LEAST_WIDE / 2) / aspect));
  return { target: place, turn, tilt, distance: 0, angle, aspect, near: 0.06, far };
}

/** the keys by where they are on the keyboard */
const KEYS: Record<string, { ahead?: number; aside?: number; turn?: number }> = {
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
  ShiftLeft: {},
  ShiftRight: {},
};
