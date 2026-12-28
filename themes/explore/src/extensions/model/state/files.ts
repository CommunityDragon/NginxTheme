// Fetches the model's files and counts how far they are.
import { HttpError } from "../../../lib/localized";

const NOT_FOUND = 404;

/** a set of downloads that show one progress and stop together */
export interface Downloads {
  bytes(url: string): Promise<ArrayBuffer>;
  json<T>(url: string): Promise<T>;
  signal: AbortSignal;
}

/** `onProgress` gets 0 to 1. A file counts from the moment it is asked for, so asking for more can
 *  take the share back: only the furthest point reached is told */
export function startDownloads(
  signal: AbortSignal,
  onProgress: (share: number) => void,
): Downloads {
  const shares: number[] = [];
  let furthest = 0;
  const tell = () => {
    const sum = shares.reduce((total, share) => total + share, 0);
    furthest = Math.max(furthest, sum / shares.length);
    onProgress(furthest);
  };

  const bytes = async (url: string) => {
    const place = shares.push(0) - 1;
    const buffer = await fetchBytes(url, signal, (share) => {
      shares[place] = share;
      tell();
    });
    shares[place] = 1;
    tell();
    return buffer;
  };
  return {
    signal,
    bytes,
    json: async <T>(url: string) => JSON.parse(new TextDecoder().decode(await bytes(url))) as T,
  };
}

/** the file's bytes; throws an HttpError (status 0 when the network failed) */
async function fetchBytes(url: string, signal: AbortSignal, onShare: (share: number) => void) {
  const response = await fetch(url, { signal }).catch((error: unknown) => {
    signal.throwIfAborted();
    throw error instanceof TypeError ? new HttpError(url, 0) : error;
  });
  if (!response.ok) {
    throw new HttpError(url, response.status);
  }
  // a compressed file's length counts other bytes than the ones that come out
  const total = response.headers.has("content-encoding")
    ? 0
    : Number(response.headers.get("content-length"));
  if (!response.body || !total) {
    return response.arrayBuffer();
  }

  const out = new Uint8Array(total);
  const reader = response.body.getReader();
  let size = 0;
  for (let step = await reader.read(); !step.done; step = await reader.read()) {
    if (size + step.value.length > total) {
      throw new HttpError(url, 0);
    }
    out.set(step.value, size);
    size += step.value.length;
    onShare(size / total);
  }
  return out.buffer.slice(0, size);
}

export const isMissing = (error: unknown) =>
  error instanceof HttpError && error.status === NOT_FOUND;

/** the promise's value, or undefined when the file is not there */
export const ifPresent = <T>(promise: Promise<T>): Promise<T | undefined> =>
  promise.catch((error: unknown) => {
    if (isMissing(error)) {
      return undefined;
    }
    throw error;
  });

/** the texts of what a character's skins share, to look up objects in: see effects/objects.ts */
export async function loadDefinitions(root: string, character: string, downloads: Downloads) {
  const folder = `${root}data/characters/${character}/${character}`;
  const texts = await Promise.all(
    ["_multi", ""].map((kind) => ifPresent(downloads.bytes(`${folder}${kind}.bin.json`))),
  );
  return texts.map((bytes) => (bytes ? new TextDecoder().decode(bytes) : ""));
}

/** runs the work on every item, a few at a time */
export async function inTurns<T>(
  items: T[],
  atOnce: number,
  work: (item: T) => Promise<void>,
): Promise<void> {
  const queue = [...items];
  const worker = async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) {
      await work(item);
    }
  };
  await Promise.all(Array.from({ length: atOnce }, worker));
}
