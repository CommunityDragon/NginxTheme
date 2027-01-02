// A model on its stage, whatever game it is from: what is loaded, what plays and which parts show, as signals
// that the components read (components/ModelStage, PlayerBar, PartList), and the actions behind their
// buttons. It draws only when something changed: every frame while an animation plays, else for a moment after a
// change, and then once as sharp as it gets (pace.ts).
import { batch, computed, signal } from "@preact/signals";
import { createBodyPainter } from "../character/body.ts";
import type { Clip } from "../character/clips.ts";
import { AT_REST } from "../character/drivers.ts";
import type { Figure } from "../character/figure.ts";
import { isMoving } from "../character/materials/shader.ts";
import { type Moment, momentOf } from "../character/moment.ts";
import { durationOf, type Motion, skinMatrices, worldsAt } from "../character/motion.ts";
import type { ShortList } from "../character/shorter.ts";
import type { Skeleton } from "../character/skl.ts";
import type { MeshPart } from "../character/skn.ts";
import type { SkinState } from "../character/states.ts";
import { HttpError } from "../http-error";
import { type CountedDownloads, type Downloads, startDownloads } from "../scene/downloads.ts";
import { IDENTITY, type Matrix } from "../scene/matrix.ts";
import { type Bounds, boundsOf, FLOOR_HEIGHT } from "./bounds.ts";
import { type Angles, type Camera, createCamera, type Outset, type Spot } from "./camera.ts";
import { askFrame, dropFrame } from "./frames.ts";
import type { Effort } from "./governor.ts";
import { createGuard, tabStore, watchStage } from "./guard.ts";
import { createPace, type Pace } from "./pace.ts";
import {
  createRenderer,
  type EffectLayers,
  type Frame,
  type Painter,
  type Renderer,
} from "./renderer.ts";

/** the moments of an animation the camera makes room for, from 0 to 1 */
const MOMENTS = [0, 0.25, 0.5, 0.75];
/** After a change the pictures go on for so many ms: then the next change finds them going, and only from pictures
 *  that follow each other one sees how long they take */
const STILL = 100;
/** A processor may take half a second for a sharp picture, and nothing moves meanwhile. So it waits for so many ms
 *  more: somebody who turns the model may only have paused */
const SETTLED = 250;
/** things that arrive for a model that stands still are drawn so many ms later: then there are more of them */
const ARRIVALS = 150;
/** what the guard over a crash notes in the tab, and that it knows two weights: what the machine can do, and as little
 *  as there is */
const MODEL_GUARD = { name: "models", levels: 2, first: 0 };
/** so many animations stay, the last ones that played: a champion has a hundred, and the browser keeps their files */
const MOTIONS = 4;
/** before there is a model */
const EMPTY: Moment = { parts: [], now: AT_REST, states: [] };

export type Status = "loading" | "ready" | "missing" | "failed";

/** what can stand on the stage */
export interface StagedFigure extends Figure {
  /** how a place is looked at, such as an arena, which has a ground of its own: what is in sight at first,
   *  as the camera faces it. A figure is looked at as a whole */
  outlook?: Angles & { bounds: Bounds };
  /** the side that it is looked at from at first, when that is not nearly its front */
  start?: Outset;
  /** a thing that does not stand on the ground, such as a gun */
  isHanging?: boolean;
  /** all of it is in sight at first, from the tip of its blade to its soles */
  isWhole?: boolean;
  /** the box around it in the clip of that name, for a model whose vertices are only on the card. `isStanding`
   *  leaves out what is below the ground */
  boundsIn?(clip: string | undefined, isStanding: boolean): Bounds;
  /** what it wears, when the page keeps that only until it is on the card */
  pictures?: StagedPictures;
  /** shorter lists of its triangles, for a machine without a card that cannot draw as many as show now */
  shortLists?(shown: MeshPart[]): Promise<ShortList[]>;
}

