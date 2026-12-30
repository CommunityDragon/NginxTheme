// How sharp a model is drawn. While something moves the pictures have to follow each other, so a machine that
// cannot keep up draws fewer pixels (governor.ts). Once all stands still there is time for a sharp one.
import { createGovernor, type Limits } from "./governor.ts";

/** canvas pixels for a CSS pixel; there are more on some phones, and nobody sees them */
const SHARP = 2;

/** a model has as many triangles as it has: only the pixels change */
const sizes = (least: number, most: number): Limits => ({
  least: { triangles: 1, density: least },
  most: { triangles: 1, density: most },
});

const CARD = { limits: sizes(0.75, SHARP), start: 1, atRest: SHARP };
/** without a graphics card */
const PROCESSOR = { limits: sizes(0.5, 1), start: 0, atRest: 1.5 };

export type Pace = ReturnType<typeof createPace>;

export function createPace(isSoftware: boolean) {
  const { limits, start, atRest } = isSoftware ? PROCESSOR : CARD;
  const governor = createGovernor(limits, start);
  let last = 0;
  let wasMoving = false;

  return {
    /** the density of the picture that is drawn now; when something moves the next one follows at once */
    density(isMoving: boolean, now: number) {
      if (wasMoving) {
        governor.watch(now - last, now);
      } else {
        governor.restart();
      }
      last = now;
      wasMoving = isMoving;
      return Math.min(devicePixelRatio || 1, isMoving ? governor.effort().density : atRest);
    },
  };
}
