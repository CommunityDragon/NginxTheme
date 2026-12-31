// How a number of a game is written.

/** a stat and its name (components/StatGrid) */
export interface Stat {
  id: string;
  name: string;
  /** of the name, when it is not in the page's language */
  lang?: string;
  value: string;
  /** smaller, beside the value */
  aside?: string;
}

const HUNDRED = 100;
const TEN = 10;

/** as short as a tooltip has it: 185, 62.5, 1.75 */
export const written = (value: number) => String(asWritten(value));

/** the number that is left of it then */
export function asWritten(value: number) {
  const size = Math.abs(value);
  let digits = 2;
  if (size >= HUNDRED) {
    digits = 0;
  } else if (size >= TEN) {
    digits = 1;
  }
  return Number(value.toFixed(digits));
}

/** a share in percent: 0.3 is "30%" */
export const inPercent = (share: number) => `${written(share * HUNDRED)}%`;
