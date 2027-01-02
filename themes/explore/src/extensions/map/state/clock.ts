// Decides when the map is drawn: when something changed, and over and over while its figures move. Those
// get fewer pictures a second than the camera, and stand still on a computer that is too slow for it.
import { askFrame, dropFrame } from "../../../lib/viewer/frames.ts";

/** the figures get a new picture after so many ms: the game's animations have 30 a second */
const PACE = 1000 / 30 - 4;
/** the longest step of the camera and the figures, in seconds: a page from the background goes on where
 *  it was */
const LONGEST_STEP = 0.1;
/** so many pictures in a row that each came this late, in ms, say that the computer is too slow */
const TOO_LATE = 90;
const LATE_IN_A_ROW = 12;

interface Work {
  /** draws a picture; says whether the camera is still on its way. `passed` is in seconds */
  draw(passed: number): boolean;
  /** whether anything on the map moves by itself */
  isLively?(): boolean;
  /** makes the pictures easier to draw; false when that is no longer possible */
  ease?(): boolean;
}

const never = () => false;

export function createClock({ draw, isLively = never, ease = never }: Work) {
  let next = 0;
  let last = 0;
  let isWanted = false;
  let late = 0;
  let isSlow = false;
  let seconds = 0;
  /** nobody looks */
  let isResting = false;

  function schedule() {
    if (next === 0 && !isResting) {
      next = askFrame(tick);
    }
  }

  function tick(now: number) {
    next = 0;
    const since = last > 0 ? now - last : 0;
    if (!isWanted && since < PACE) {
      schedule();
      return;
    }

    isWanted = false;
    const passed = last > 0 ? Math.min(LONGEST_STEP, since / 1000) : 1 / 60;
    const isMoving = !isSlow && isLively();
    if (isMoving) {
      seconds += passed;
      late = since > TOO_LATE ? late + 1 : 0;
      if (late >= LATE_IN_A_ROW) {
        late = 0;
        isSlow = !ease();
      }
    }

    const isFlying = draw(passed);
    isWanted = isFlying;
    // the picture may have been the first in which something moves
    const goesOn = isFlying || (!isSlow && isLively());
    last = goesOn ? now : 0;
    if (goesOn) {
      schedule();
    }
  }

  return {
    /** how long the figures and the effects have moved */
    seconds: () => seconds,
    /** draws the next picture soon */
    redraw() {
      isWanted = true;
      schedule();
    },
    /** no pictures from now on; or the one that somebody asked for meanwhile */
    rest(isOutOfSight: boolean) {
      isResting = isOutOfSight;
      if (isResting && next !== 0) {
        isWanted = true;
        dropFrame(next);
        next = 0;
        last = 0;
      } else if (!isResting && isWanted) {
        schedule();
      }
    },
    stop() {
      dropFrame(next);
      next = 0;
      last = 0;
    },
  };
}