export interface StagedPictures {
  /** the page does not have them any more */
  isAway(): boolean;
  /** they are on the card: the page lets go of them */
  release(): void;
  /** brings them back, for a card that has lost them */
  restore(): Promise<void>;
  /** brings sharper ones where the first ones were small. `change` puts one in the place of another */
  sharpen(change: (old: ImageBitmap, image: ImageBitmap) => void): Promise<void>;
}

/** the model at one moment, for what plays along with it */
export interface PlayMoment {
  clip: Clip | undefined;
  /** seconds into the clip */
  time: number;
  /** its joints in the viewer's space, none for a model without a skeleton */
  worlds: Matrix[];
  /** the skin's states that hold */
  states: SkinState[];
}

/** what plays along with the model and is drawn round it: a game's effects */
export interface Company<Model> {
  attach(gl: WebGL2RenderingContext): void;
  /** another model is on the stage */
  open(model: Model | undefined): void;
  /** undefined while there is nothing to play */
  player(): CompanyPlayer | undefined;
  layers(): EffectLayers | undefined;
}

interface CompanyPlayer {
  /** something is still to be seen */
  isBusy(): boolean;
  /** time passes; `isAgain` when the clip came to its end and started over */
  move(seconds: number, moment: PlayMoment, isAgain: boolean): void;
  /** plays the clip up to a moment at once: `momentAt` gives its moments on the way */
  replay(time: number, momentAt: (time: number) => PlayMoment): void;
}

export interface ModelPlayerOptions<Model extends StagedFigure> {
  /** the view is gone */
  ended: AbortSignal;
  /** a clip's animation, for a model with a skeleton */
  loadMotion(clip: Clip, model: Model, downloads: Downloads): Promise<Motion>;
  /** the visitor picked a clip, and it plays */
  onPlay(): void;
  /** its file could not be loaded */
  onFailed(clip: Clip): void;
  company?: Company<Model>;
  /** what draws the model, for a game that does not look like League. `isLeast` where one was too much for the device */
  createPainter?: (gl: WebGL2RenderingContext, isLeast: boolean) => Painter<Model>;
}

/** the stage in the hands of somebody who makes pictures of it (lib/snapshot): until it is given back time passes only
 *  when they say so */
export interface LentStage {
  renderer: Renderer<StagedFigure>;
  camera: Camera;
  /** the triangles that a sharp picture may have */
  triangles: number;
  /** its pictures were too much for the device before */
  isLeast: boolean;
  /** what a picture shows of the moment there is */
  sceneNow(): Scene;
  /** something moves besides the joints */
  isLively(): boolean;
  /** `seconds` pass, up to a time of the clip; `isAgain` when the clip starts over with that */
  move(seconds: number, to: number, isAgain: boolean): void;
  /** goes to a time of the clip at once */
  jump(to: number): void;
  /** the model on the stage is still the same and does the same, and shows as it did */
  isSame(): boolean;
  /** the model wears its sharpest pictures */
  sharpened: Promise<unknown>;
  giveBack(): void;
}

/** a picture, wherever it is looked at from */
type Scene = Omit<Frame, "view" | "effort">;

/** what the components need of it */
export type ModelPlayer = Omit<ReturnType<typeof createModelPlayer>, "open">;

