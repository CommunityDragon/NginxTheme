// Pictures of what stands on the stage of a 3D viewer, with nothing behind it: one as it stands now, and one that moves,
// once round the animation. All of this is loaded when somebody asks for the first one. It draws beside the canvas
// (studio.ts), first small to find out what there is to see, and then only that.
import { isLikePhone } from "../viewer/device.ts";
import type { LentStage, ModelPlayer } from "../viewer/player.ts";
import { createZip } from "../zip-file.ts";
import { createApng } from "./apng.ts";
import {
  type Cutout,
  joined,
  partOf,
  ROOMY,
  type Size,
  STAGE,
  sizeOf,
  timesAsLong,
  withMargin,
} from "./cutout.ts";
import { movingType } from "./moving-type.ts";
import { createPaper } from "./paper.ts";
import { boxOfSeen, mixInto, toFileColours } from "./pixels.ts";
import { createStudio, type Shot, type Studio } from "./studio.ts";
import { type Pictures, type Timing, timingOf } from "./timing.ts";
import { createWebp } from "./webp.ts";

/** the longer side of a picture, in pixels, and where one was too much for the device before */
const PICTURE = { side: 2048, least: 1024 };
/** of the single pictures for a video */
const FRAME_SIDE = { computer: 1024, phone: 512 };
/** Chat programs take files of up to 10 MB, and a PNG that moves is far larger than a WebP */
const WEBP = { side: 512, rate: 30, most: 200 };
const APNG = { side: 384, rate: 20, most: 120 };
const FRAMES: Pictures = { rate: 30, most: 300 };
/** without a graphics card each of them takes so long that there are fewer, and only some of them are measured */
const SLOW = { rate: 20, measures: 3 };

/** the longer side of what is drawn at a time, before it is drawn finer */
const PIECE = { computer: 512, phone: 256 };
/** the longer side of the small pictures that show how large the figure is */
const MEASURED = 192;
/** the empty edge, as a share of the longer side */
const MARGIN = 0.02;
/** the same where the figure is only seen from afar, and is thinner than it will be */
const ROUGH_MARGIN = 0.1;
/** what is on its way to make the picture sharper gets so many ms, and is asked for again after so many */
const PATIENCE = 8000;
const ASKS_AGAIN = 100;
/** without a graphics card the stage shows only now and then how far it is */
const SHOWS_AGAIN = 1000;
/** Fire and sparks do not begin again with the animation. The first pictures are mixed with those that come after the
 *  last one, so many of them, and nobody sees where it starts */
const MIXED = 6;
/** measuring is so much of the work */
const MEASURING = 0.25;

/** something to be made */
export interface Order {
  player: ModelPlayer;
  stopped: AbortSignal;
  /** how much of it is done, from 0 to 1 */
  onProgress(share: number): void;
}

/** a file, and what its name ends with: ".webp" */
export interface Made {
  file: Blob;
  ending: string;
}

/** what shows now */
export const takePicture = (order: Order): Promise<Made> =>
  onLentStage(order, async (work) => {
    const { lent, studio, look, stopped, onProgress } = work;
    const side = lent.isLeast ? PICTURE.least : PICTURE.side;
    const rough = await sketch(work, side);
    const cutout = edged(work, await seenIn(work, rough.cutout, side));
    const shot = { ...look, cutout, size: sizeOf(cutout, look.aspect, side) };

    const paper = createPaper(shot.size);
    const all = shot.size.width * shot.size.height;
    let done = 0;
    await studio.draw(shot, (pixels, place) => {
      stopped.throwIfAborted();
      toFileColours(pixels);
      paper.put(pixels, place);
      done += place.width * place.height;
      onProgress(done / all);
    });
    const file = await paper.file("image/png");
    paper.clear();
    return { file, ending: ".png" };
  });

/** once round the animation, as one file that moves */
export function takeMovingPicture(order: Order): Promise<Made> {
  const isWebp = movingType() === "WebP";
  return film(order, {
    ...(isWebp ? WEBP : APNG),
    type: isWebp ? "image/webp" : "image/png",
    ending: isWebp ? ".webp" : ".png",
    createFile: isWebp ? createWebp : createApng,
  });
}

