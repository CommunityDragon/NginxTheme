// Which moments of an animation a moving picture has, and how long each of them stays.

/** what a file may have */
export interface Pictures {
  /** pictures a second */
  rate: number;
  most: number;
}

/** a long animation gets fewer pictures a second, but never fewer than so many: it is cut before that */
const LEAST_RATE = 12;

export interface Timing {
  /** how many pictures there are */
  count: number;
  /** the seconds of the animation from one to the next */
  step: number;
  /** how many ms each stays */
  gaps: number[];
  /** how many there are in a second, about */
  rate: number;
}

/** once round an animation of so many seconds, played at that speed */
export function timingOf(duration: number, speed: number, { rate, most }: Pictures): Timing {
  const seconds = Math.min(duration / speed, most / LEAST_RATE);
  const count = Math.min(most, Math.max(1, Math.round(seconds * rate)));
  const endOf = (picture: number) => Math.round((seconds * 1000 * picture) / count);
  return {
    count,
    rate: Math.round(count / seconds),
    step: (seconds * speed) / count,
    gaps: Array.from({ length: count }, (_, picture) => endOf(picture + 1) - endOf(picture)),
  };
}
