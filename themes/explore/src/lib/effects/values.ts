// The numbers of an effect. Most are a constant or a curve, many with a random factor for each
// particle, and some are a rate the game adds up over a particle's life. Whoever reads one gives the
// time: how far the emitter is, or how old the particle is, both from 0 to 1.

/** a random factor: `factors[i]` belongs to a random number of `keys[i]`, with a line between two */
interface Chance {
  keys: number[];
  factors: number[];
}

/** a value over time. A constant is a curve with one key */
export interface Curve {
  times: number[];
  /** the numbers at each time: one for a rate, three for a place, four for a colour */
  rows: number[][];
  /** one for each number, undefined for one that is not random; empty when none is */
  chances: (Chance | undefined)[];
}

type Fields = Record<string, unknown>;

/** a random number from 0 to 1 */
export type Draw = () => number;

/** how finely a summed-up curve is stored, as in the game */
const STEPS = 63;

export const constant = (...row: number[]): Curve => ({ times: [0], rows: [row], chances: [] });

/** a value of a .bin.json: { constantValue, dynamics: { times, values, probabilityTables } } */
export function readCurve(value: unknown, fallback: number[]): Curve {
  const { constantValue, dynamics } = (value ?? {}) as {
    constantValue?: unknown;
    dynamics?: Fields;
  };
  const fixed = rowOf(constantValue) ?? fallback;
  const times = dynamics?.times as number[] | undefined;
  const values = dynamics?.values as unknown[] | undefined;
  if (!dynamics || !times?.length || !values?.length) {
    return constant(...fixed);
  }

  const rows = times.map((_, i) => rowOf(values[Math.min(i, values.length - 1)]) ?? fallback);
  // the curves with random factors stand alone; the plain ones multiply the constant
  if (!String(dynamics.__type ?? "VariableData").endsWith("VariableData")) {
    return { times, rows: rows.map((row) => row.map((x, k) => x * (fixed[k] ?? 1))), chances: [] };
  }
  const tables = (dynamics.probabilityTables ?? []) as (Fields | null)[];
  return { times, rows, chances: tables[0] === undefined ? [] : tables.map(readChance) };
}

const rowOf = (value: unknown) => {
  if (typeof value === "number") {
    return [value];
  }
  return Array.isArray(value) ? (value as number[]) : undefined;
};

function readChance(table: Fields | null): Chance | undefined {
  if (!table) {
    return undefined;
  }
  const keys = (table.keyTimes ?? []) as number[];
  const factors = (table.keyValues ?? []) as number[];
  if (keys.length === 0) {
    const single = (table.singleValue as number | undefined) ?? 1;
    return single === 1 ? undefined : { keys: [0], factors: [single] };
  }
  return factors.length === keys.length ? { keys, factors } : { keys: [0], factors: [0] };
}

/** the curve's numbers at a time, written into `out`; the first and last keys hold before and after */
export function sample({ times, rows }: Curve, time: number, out: number[]): number[] {
  const last = times.length - 1;
  if (last === 0) {
    const [row] = rows;
    for (let k = 0; k < row.length; k += 1) {
      out[k] = row[k];
    }
    return out;
  }

  let next = 0;
  while (next <= last && times[next] < time) {
    next += 1;
  }

  const before = rows[Math.max(0, next - 1)];
  const after = rows[Math.min(last, next)];
  const from = times[Math.max(0, next - 1)];
  const span = times[Math.min(last, next)] - from;
  const share = span > 0 ? (time - from) / span : 0;
  for (let k = 0; k < before.length; k += 1) {
    out[k] = before[k] + (after[k] - before[k]) * share;
  }
  return out;
}

/** The same, times each number's random factor. `draw` runs once for each number that has one. A list that is made
 *  here has its final length at once: thousands of them in a second fill the memory otherwise */
export function sampleRandom(
  curve: Curve,
  time: number,
  draw: Draw,
  out: number[] = curve.rows[0].slice(),
): number[] {
  sample(curve, time, out);
  curve.chances.forEach((chance, k) => {
    if (chance && k < out.length) {
      out[k] *= factorOf(chance, draw());
    }
  });
  return out;
}

function factorOf({ keys, factors }: Chance, random: number) {
  const next = keys.findIndex((key) => key >= random);
  if (next <= 0) {
    return factors[next < 0 ? factors.length - 1 : 0];
  }
  const share = (random - keys[next - 1]) / (keys[next] - keys[next - 1]);
  return factors[next - 1] + (factors[next] - factors[next - 1]) * share;
}

/** a rate as what it has added up to at each time. The game does this only for a real curve: a
 *  constant stays the one number it is */
export function sumUp(curve: Curve): Curve {
  const { times } = curve;
  if (times.length < 2) {
    return curve;
  }

  const width = curve.rows[0].length;
  const sums = [new Array<number>(width).fill(0)];
  const now: number[] = [];
  for (let step = 1; step <= STEPS; step += 1) {
    sample(curve, (step - 0.5) / STEPS, now);
    sums.push(sums[step - 1].map((sum, k) => sum + now[k] / STEPS));
  }
  const summed: Curve = {
    times: sums.map((_, step) => step / STEPS),
    rows: sums,
    chances: curve.chances,
  };

  // it counts from the curve's first key
  const start = sample(summed, times[0], []);
  summed.rows = sums.map((row) => row.map((sum, k) => sum - start[k]));
  return summed;
}