/** once round the animation, a file for each picture, for a program that cuts videos. That has to know how many of them
 *  a second has, so the name says it */
export const takeFrames = (order: Order): Promise<Made> =>
  film(order, {
    ...FRAMES,
    side: isLikePhone() ? FRAME_SIDE.phone : FRAME_SIDE.computer,
    type: "image/png",
    ending: "-{rate}fps.zip",
    createFile() {
      const zip = createZip();
      let count = 0;
      return {
        add(bytes) {
          count += 1;
          zip.add({ name: `${String(count).padStart(4, "0")}.png`, bytes });
        },
        done: zip.done,
      };
    },
  });

// ---- the stage ----

interface Work extends Order {
  lent: LentStage;
  studio: Studio;
  /** how the stage is looked at, and how much of it and around it may be in the picture */
  look: Pick<Shot, "view" | "aspect"> & { most: Cutout };
}

/** has the stage while something is made */
async function onLentStage<Result>(order: Order, make: (work: Work) => Promise<Result>) {
  const { player, stopped } = order;
  const lent = player.lend();
  if (!lent) {
    throw new Error("there is nothing on the stage");
  }

  let studio: Studio | undefined;
  try {
    const isSmall = lent.isLeast || isLikePhone();
    studio = createStudio(lent, isSmall ? PIECE.phone : PIECE.computer);
    const { canvas } = lent.renderer.gl;
    const aspect = canvas.width / canvas.height;
    // a place to look around in goes on outside the stage, and who went closer wants just that
    const isWhole = !lent.camera.isClose() && !player.model.value?.outlook;
    const look = { view: lent.camera.look(aspect), aspect, most: isWhole ? ROOMY : STAGE };
    stopped.throwIfAborted();
    return await make({ ...order, lent, studio, look });
  } finally {
    if (!lent.renderer.gl.isContextLost()) {
      studio?.clear();
    }
    lent.giveBack();
  }
}

