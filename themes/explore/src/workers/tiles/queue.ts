// What the page misses, and how it gets that: the most important first, a few requests at a time, and again after
// one that failed. The page says again and again what it wishes for; what is on its way is not fetched twice.
import type { Buffers } from "./buffers.ts";
import { fetchLoad, type Load, nextLoad, type Part } from "./loads.ts";

/** requests that are on their way at once */
const AT_ONCE = 4;
/** after a request that failed the next one waits for so many ms, and twice as long each time after that */
const PAUSE = 500;
const MOST_FAILURES = 6;

interface Shop {
  folder: string;
  buffers: Buffers;
  /** Gets each part as soon as it is there: the bytes are only good until it returns, but it may go on after that.
   *  It says `queue.sent` when the page was sent what is in them */
  onPart(part: Part, bytes: Uint8Array): void | Promise<void>;
}

export type Queue = ReturnType<typeof createQueue>;

export function createQueue({ folder, buffers, onPart }: Shop) {
  /** what the page misses, the most important first */
  let waiting: Part[] = [];
  /** what is being fetched, and what was sent and may not have arrived */
  const loading = new Set<number>();
  let onItsWay: number[] = [];
  /** how many the page has received of what was sent */
  let arrived = 0;
  let requests = 0;
  let failures = 0;

  function loadMore() {
    while (requests < AT_ONCE) {
      const load = nextLoad(waiting);
      if (!load) {
        return;
      }
      waiting = waiting.filter((part) => !load.parts.includes(part));
      requests += 1;
      request(load);
    }
  }

  async function request(load: Load) {
    for (const { wish } of load.parts) {
      loading.add(wish);
    }
    const taken: (void | Promise<void>)[] = [];
    try {
      await fetchLoad(folder, load, {
        buffers,
        onPart(part, bytes) {
          taken.push(onPart(part, bytes));
        },
      });
      await Promise.all(taken);
      failures = 0;
    } catch (error) {
      console.warn(error);
      failures += 1;
      if (failures < MOST_FAILURES) {
        await new Promise((resolve) => setTimeout(resolve, PAUSE * 2 ** failures));
        waiting.push(...load.parts.filter(({ wish }) => loading.has(wish)));
      }
    }

    for (const { wish } of load.parts) {
      loading.delete(wish);
    }
    requests -= 1;
    loadMore();
  }

  return {
    /** what is missing now; it takes the place of the last list. `received` is how many things the page has got */
    wish(parts: Part[], received: number) {
      onItsWay = onItsWay.slice(received - arrived);
      arrived = received;
      waiting = parts.filter(({ wish }) => !loading.has(wish) && !onItsWay.includes(wish));
      loadMore();
    },
    /** what was wished for is on its way to the page */
    sent(wish: number) {
      loading.delete(wish);
      onItsWay.push(wish);
    },
  };
}
