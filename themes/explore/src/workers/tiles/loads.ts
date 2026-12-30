// What is fetched next: the most important thing, and with it what lies close to it in the file. One request
// for some neighbours takes about as long as one for each of them.

/** a file that could not be fetched; the status is 0 when there was no answer */
export class LoadError extends Error {
  readonly status: number;
  constructor(url: string, status: number) {
    super(`${status} ${url}`);
    this.status = status;
  }
}

/** a part of a file that somebody waits for */
export interface Part {
  wish: number;
  file: string;
  from: number;
  /** the first byte after it */
  to: number;
}

/** one request */
export interface Load {
  file: string;
  from: number;
  to: number;
  /** in the order in which they lie in the file */
  parts: Part[];
}

/** bytes between two neighbours that are fetched for nothing, and the most that one request brings */
const GAP = 16 << 10;
const LARGEST = 256 << 10;

const PARTIAL = 206;

/** `waiting` has the most important part first; undefined when there is none */
export function nextLoad(waiting: Part[]): Load | undefined {
  const [first] = waiting;
  if (!first) {
    return undefined;
  }
  const inFile = waiting
    .filter(({ file }) => file === first.file)
    .sort((one, other) => one.from - other.from);
  let low = inFile.indexOf(first);
  let high = low;

  const fits = (from: number, to: number) => to - from <= LARGEST;
  for (let isGrowing = true; isGrowing; ) {
    const [before, after] = [inFile[low - 1], inFile[high + 1]];
    const [from, to] = [inFile[low].from, inFile[high].to];
    isGrowing = false;
    if (after && after.from - to <= GAP && fits(from, after.to)) {
      high += 1;
      isGrowing = true;
    }
    if (before && from - before.to <= GAP && fits(before.from, inFile[high].to)) {
      low -= 1;
      isGrowing = true;
    }
  }
  return {
    file: first.file,
    from: inFile[low].from,
    to: inFile[high].to,
    parts: inFile.slice(low, high + 1),
  };
}

interface Receiver {
  /** gets each part as soon as it is there: the bytes are only good until the promise it returns settles */
  onPart(part: Part, bytes: Uint8Array<ArrayBuffer>): Promise<void>;
  onBytes?(count: number): void;
}

/** fetches it; settles when all of its parts were taken */
export async function fetchLoad(
  folder: string,
  { file, from, to, parts }: Load,
  { onPart, onBytes }: Receiver,
) {
  const url = folder + file;
  const response = await fetch(url, { headers: { range: `bytes=${from}-${to - 1}` } }).catch(() => {
    throw new LoadError(url, 0);
  });
  if (!response.ok || !response.body) {
    throw new LoadError(url, response.status);
  }

  const bytes = new Uint8Array(to - from);
  // a server that knows no ranges sends the file from its start
  let place = response.status === PARTIAL ? from : 0;
  let next = 0;
  const taken: Promise<void>[] = [];
  const reader = response.body.getReader();
  for (let step = await reader.read(); !step.done && place < to; step = await reader.read()) {
    const { value } = step;
    const wanted = value.subarray(Math.max(0, from - place), Math.max(0, to - place));
    bytes.set(wanted, Math.max(0, place - from));
    onBytes?.(wanted.length);
    place += value.length;
    while (next < parts.length && parts[next].to <= place) {
      const part = parts[next];
      taken.push(onPart(part, bytes.subarray(part.from - from, part.to - from)));
      next += 1;
    }
  }
  await reader.cancel().catch(() => undefined);
  await Promise.all(taken);
  if (next < parts.length) {
    throw new LoadError(url, 0);
  }
  return bytes;
}
