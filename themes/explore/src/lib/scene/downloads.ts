// Fetches the files a 3D view needs and counts how far they are.
import { fetchWatched } from "../fetch-watched.ts";
import { HttpError } from "../http-error.ts";
import { createTurns } from "../turns.ts";

const NOT_FOUND = 404;
/** who reads a file piece by piece gets no more than so many bytes at once */
const PIECE = 65_536;
/** so many bytes are half the way of a file whose size nobody says, as with every packed one */
const HALF_WAY = 524_288;

/** a set of downloads that show one progress and stop together */
export interface Downloads {
  /** `size` is how many bytes the file has, for a server that sends it packed and does not say */
  bytes(url: string, size?: number): Promise<ArrayBuffer>;
  json<T>(url: string): Promise<T>;
  /** the file's bytes as they arrive, with time for other work in between. Not there where a file comes as a whole */
  pieces?(url: string): AsyncIterable<Uint8Array>;
  signal: AbortSignal;
}

/** downloads whose progress may have a share of what is fetched elsewhere, such as in a worker */
export interface CountedDownloads extends Downloads {
  /** the result gets told how much of that has arrived, 0 to 1 */
  follow(): (share: number) => void;
}

/** `onProgress` gets 0 to 1. A file counts from the moment it is asked for, so asking for more can
 *  take the share back: only the furthest point reached is told */
export function startDownloads(
  signal: AbortSignal,
  onProgress: (share: number) => void,
): CountedDownloads {
  const shares: number[] = [];
  let furthest = 0;
  const tell = () => {
    const sum = shares.reduce((total, share) => total + share, 0);
    furthest = Math.max(furthest, sum / shares.length);
    onProgress(furthest);
  };

  const follow = () => {
    const place = shares.push(0) - 1;
    return (share: number) => {
      shares[place] = share;
      tell();
    };
  };
  const bytes = async (url: string, size = 0) => {
    const onShare = follow();
    const buffer = await fetchBytes(url, size, signal, onShare);
    onShare(1);
    return buffer;
  };
  async function* pieces(url: string) {
    const onShare = follow();
    const { body } = await openFile(url, signal);
    yield* inShortTurns(body?.pipeThrough(counting(onShare)));
    onShare(1);
  }
  return {
    signal,
    bytes,
    pieces,
    follow,
    json: async <T>(url: string) => JSON.parse(new TextDecoder().decode(await bytes(url))) as T,
  };
}

/** the file's bytes; throws an HttpError (status 0 when the network failed) */
async function fetchBytes(
  url: string,
  knownSize: number,
  signal: AbortSignal,
  onShare: (share: number) => void,
) {
  const response = await openFile(url, signal);
  // a compressed file's length counts other bytes than the ones that come out
  const total = response.headers.has("content-encoding")
    ? knownSize
    : Number(response.headers.get("content-length")) || knownSize;
  if (!response.body) {
    return response.arrayBuffer();
  }
  if (!total) {
    return new Response(response.body.pipeThrough(counting(onShare))).arrayBuffer();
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
  // a copy takes as much memory once more, which a phone may not have for a large file
  return size === total ? out.buffer : out.buffer.slice(0, size);
}

/** passes everything on. Each piece brings the share further, and only the end of the file makes it whole */
function counting(onShare: (share: number) => void) {
  let size = 0;
  return new TransformStream<Uint8Array, Uint8Array>({
    transform(piece, passOn) {
      size += piece.length;
      onShare(size / (size + HALF_WAY));
      passOn.enqueue(piece);
    },
  });
}

async function openFile(url: string, signal: AbortSignal) {
  const response = await fetchWatched(url, { signal }).catch((error: unknown) => {
    signal.throwIfAborted();
    throw error instanceof TypeError ? new HttpError(url, 0) : error;
  });
  if (!response.ok) {
    throw new HttpError(url, response.status);
  }
  return response;
}

/** the pieces of a file for whoever reads it */
export async function* piecesOf(downloads: Downloads, url: string): AsyncGenerator<Uint8Array> {
  if (downloads.pieces) {
    yield* downloads.pieces(url);
  } else {
    yield new Uint8Array(await downloads.bytes(url));
  }
}

/** Pieces that are here already come one after the other, and a page that reads them all in one go stands still
 *  meanwhile */
async function* inShortTurns(body: ReadableStream<Uint8Array> | undefined) {
  const reader = body?.getReader();
  const pause = createTurns();
  for (let step = await reader?.read(); step && !step.done; step = await reader?.read()) {
    for (let from = 0; from < step.value.length; from += PIECE) {
      yield step.value.subarray(from, from + PIECE);
      await pause();
    }
  }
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
