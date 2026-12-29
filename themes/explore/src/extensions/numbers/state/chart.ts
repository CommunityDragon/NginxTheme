// Where a number's line goes: how long it was what, and what stands along both axes. Places are shares
// of the plot, from 0 to 100, from the left and from the top.
import { byVersion, TEST_SERVER } from "../../../lib/versions.ts";
import type { Series } from "./series.ts";
import { atRank } from "./work-out.ts";

/** a value and the patches that had it, by their place among all patches of the chart */
export interface Held {
  from: number;
  to: number;
  value: number;
}

const WHOLE = 100;

/** the oldest first, the test server last */
const inOrder = (one: string, other: string) =>
  Number(one === TEST_SERVER) - Number(other === TEST_SERVER) || byVersion(one, other);

/** every patch from the oldest that is known up to the one that shows */
export function patchesFrom(oldest: string, shown: string, all: string[], known: string[]) {
  const isWithin = (patch: string) => inOrder(patch, oldest) >= 0 && inOrder(patch, shown) <= 0;
  return [...new Set([...all, ...known])].filter(isWithin).sort(inOrder);
}

/** a value holds until the next one; what was there before the chart begins holds from its start */
export function heldValues({ points }: Series, patches: string[], rank: number): Held[] {
  const all: Held[] = [];
  const starts = points.map(({ patch }) => patches.indexOf(patch));
  points.forEach(({ values }, index) => {
    const end = index + 1 < points.length ? starts[index + 1] - 1 : patches.length - 1;
    const from = Math.max(starts[index], 0);
    if (values === undefined || end < from) {
      return;
    }
    const value = atRank(values, rank);
    const last = all.at(-1);
    if (last?.value === value && last.to === from - 1) {
      last.to = end;
    } else {
      all.push({ from, to: end, value });
    }
  });
  return all;
}

const NICE = [1, 2, 2.5, 5, 10];
const MOST_LINES = 4;

/** round numbers around all values, the lowest first */
export function valueTicks(held: Held[]): number[] {
  const values = held.map(({ value }) => value);
  const [least, most] = [Math.min(...values), Math.max(...values)];
  const rough = (most - least || Math.abs(most) || 1) / MOST_LINES;
  const size = 10 ** Math.floor(Math.log10(rough));
  const step = size * (NICE.find((nice) => nice * size >= rough) ?? WHOLE);

  const first = Math.floor(least / step);
  const count = Math.ceil(most / step) - first;
  const digits = Math.max(0, 2 - Math.floor(Math.log10(step)));
  return Array.from({ length: count + 1 }, (_, index) =>
    Number(((first + index) * step).toFixed(digits)),
  );
}

/** two labels closer than this share of the plot would touch on a phone */
const LEAST_APART = 11;
const MOST_LABELS = 6;

export const placeOf = (index: number, count: number) =>
  count > 1 ? (index / (count - 1)) * WHOLE : WHOLE;

const season = (patch: string) => patch.split(".")[0];

/** the patches with a label below the line: the first of each year, or every so many of a short time */
export function patchTicks(patches: string[]): number[] {
  const count = patches.length;
  const firsts = patches.flatMap((patch, index) =>
    index === 0 || (patch !== TEST_SERVER && season(patch) !== season(patches[index - 1]))
      ? index
      : [],
  );
  if (firsts.length < 3) {
    const every = Math.ceil(count / MOST_LABELS);
    return patches.flatMap((_, index) => (index % every === 0 ? index : []));
  }
  const isTooNear = placeOf(firsts[1], count) < LEAST_APART;
  return isTooNear ? firsts.slice(1) : firsts;
}

/** how far down a value is */
export function heightOf(value: number, ticks: number[]) {
  const [least, most] = [ticks[0], ticks[ticks.length - 1]];
  return most === least ? WHOLE / 2 : ((most - value) / (most - least)) * WHOLE;
}

const short = (place: number) => Number(place.toFixed(2));

/** the line as an SVG path: level while a value holds, and a new start after a gap */
export function lineOf(held: Held[], ticks: number[], count: number) {
  return held
    .map(({ from, to, value }, index) => {
      const joins = held[index - 1]?.to === from - 1;
      const next = held[index + 1]?.from === to + 1 ? to + 1 : to;
      const height = short(heightOf(value, ticks));
      const start = joins ? "V" : `M${short(placeOf(from, count))} `;
      return `${start}${height}H${short(placeOf(next, count))}`;
    })
    .join("");
}

/** the value a patch had */
export const heldAt = (held: Held[], index: number) =>
  held.find(({ from, to }) => from <= index && index <= to);

/** the next patch that has another value than the one at `index`, or the end */
export function nextChange(held: Held[], index: number, count: number, direction: 1 | -1) {
  const starts = [0, ...held.map(({ from }) => from), ...held.map(({ to }) => to + 1), count - 1]
    .filter((start) => start < count)
    .sort((one, other) => (one - other) * direction);
  return starts.find((start) => (start - index) * direction > 0) ?? index;
}
