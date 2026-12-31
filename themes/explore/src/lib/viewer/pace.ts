// How sharp a model is drawn. While something moves the pictures have to follow each other, so a machine that
// cannot keep up draws fewer pixels (governor.ts). Once all stands still there is time for a sharp one.
import { createGovernor, type Effort, type Limits } from "./governor.ts";

/** canvas pixels for a CSS pixel; there are more on some phones, and nobody sees them */
const SHARP = 2;

interface Machine {
  limits: Limits;
  /** the effort of the first pictures, 0 to 1 */
  start: number;
  /** what the picture gets that stays when nothing moves any more */
  atRest: Effort;
}

/** a model has as many triangles as it has: only the pixels change */
const sizes = (least: number, most: number): Limits => ({
  least: { triangles: 1, density: least },
  most: { triangles: 1, density: most },
});

const CARD: Machine = {
  limits: sizes(0.75, SHARP),
  start: 1,
  atRest: { triangles: 1, density: SHARP },
};

/** without a graphics card */
const PROCESSOR: Machine = {
  limits: sizes(0.5, 1),
  start: 0,
  atRest: { triangles: 1, density: 1.5 },
};

/** the same for models that come with shorter lists of triangles (lib/light-model) */
const LIGHT_CARD: Machine = {
  limits: {
    least: { triangles: 20_000, density: 0.75 },
    most: { triangles: 1_000_000, density: SHARP },
  },
  start: 0.7,
  atRest: { triangles: 1_000_000, density: SHARP },
};

const LIGHT_PROCESSOR: Machine = {
  limits: {
    least: { triangles: 2000, density: 0.5 },
    most: { triangles: 40_000, density: 1 },
  },
  start: 0.2,
  atRest: { triangles: 120_000, density: 1.5 },
};

/** where a model was too much for a machine (guard.ts) */
const LEAST: Machine = {
  limits: sizes(0.5, 1),
  start: 0,
  atRest: { triangles: 1, density: 1 },
};

const LIGHT_LEAST: Machine = {
  limits: {
    least: { triangles: 2000, density: 0.5 },
    most: { triangles: 20_000, density: 1 },
  },
  start: 0,
  atRest: { triangles: 40_000, density: 1 },
};

interface Options {
  isSoftware: boolean;
  /** the model has shorter lists of triangles */
  isLight: boolean;
  isLeast: boolean;
}

export type Pace = ReturnType<typeof createPace>;

export function createPace(options: Options) {
  const { limits, start, atRest } = machineFor(options);
  const governor = createGovernor(limits, start);
  let last = 0;
  let wasMoving = false;
  const fitted = ({ triangles, density }: Effort) => ({
    triangles,
    density: Math.min(devicePixelRatio || 1, density),
  });

  return {
    /** what the first picture gets */
    first: () => fitted(governor.effort()),
    isLight: options.isLight,
    /** the triangles that the picture has which stays when nothing moves */
    triangles: atRest.triangles,
    /** what the picture gets that is drawn now; when something moves the next one follows at once */
    effort(isMoving: boolean, now: number): Effort {
      if (wasMoving) {
        governor.watch(now - last, now);
      } else {
        governor.restart();
      }
      last = now;
      wasMoving = isMoving;
      return fitted(isMoving ? governor.effort() : atRest);
    },
  };
}

function machineFor({ isSoftware, isLight, isLeast }: Options) {
  if (isLeast) {
    return isLight ? LIGHT_LEAST : LEAST;
  }
  if (isLight) {
    return isSoftware ? LIGHT_PROCESSOR : LIGHT_CARD;
  }
  return isSoftware ? PROCESSOR : CARD;
}
