// Compares two versions of a file off the main thread: reads both, and posts back what is different.
import { fetchWatched } from "../../lib/fetch-watched.ts";
import { compareJson } from "./json.ts";
import type { CompareReply, CompareRequest, Comparison, Kind } from "./protocol.ts";
import { compareText } from "./text.ts";

const NOT_FOUND = 404;
const NO_ANSWER = 0;
const UNREADABLE = -1;

/** a request that failed with this status */
class Failure extends Error {
  declare status: number;
  constructor(status: number) {
    super(`compare: ${status}`);
    this.status = status;
  }
}

addEventListener("message", async (e: MessageEvent<CompareRequest>) => {
  const { before, after, kind } = e.data;
  try {
    const [old, now] = await Promise.all([read(before), read(after)]);
    postMessage({ comparison: comparison(old, now, kind) } satisfies CompareReply);
  } catch (error) {
    const errorStatus = error instanceof Failure ? error.status : UNREADABLE;
    postMessage({ errorStatus } satisfies CompareReply);
  }
});

/** a file's bytes, undefined when the patch does not have it */
async function read(url: string) {
  const response = await fetchWatched(url).catch(() => {
    throw new Failure(NO_ANSWER);
  });
  if (response.status === NOT_FOUND) {
    return;
  }
  if (!response.ok) {
    throw new Failure(response.status);
  }
  return new Uint8Array(await response.arrayBuffer());
}

function comparison(before: Uint8Array | undefined, after: Uint8Array | undefined, kind: Kind) {
  const result: Comparison = {
    sizes: { before: before?.length, after: after?.length },
    isSame: before !== undefined && after !== undefined && isEqual(before, after),
    total: 0,
  };
  if (result.isSame || !before || !after || kind === "bytes") {
    return result;
  }
  const [old, now] = [before, after].map((bytes) => new TextDecoder().decode(bytes));
  return kind === "json"
    ? { ...result, ...compareJson(JSON.parse(old), JSON.parse(now)) }
    : { ...result, ...compareText(old, now) };
}

const isEqual = (one: Uint8Array, other: Uint8Array) =>
  one.length === other.length && one.every((byte, index) => byte === other[index]);
