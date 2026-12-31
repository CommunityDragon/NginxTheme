// The questions of this page to the service, and their answers: those of the last ones are kept, so that Back shows
// them at once.
import { smallPicture } from "../../../lib/small-picture";
import { WHOLE } from "./frame";
import type { GivenPicture } from "./given";
import { openPicture } from "./open-picture";
import { FindError, type FoundPicture, find } from "./service";
import { smallFile } from "./shrink";

/** the answers that are kept */
const MOST_KEPT = 30;
/** the small copy that stands in for a picture of an older version */
const COPY_SIDE = 512;

/** a question to the service, and what its answer is kept under */
export interface Asking {
  name: string;
  ask: (stopped: AbortSignal) => Promise<FoundPicture[]>;
}

/** `game` is "" for all */
export const forWords = (words: string, game: string): Asking => ({
  name: `${game}|words|${words}`,
  ask: (stopped) => find({ words }, game, stopped),
});

export const forLike = (like: string, game: string): Asking => ({
  name: `${game}|like|${like}`,
  ask: (stopped) => findLike(like, game, stopped),
});

/** a picture that somebody gave, `id` is its number; undefined while it cannot be asked for */
export function forGiven(id: number, game: string, picture?: GivenPicture): Asking | undefined {
  if (typeof picture?.canvas !== "object") {
    return undefined;
  }
  const { canvas, frame } = picture;
  return {
    name: [game, id, ...Object.values(frame)].join("|"),
    ask: async (stopped) => find({ picture: await smallFile(canvas, frame) }, game, stopped),
  };
}

/** Pictures like one of ours. The service knows the newest versions alone, so it is shown the small copy of an older
 *  one */
async function findLike(like: string, game: string, stopped: AbortSignal) {
  try {
    return await find({ like }, game, stopped);
  } catch (error) {
    if (!(error instanceof FindError && error.trouble === "gone")) {
      throw error;
    }
    const picture = await openPicture(await copyOf(`/${like}`, stopped)).catch(() => undefined);
    if (!picture) {
      throw error;
    }
    return find({ picture: await smallFile(picture, WHOLE) }, game, stopped);
  }
}

/** the small copy of a picture, or the picture itself where nobody makes one */
async function copyOf(url: string, signal: AbortSignal) {
  for (const address of [smallPicture(url, COPY_SIDE), url].filter(Boolean)) {
    const response = await fetch(address, { signal });
    if (response.ok) {
      return response.blob();
    }
  }
  throw new FindError("gone");
}

/** the last answers */
export function createLibrary() {
  const kept = new Map<string, FoundPicture[]>();

  /** asks, and keeps what comes */
  async function ask({ name, ask }: Asking, stopped: AbortSignal) {
    const found = await ask(stopped);
    kept.set(name, found);
    for (const old of [...kept.keys()].slice(0, -MOST_KEPT)) {
      kept.delete(old);
    }
    return found;
  }

  return { ask, get: ({ name }: Asking) => kept.get(name) };
}
