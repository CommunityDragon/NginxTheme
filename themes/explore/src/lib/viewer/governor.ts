// Finds out how much a machine can draw. It watches how long pictures take while something moves, and gives them
// more triangles and pixels or fewer. It goes down as far as it has to at once, and up in small steps; a step that
// was too much is not tried again for a while, so it does not swing to and fro.

/** how much a picture gets */
export interface Effort {
  triangles: number;
  /** canvas pixels for a CSS pixel */
  density: number;
}

/** what it chooses between */
export interface Limits {
  least: Effort;
  most: Effort;
}

/** A mean of more ms than this between two pictures is too slow, and GOAL is where it goes then. A phone that saves
 *  its battery draws 30 pictures a second, one in 33 ms, whatever they cost: that is no reason for less */
const SLOW = 35;
const GOAL = 25;
/** below this a machine keeps up with a screen of 60 pictures a second, and may get more */
const QUICK = 18.5;
/** it looks at the pictures of so many ms, but at least at so many of them */
const LOOK = { slow: 180, quick: 420 };
const FEWEST = 2;
/** the pictures right after a change were begun before it */
const SKIPPED = 2;
/** a single gap that long is no slow picture: the page was in the background, or something else had the machine.
 *  Two of them in a row are what a machine can do that is much too slow */
const PAUSE = 1000;
/** the effort goes from 0 to 1 */
const STEP = 0.07;
const SMALLEST_STEP = 0.04;
/** for how long it stays below what was too much, in ms; twice as long each time */
const WARY = 6000;
/** one sees the picture change with its density: only when that is worth it */
const DENSITY_STEP = 0.125;

export type Governor = ReturnType<typeof createGovernor>;

/** `start` is the effort of the first pictures, 0 to 1 */
export function createGovernor({ least, most }: Limits, start: number) {
  let effort = start;
  let density = densityAt(start);
  let watched = 0;
  let pictures = 0;
  let skipped = 0;
  let pauses = 0;
  /** what was too much, and until when that counts */
  let ceiling = 2;
  let waryUntil = 0;
  let waryFor = WARY;

  function densityAt(share: number) {
    const exact = least.density + (most.density - least.density) * share;
    return Math.round(exact / DENSITY_STEP) * DENSITY_STEP;
  }

  function change(next: number) {
    effort = Math.min(1, Math.max(0, next));
    const wanted = least.density + (most.density - least.density) * effort;
    if (Math.abs(wanted - density) >= DENSITY_STEP) {
      density = densityAt(effort);
    }
    restart();
    skipped = SKIPPED;
  }

  function restart() {
    watched = 0;
    pictures = 0;
  }

  function lower(mean: number, now: number) {
    ceiling = effort;
    waryUntil = now + waryFor;
    waryFor *= 2;
    // twice the triangles or twice the pixels take about twice as long
    const pixels = (most.density / least.density) ** 2;
    const range = Math.log(Math.max(pixels, most.triangles / least.triangles));
    change(effort - Math.max(SMALLEST_STEP, Math.log(mean / GOAL) / Math.max(1, range)));
  }

  return {
    /** while something moves */
    effort: (): Effort => ({
      triangles: Math.round(least.triangles * (most.triangles / least.triangles) ** effort),
      density,
    }),
    /** `ms` have passed since the picture before this one, while something moved */
    watch(ms: number, now: number) {
      pauses = ms > PAUSE ? pauses + 1 : 0;
      if (pauses === 1) {
        restart();
        return;
      }
      if (pauses > 1) {
        lower(ms, now);
        return;
      }
      if (skipped > 0) {
        skipped -= 1;
        return;
      }

      watched += ms;
      pictures += 1;
      const mean = watched / pictures;
      if (watched >= LOOK.slow && pictures >= FEWEST && mean > SLOW) {
        if (effort > 0) {
          lower(mean, now);
        } else {
          restart();
        }
      } else if (watched >= LOOK.quick) {
        const top = now < waryUntil ? ceiling - SMALLEST_STEP : 1;
        if (mean < QUICK && effort < top) {
          change(Math.min(top, effort + STEP));
        } else {
          restart();
        }
      }
    },
    /** something else begins to move: the time until now does not count */
    restart,
    /** 0 to 1 */
    level: () => effort,
  };
}
