// What is fetched next: the most important thing, and with it what lies close to it in the file. One request
// for some neighbours takes about as long as one for each of them.

import { fetchAnswer, unlessSilent } from "../../lib/fetch-watched.ts";
import { type Buffers, release } from "./buffers.ts";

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
const GAP = 32 << 10;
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
  buffers: Buffers;
  /** gets each part as soon as it is there: the bytes are only good until it returns */
  onPart(part: Part, bytes: Uint8Array): void;
  onBytes?(count: number): void;
}

/** the files that the browser's cache is busy with */
const inCache = new Set<string>();

/** Fetches it, and settles when all of its parts were handed over. A browser lets only one request at a time through
 *  to a file that it may keep a copy of, and the others wait. So one goes through its cache, and those that come
 *  while it is on its way go round it. */
export async function fetchLoad(folder: string, load: Load, receiver: Receiver) {
  const url = folder + load.file;
  if (inCache.has(url)) {
    await fetchParts(url, load, { ...receiver, cache: "no-store" });
    return;
  }

  inCache.add(url);
  try {
    await fetchParts(url, load, { ...receiver, cache: "default" });
  } finally {
    inCache.delete(url);
  }
}

async function fetchParts(
  url: string,
  { from, to, parts }: Load,
  { buffers, onPart, onBytes, cache }: Receiver & { cache: RequestCache },
) {
  const headers = { range: `bytes=${from}-${to - 1}` };
  const response = await fetchAnswer(url, { headers, cache }).catch(() => {
    throw new LoadError(url, 0);
  });
  if (!response.ok || !response.body) {
    throw new LoadError(url, response.status);
  }

  let next = 0;
  // a server that knows no ranges sends the file from its start
  const skipped = response.status === PARTIAL ? 0 : from;
  const size = to - from;
  const room = buffers.take(Math.max(size, LARGEST));
  const used = await readBody(response.body, { room, skipped, size }, (filled, count) => {
    onBytes?.(count);
    while (next < parts.length && parts[next].to - from <= filled.length) {
      const part = parts[next];
      onPart(part, filled.subarray(part.from - from, part.to - from));
      next += 1;
    }
  });
  if (size > LARGEST) {
    // hardly anything else is as large
    release(used);
  } else {
    buffers.giveBack(used);
  }
  if (next < parts.length) {
    throw new LoadError(url, 0);
  }
}

/** where the bytes of an answer go: `size` of them after the first `skipped` */
interface Target {
  room: ArrayBuffer;
  skipped: number;
  size: number;
}

/** Reads an answer into memory that is there already. `onFilled` gets all there is so far, and how much of that is
 *  new. Gives the memory back, which may have moved to another buffer. An answer is read up to its very end: the
 *  browser keeps no copy of one that was left before. */
async function readBody(
  body: ReadableStream<Uint8Array<ArrayBuffer>>,
  { room, skipped, size }: Target,
  onFilled: (filled: Uint8Array, count: number) => void,
) {
  const own = skipped === 0 ? readerIntoRoom(body) : undefined;
  let filled = 0;
  if (own) {
    const next = (view: Uint8Array<ArrayBuffer>) => unlessSilent(own.read(view), () => leave(own));
    let buffer = room;
    while (filled < size) {
      const { value, done } = await next(new Uint8Array(buffer, filled, size - filled));
      buffer = value?.buffer ?? buffer;
      if (done || !value) {
        break;
      }
      filled += value.length;
      onFilled(new Uint8Array(buffer, 0, filled), value.length);
    }
    const { done } = await next(new Uint8Array(1));
    if (!done) {
      await own.cancel();
    }
    return buffer;
  }

  const reader = body.getReader();
  const next = () => unlessSilent(reader.read(), () => leave(reader));
  const bytes = new Uint8Array(room, 0, size);
  let place = -skipped;
  for (let step = await next(); !step.done && filled < size; step = await next()) {
    const wanted = step.value.subarray(Math.max(0, -place), Math.max(0, size - place));
    bytes.set(wanted, filled);
    filled += wanted.length;
    place += step.value.length;
    onFilled(bytes.subarray(0, filled), wanted.length);
  }
  await leave(reader);
  return room;
}

const leave = (reader: ReadableStreamGenericReader) => reader.cancel().catch(() => undefined);

/** undefined in a browser that can only make new memory for what arrives */
function readerIntoRoom(body: ReadableStream<Uint8Array<ArrayBuffer>>) {
  try {
    return body.getReader({ mode: "byob" });
  } catch {
    return undefined;
  }
}