/** goes on only while nobody has stopped it, and the stage has on it what it had */
function goOn({ stopped, lent }: Work) {
  stopped.throwIfAborted();
  if (!lent.isSame()) {
    throw new DOMException("there is something else on the stage", "AbortError");
  }
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** waits for the finest pictures and triangles that a shot needs, but not for ever */
async function sharpen(work: Work, shot: Shot) {
  const end = performance.now() + PATIENCE;
  await Promise.race([work.lent.sharpened, pause(PATIENCE)]);
  while (!work.studio.prepare(shot) && performance.now() < end) {
    await pause(ASKS_AGAIN);
    goOn(work);
  }
}

// ---- how large it is ----

/** where there is something to see within a cutout, in a picture that is as large as `asLargeAs`; undefined when there
 *  is nothing */
async function seenIn(
  { studio, look: { view, aspect } }: Work,
  cutout: Cutout,
  asLargeAs = MEASURED,
) {
  const size = sizeOf(cutout, aspect, MEASURED);
  let seen: Cutout | undefined;
  await studio.draw({ view, aspect, cutout, size, asLargeAs }, (pixels, { x, y, width }) => {
    const box = boxOfSeen(pixels, width);
    if (box) {
      const { left, low, right, high } = box;
      const inAll = { left: left + x, low: low + y, right: right + x, high: high + y };
      const part = partOf(cutout, size, inAll);
      seen = seen ? joined(seen, part) : part;
    }
  });
  return seen;
}

/** Roughly what the picture will be, seen from afar. All that is needed to draw it so large is there afterwards */
async function sketch(work: Work, side: number): Promise<Shot> {
  const { most, aspect } = work.look;
  const cutout = edged(work, await seenIn(work, most), ROUGH_MARGIN);
  const shot = { ...work.look, cutout, size: sizeOf(cutout, aspect, side) };
  await sharpen(work, shot);
  return shot;
}

function edged({ look: { most, aspect } }: Work, seen: Cutout | undefined, margin = MARGIN) {
  if (!seen) {
    throw new Error("there is nothing to see");
  }
  return withMargin(seen, most, aspect, margin);
}

// ---- what moves ----

/** what is made of the pictures of an animation */
interface Film extends Pictures {
  side: number;
  type: "image/webp" | "image/png";
  ending: string;
  createFile(size: Size): { add(still: Uint8Array<ArrayBuffer>, gap: number): void; done(): Blob };
}

const film = (order: Order, { side, type, ending, createFile, ...pictures }: Film) =>
  onLentStage(order, async (work): Promise<Made> => {
    const { player, lent, look } = work;
    const rate = lent.renderer.isSoftware ? Math.min(SLOW.rate, pictures.rate) : pictures.rate;
    const timing = timingOf(player.duration.value, player.speed.value, { ...pictures, rate });
    lent.jump(0);
    const { cutout: first } = await sketch(work, side);
    // the effects have been round once when the first picture is taken
    const cutout = await measureRound(
      work,
      timing,
      side * timesAsLong(look.most, first, look.aspect),
    );
    const shot = { ...look, cutout, size: sizeOf(cutout, look.aspect, side) };
    await sharpen(work, shot);

    const made = createFile(shot.size);
    const stills = await drawRound(work, { shot, timing, type });
    for (const [picture, still] of stills.entries()) {
      made.add(new Uint8Array(await still.arrayBuffer()), timing.gaps[picture]);
    }
    return { file: made.done(), ending: ending.replace("{rate}", String(timing.rate)) };
  });

/** goes from one picture to the next. The last one is followed by the first, also where the animation was cut */
function step({ lent }: Work, { count, step: seconds }: Timing, picture: number) {
  const next = picture % count;
  lent.move(seconds, next * seconds, next === 0);
}

/** The cutout with all that the animation shows; it ends where it began. `asLargeAs` is how large all that is looked at
 *  would be */
async function measureRound(work: Work, timing: Timing, asLargeAs: number) {
  const every = work.lent.renderer.isSoftware ? SLOW.measures : 1;
  let all: Cutout | undefined;
  for (let picture = 0; picture < timing.count; picture += 1) {
    const seen = picture % every === 0 ? await seenIn(work, work.look.most, asLargeAs) : undefined;
    all = all && seen ? joined(all, seen) : (all ?? seen);
    step(work, timing, picture + 1);
    goOn(work);
    work.onProgress((MEASURING * (picture + 1)) / timing.count);
  }
  return edged(work, all);
}

interface Round {
  shot: Shot;
  timing: Timing;
  type: Film["type"];
}

/** the pictures of the animation, as files */
async function drawRound(work: Work, { shot, timing, type }: Round) {
  const { lent, onProgress } = work;
  const { width, height } = shot.size;
  const { count } = timing;
  const mixed = lent.isLively() && count > MIXED * 3 ? MIXED : 0;
  const paper = createPaper(shot.size);
  const pixels = new Uint8ClampedArray(width * height * 4);
  const early: Uint8ClampedArray[] = [];
  const stills: Blob[] = [];
  const show = createShowing(work);

  for (let picture = 0; picture < count + mixed; picture += 1) {
    await drawWhole(work, shot, pixels);
    goOn(work);
    if (picture < mixed) {
      early.push(pixels.slice());
    } else {
      const place = picture % count;
      if (picture >= count) {
        mixInto(pixels, early[place], (place + 1) / (mixed + 1));
      }
      toFileColours(pixels);
      paper.put(pixels, { x: 0, y: 0, width, height });
      stills[place] = await paper.file(type);
    }
    show();
    step(work, timing, picture + 1);
    onProgress(MEASURING + ((1 - MEASURING) * (picture + 1)) / (count + mixed));
  }
  paper.clear();
  return stills;
}

/** draws a picture and puts its pieces together, its lowest row first */
const drawWhole = ({ studio }: Work, shot: Shot, pixels: Uint8ClampedArray) =>
  studio.draw(shot, (piece, { x, y, width, height }) => {
    for (let row = 0; row < height; row += 1) {
      const from = row * width * 4;
      const to = ((y + row) * shot.size.width + x) * 4;
      pixels.set(piece.subarray(from, from + width * 4), to);
    }
  });

/** the stage shows what is being drawn */
function createShowing({ player, lent }: Work) {
  let last = 0;
  return () => {
    const now = performance.now();
    if (!lent.renderer.isSoftware || now - last > SHOWS_AGAIN) {
      last = now;
      player.redraw();
    }
  };
}
