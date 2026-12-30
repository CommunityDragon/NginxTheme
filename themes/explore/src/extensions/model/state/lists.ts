// Asks the worker (workers/lists) for shorter lists of a model's triangles. Only a machine without a graphics card wants
// them, and only once the model stands.
import type { ShortList } from "../../../lib/character/shorter.ts";
import type { Mesh, MeshPart } from "../../../lib/character/skn.ts";
import type { ListsReply, ListsRequest } from "../../../workers/lists/protocol.ts";

/** about so many triangles show of each list */
const SHOWN = [12_000, 7500, 4500, 3000];
/** A face falls apart when fewer than so many show, unless the model has few itself: then it may lose about half */
const FINE = 4500;
const HALF = 0.45;
/** a list with a larger share of the one before is not worth its memory */
const WORTH = 0.75;

/** the lists are made once, when they are first asked for, unless `stopped` comes first */
export function createLists(mesh: Mesh, stopped: AbortSignal) {
  let lists: Promise<ShortList[]> | undefined;
  return (shown: MeshPart[]) => {
    lists ??= pictureStands().then(() => makeLists(mesh, shown, stopped));
    return lists;
  };
}

/** the first picture goes before everything else */
const pictureStands = () =>
  new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));

function makeLists(mesh: Mesh, shown: MeshPart[], stopped: AbortSignal) {
  const most = countsFor(mesh, shown);
  if (most.length === 0 || stopped.aborted) {
    return [];
  }
  const worker = new Worker(new URL("../../../workers/lists/worker.ts", import.meta.url), {
    type: "module",
  });
  const answer = new Promise<ShortList[]>((resolve, reject) => {
    worker.addEventListener("message", ({ data }: MessageEvent<ListsReply>) => resolve(data));
    worker.addEventListener("error", ({ message }) => reject(new Error(message)));
    stopped.addEventListener("abort", () => resolve([]), { once: true });
  });
  worker.postMessage({ mesh, most } satisfies ListsRequest);
  // its memory goes with it
  return answer.finally(() => worker.terminate());
}

/** how many triangles the lists get, of which some are in parts that do not show */
export function countsFor({ indices }: Pick<Mesh, "indices">, shown: MeshPart[]) {
  const all = indices.length / 3;
  const whole = shown.reduce((sum, { indexCount }) => sum + indexCount / 3, 0);
  let last = whole;
  return SHOWN.filter((most) => most >= FINE || most >= whole * HALF).flatMap((most) => {
    if (most > last * WORTH) {
      return [];
    }
    last = most;
    return Math.round((most * all) / whole);
  });
}