export function createModelPlayer<Model extends StagedFigure>(options: ModelPlayerOptions<Model>) {
  const { ended, company, createPainter = createBodyPainter } = options;
  const status = signal<Status>("loading");
  /** how far the files of the model on its way are, 0 to 1 */
  const progress = signal(0);
  const model = signal<Model | undefined>(undefined);
  const clip = signal<Clip | undefined>(undefined);
  /** the clip whose file is on its way, for its row in the list */
  const waiting = signal<Clip | undefined>(undefined);
  const motion = signal<Motion | undefined>(undefined);
  const playing = signal(!matchMedia("(prefers-reduced-motion: reduce)").matches);
  const speed = signal(1);
  /** seconds into the animation */
  const time = signal(0);
  /** the parts the visitor switched, by name; the others are as the model has them */
  const switched = signal<ReadonlyMap<string, boolean>>(new Map());
  const canDraw = signal(true);
  /** there is no graphics card: every picture takes the processor's time */
  const isSoftware = signal(false);
  /** time stands still although it plays: nobody looks */
  let isResting = false;
  /** off for a look at the effects alone */
  const isModelShown = signal(true);

  const duration = computed(() => (motion.value ? durationOf(motion.value) : 0));
  const isOn = (part: MeshPart) =>
    switched.value.get(part.name) ?? !model.value?.look.hidden.has(part.name.toLowerCase());

  /** what the model does at a time of the animation, and what shows of it */
  function momentAt(seconds: number): Moment {
    const act = { clip: clip.value, time: seconds, duration: duration.value, clock };
    return model.value ? momentOf(model.value, act, switched.value) : EMPTY;
  }

  // ---- after a crash ----

  const guard = createGuard(tabStore(), MODEL_GUARD);
  const isLeast = () => guard.level() > 0;
  /** even the least was too much: only the visitor should try that again */
  let isHeld = guard.isTooMuch();
  const isStaged = () => status.peek() === "loading" || status.peek() === "ready";

  /** leaves word in the tab of what is on the stage, as long as it is in sight */
  function note() {
    if (renderer && isStaged() && !document.hidden) {
      guard.begin();
    } else {
      guard.rest();
    }
  }

  // ---- loading ----

  let load = new AbortController();
  let downloads: Downloads = startDownloads(load.signal, () => {});
  /** the animations of the model on screen, by clip */
  let motions = new Map<Clip, Promise<Motion>>();
  ended.addEventListener("abort", () => load.abort(), { once: true });

  /** shows another model once `loadModel` has it: undefined when there is none. It starts with the clip of
   *  that name or the one that `wanted` means, or with what the last one played, or at rest */
  async function open(
    loadModel: (downloads: CountedDownloads) => Promise<Model | undefined>,
    wanted: string | ((clip: Clip) => boolean) | undefined = clip.value?.name,
  ) {
    const isWanted = typeof wanted === "function" ? wanted : ({ name }: Clip) => name === wanted;
    load.abort();
    if (isHeld) {
      isHeld = false;
      status.value = "failed";
      return;
    }
    load = new AbortController();
    const { signal: stopped } = load;
    const mine = startDownloads(stopped, (share) => {
      progress.value = share;
    });

    batch(() => {
      status.value = "loading";
      progress.value = 0;
    });
    note();

    try {
      const loaded = await loadModel(mine);
      const start = loaded?.clips.clips.find(isWanted) ?? loaded?.clips.idle;
      // the first animation comes with the model, so it never shows its bind pose first
      const fitted =
        loaded?.skeleton && start
          ? await options.loadMotion(start, loaded, mine).catch(ignoreUnless(stopped))
          : undefined;
      stopped.throwIfAborted();
      downloads = mine;
      motions = new Map(fitted && start ? [[start, Promise.resolve(fitted)]] : []);
      show(loaded, fitted && start, fitted);
    } catch (error) {
      if (!stopped.aborted) {
        console.error(error);
        status.value = "failed";
        note();
      }
    }
  }

  /** an empty stage, for what is to come next */
  function clear() {
    load.abort();
    motions = new Map();
    batch(() => {
      status.value = "loading";
      progress.value = 0;
      model.value = undefined;
      clip.value = undefined;
      waiting.value = undefined;
      motion.value = undefined;
      time.value = 0;
    });
    redraw();
  }

  function show(loaded: Model | undefined, start: Clip | undefined, fitted: Motion | undefined) {
    batch(() => {
      status.value = loaded ? "ready" : "missing";
      model.value = loaded;
      switched.value = new Map();
      clip.value = start;
      waiting.value = undefined;
      motion.value = fitted;
      time.value = 0;
    });
    note();
    upload();
    frame();
    redraw();
    company?.open(loaded);
  }

  function motionOf(wanted: Clip) {
    const shown = model.value;
    let fitted = motions.get(wanted);
    if (fitted === undefined && shown?.skeleton) {
      fitted = options.loadMotion(wanted, shown, downloads);
      // a failed file may be asked for again
      fitted.catch(() => motions.delete(wanted));
    }
    if (fitted) {
      // the last one asked for is the last one to go
      motions.delete(wanted);
      motions.set(wanted, fitted);
      for (const clip of [...motions.keys()].slice(0, -MOTIONS)) {
        motions.delete(clip);
      }
    }
    return fitted as Promise<Motion>;
  }

  async function play(wanted: Clip) {
    waiting.value = wanted;
    const fitted = await motionOf(wanted).catch(() => undefined);
    if (waiting.value !== wanted) {
      return;
    }
    batch(() => {
      waiting.value = undefined;
      if (fitted) {
        clip.value = wanted;
        motion.value = fitted;
        time.value = 0;
      }
    });
    if (fitted) {
      options.onPlay();
      redraw();
    } else {
      options.onFailed(wanted);
    }
  }

  // ---- drawing ----

  let renderer: Renderer<Model> | undefined;
  let camera: Camera | undefined;
  let pace: Pace | undefined;
  let nextFrame = 0;
  /** a picture that waits for a while */
  let later = 0;
  let wasMoving = false;
  /** there is nothing on the canvas yet. Empty pictures would only keep the first real one waiting */
  let isEmpty = true;
  /** when something changed last */
  let lastChange = 0;
  /** when the last picture was begun */
  let lastDrawn = 0;
  let lastTick = 0;
  /** the slider was moved: the effects have to go there too */
  let hasJumped = false;
  /** seconds of play since the page opened: flames go on when the animation starts again */
  let clock = 0;
  /** somebody makes pictures of what is on the stage */
  let isLent = false;
  let sharpened: Promise<unknown> = Promise.resolve();
  /** the joints as somebody last asked for them */
  let posed:
    | { skeleton: Skeleton; moved: Motion | undefined; seconds: number; worlds: Matrix[] }
    | undefined;
  /** where the spot under the model is: x, z and how wide */
  let ground = [0, 0, 1];

  /** draws on the canvas until `gone`; `spot` is where the camera was on the last one, for the same model */
  function attach(canvas: HTMLCanvasElement, gone: AbortSignal, spot?: Spot) {
    camera = createCamera(canvas, redraw, gone);
    const start = () => {
      renderer = createRenderer(canvas, (gl) => createPainter(gl, isLeast()));
      canDraw.value = renderer !== undefined;
      isSoftware.value = renderer?.isSoftware === true;
      pace = undefined;
      isEmpty = true;
      if (renderer) {
        company?.attach(renderer.gl);
      }
      upload();
      redraw();
    };
    start();
    note();
    frame();
    if (spot) {
      camera.go(spot);
    }

    watchStage(canvas, { keeper: guard, isOpen: isStaged, onRestored: start, signal: gone });
    const watch = new ResizeObserver(redraw);
    watch.observe(canvas);
    gone.addEventListener("abort", () => {
      watch.disconnect();
      clearTimeout(later);
      dropFrame(nextFrame);
      nextFrame = 0;
      renderer?.dispose();
      renderer = undefined;
      camera = undefined;
    });
  }

  /** puts the model on the card */
  function upload() {
    const [on, shown] = [renderer, model.value];
    if (!on || !shown) {
      return;
    }
    const { pictures } = shown;
    const isStill = () => renderer === on && model.value === shown;
    if (pictures?.isAway()) {
      pictures.restore().then(() => {
        if (isStill()) {
          upload();
          redraw();
        }
      });
      return;
    }

    const lists = on.isSoftware ? shown.shortLists : undefined;
    const isLight = shown.boundsIn !== undefined || lists !== undefined;
    if (pace?.isLight !== isLight) {
      pace = createPace({ isSoftware: on.isSoftware, isLight, isLeast: isLeast() });
    }
    // before all that goes on the card, or the canvas would wait for that
    on.resize(pace.first().density);
    on.setModel(shown);
    isEmpty = false;
    pictures?.release();
    sharpened = Promise.resolve(
      pictures?.sharpen((old, image) => {
        if (isStill()) {
          on.change(old, image);
          refresh();
        }
      }),
    );
    lists?.(momentAt(time.value).parts).then((made) => {
      if (isStill()) {
        on.addLists(made);
      }
    }, console.error);
  }

  /** something changed */
  function redraw() {
    lastChange = performance.now();
    clearTimeout(later);
    later = 0;
    drawNext();
  }

  /** Something has arrived that makes the picture better. While the model moves the next one shows it, and one that
   *  stands still is drawn once more */
  function refresh() {
    drawIn(ARRIVALS);
  }

  /** draws again in a while, unless that is already going to happen */
  function drawIn(ms: number) {
    if (later === 0 && nextFrame === 0) {
      later = window.setTimeout(() => {
        later = 0;
        drawNext();
      }, ms);
    }
  }

  function drawNext() {
    if (nextFrame === 0) {
      nextFrame = askFrame(tick);
    }
  }

  function tick(now: number) {
    nextFrame = 0;
    if (renderer?.isBusy()) {
      drawNext();
      return;
    }
    const isRunning =
      renderer !== undefined && playing.value && !isResting && isAnythingMoving() && !isLent;
    if (hasJumped) {
      company?.player()?.replay(time.value, playMomentAt);
      hasJumped = false;
    }
    if (isRunning) {
      // a page that was in the background goes on where it was
      const passed = lastTick > 0 ? Math.min(0.1, (now - lastTick) / 1000) : 0;
      moveOn(passed * speed.value);
    }
    lastTick = isRunning ? now : 0;
    // where a picture takes long, what has changed since the last one is still moving
    const hasChanged = lastChange >= lastDrawn || now - lastChange < STILL;
    const isMoving = isRunning || hasChanged;
    const hasSettled = wasMoving && !isMoving && renderer?.isSoftware === true;
    wasMoving = isMoving;
    lastDrawn = performance.now();
    if (hasSettled) {
      drawIn(SETTLED);
      return;
    }

    draw(pace?.effort(isMoving, now) ?? { triangles: 1, density: 1 }, isMoving);
    if (isMoving) {
      drawNext();
    }
  }

  const isAnythingMoving = () => duration.value > 0 || isLively();

  const isLively = () =>
    company?.player()?.isBusy() === true ||
    [...(model.value?.dresses.values() ?? [])].some(({ look, material }) =>
      isMoving(look, material),
    );

  function moveOn(seconds: number) {
    const next = time.value + seconds;
    const isAgain = duration.value > 0 && next >= duration.value;
    move(seconds, duration.value > 0 ? next % duration.value : 0, isAgain);
  }

  function move(seconds: number, to: number, isAgain: boolean) {
    clock += seconds;
    time.value = to;
    company?.player()?.move(seconds, playMomentAt(to), isAgain);
  }

  function draw({ triangles, density }: Effort, isMoving: boolean) {
    if (!renderer || !camera || isEmpty) {
      return;
    }
    const { outlook, isHanging } = model.value ?? {};
    const view = camera.look(renderer.resize(density));
    renderer.draw({
      ...sceneNow(),
      view,
      effort: { triangles, isMoving },
      ground: outlook || isHanging ? undefined : { place: ground, tint: [0.1, 0.1, 0.11, 0.1] },
    });
  }

  function sceneNow(): Scene {
    const { parts, now } = momentAt(time.value);
    return {
      parts,
      isModelShown: isModelShown.value,
      isGrounded: motion.value !== undefined && !model.value?.isHanging,
      matrices: matricesAt(time.value),
      effects: company?.layers(),
      now,
      ground: undefined,
    };
  }

  /** undefined while there is nothing on the stage, or while somebody has it */
  function lend(): LentStage | undefined {
    if (!renderer || !camera || isEmpty || isLent) {
      return undefined;
    }
    const facts = () => [renderer, model.value, motion.value, switched.value, isModelShown.value];
    const before = facts();
    const start = time.value;
    const companion = company?.player();
    let hasMoved = false;
    isLent = true;

    return {
      renderer: renderer as unknown as Renderer<StagedFigure>,
      camera,
      triangles: pace?.triangles ?? 1,
      isLeast: isLeast(),
      sharpened,
      sceneNow,
      isLively,
      move,
      jump(to) {
        hasMoved = true;
        time.value = to;
        company?.player()?.replay(to, playMomentAt);
      },
      isSame: () =>
        facts().every((fact, i) => fact === before[i]) &&
        (!companion || companion === company?.player()),
      giveBack() {
        isLent = false;
        if (hasMoved && motion.value === before[2]) {
          time.value = start;
          hasJumped = true;
        }
        redraw();
      },
    };
  }

  /** what plays along goes by this */
  function playMomentAt(seconds: number): PlayMoment {
    const states = momentAt(seconds).states;
    return { clip: clip.value, time: seconds, worlds: jointsAt(seconds), states };
  }

  function matricesAt(seconds: number) {
    const skeleton = model.value?.skeleton;
    return skeleton ? skinMatrices(skeleton, jointsAt(seconds)) : IDENTITY;
  }

  /** where the joints are. The picture and what plays along ask for the same moment, one after the other */
  function jointsAt(seconds: number) {
    const [skeleton, moved] = [model.value?.skeleton, motion.value];
    if (!skeleton) {
      return [];
    }
    if (posed?.skeleton !== skeleton || posed.moved !== moved || posed.seconds !== seconds) {
      posed = { skeleton, moved, seconds, worlds: worldsAt(skeleton, moved, seconds) };
    }
    return posed.worlds;
  }

  /** looks at the whole of the model as the animation moves it, and puts the spot under it */
  function frame() {
    const shown = model.value;
    if (shown?.outlook) {
      camera?.frame(shown.outlook.bounds, shown.outlook);
    } else if (shown) {
      const bounds = boundsNow(shown);
      const { low, high } = bounds;
      const wide = Math.max(high[0] - low[0], high[2] - low[2]);
      ground = [(low[0] + high[0]) / 2, (low[2] + high[2]) / 2, wide * 0.7];
      camera?.frame(bounds, shown.start);
    }
  }

  function boundsNow(shown: Model) {
    const isStanding = motion.value !== undefined && !shown.isHanging;
    if (shown.boundsIn) {
      return shown.boundsIn(motion.value && clip.value?.name, isStanding);
    }
    const poses = MOMENTS.map((moment) => matricesAt(moment * duration.value));
    const floor = isStanding ? FLOOR_HEIGHT : undefined;
    const outliers = shown.isWhole ? 0 : undefined;
    return boundsOf(shown, momentAt(time.value).parts, poses, floor, outliers);
  }

  return {
    status,
    progress,
    model,
    clip,
    waiting,
    duration,
    playing,
    speed,
    time,
    canDraw,
    isSoftware,
    isModelShown,
    isOn,
    open,
    clear,
    play,
    motionOf,
    attach,
    redraw,
    refresh,
    lend,
    /** the parts that show now */
    partsNow: () => momentAt(time.value).parts,
    /** the model as it stands now */
    now: () => playMomentAt(time.value),
    /** says when the visitor went on to another model */
    stopped: () => load.signal,
    /** where the camera is; undefined while it is at the start */
    spot: () => camera?.spot(),
    /** turns the model by so many radians; false where it goes no further that way */
    turnBy: (angle: number) => camera?.turnBy(angle) === true,
    togglePlay() {
      playing.value = !playing.value;
      redraw();
    },
    /** for as long as nobody looks */
    rest(isIt: boolean) {
      isResting = isIt;
      redraw();
    },
    seek(to: number) {
      batch(() => {
        playing.value = false;
        time.value = to;
      });
      hasJumped = true;
      redraw();
    },
    toggleModel() {
      isModelShown.value = !isModelShown.value;
      redraw();
    },
    toggle(part: MeshPart) {
      switched.value = new Map(switched.value).set(part.name, !isOn(part));
      redraw();
    },
  };
}

/** an error that came because the visitor moved on is passed on; any other counts as "not there" */
const ignoreUnless = (stopped: AbortSignal) => (error: unknown) => {
  stopped.throwIfAborted();
  if (!(error instanceof HttpError)) {
    console.error(error);
  }
  return undefined;
};
