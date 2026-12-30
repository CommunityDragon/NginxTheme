// Tells a camera that is on its way from one that rests, and how long the pictures take on its way. While it is on its
// way every picture has to be quick; once it rests the picture gets sharp, which takes long.
import type { Matrix } from "../scene/matrix.ts";

/** the camera counts as moving until it has not moved for so many ms. Until then the pictures go on: only from
 *  pictures that follow each other the governor sees how long one takes */
const STILL = 100;
/** And until so many pictures in a row show the same. A slow machine takes longer than that time for one picture: a
 *  finger that has nothing new to say in between would bring it a sharp one, and it would never get out of that */
const SAME = 2;

/** what a picture is about to show */
export interface Watched {
  /** it is not what the last one showed */
  hasMoved: boolean;
  /** the camera is still on its way */
  isMoving: boolean;
  /** How many ms the last picture took that showed something new; 0 when this one shows nothing new, and undefined when
   *  the camera rested until now */
  took: number | undefined;
}

export function createRest() {
  let last: Matrix | undefined;
  let lastPicture = 0;
  let lastMove = 0;
  let same = 0;
  let wasMoving = false;
  /** The longest time between two pictures since the last new one. One that shows nothing new costs nothing, so the time
   *  after it says nothing */
  let longest = 0;
  return {
    /** the next picture begins at the time `now` */
    watch(matrix: Matrix, now: number): Watched {
      const hasMoved = !last?.every((value, i) => value === matrix[i]);
      longest = Math.max(longest, now - lastPicture);
      const took = hasMoved ? longest : 0;
      const hasRested = !wasMoving;
      if (hasMoved) {
        last = matrix;
        lastMove = now;
        longest = 0;
      }

      same = hasMoved ? 0 : same + 1;
      wasMoving = now - lastMove < STILL || same < SAME;
      lastPicture = now;
      return { hasMoved, isMoving: wasMoving, took: hasRested ? undefined : took };
    },
    /** the next picture is a new one, whatever it shows */
    clear() {
      last = undefined;
    },
  };
}
