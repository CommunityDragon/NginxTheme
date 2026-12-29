// How a number of a game is written.

const HUNDRED = 100;
const TEN = 10;

/** as short as a tooltip has it: 185, 62.5, 1.75 */
export function written(value: number) {
  const size = Math.abs(value);
  let digits = 2;
  if (size >= HUNDRED) {
    digits = 0;
  } else if (size >= TEN) {
    digits = 1;
  }
  return String(Number(value.toFixed(digits)));
}

/** a share in percent: 0.3 is "30%" */
export const inPercent = (share: number) => `${written(share * HUNDRED)}%`;
