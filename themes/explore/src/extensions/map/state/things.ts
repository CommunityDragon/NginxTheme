// Asks the worker (workers/things) for what is on a map. It runs only while somebody waits for something: after that
// it goes, and its memory with it.
import type { Mesh } from "../../../lib/character/skn.ts";
import type {
  Still,
  StillRequest,
  ThingsReply,
  ThingsRequest,
} from "../../../workers/things/protocol.ts";

/** the worker goes after so many ms without a question */
const PATIENCE = 1000;

/** a question that has no answer yet */
interface Asked {
  onReply(reply: ThingsReply): void;
  onError(error: Error): void;
}

export type Finder = ReturnType<typeof createFinder>;

/** stops when `stopped` does: then no question gets an answer any more */
export function createFinder(stopped: AbortSignal) {
  let worker: Worker | undefined;
  let last = 0;
  let timer = 0;
  const asked = new Map<number, Asked>();
  stopped.addEventListener("abort", end, { once: true });

  function end() {
    clearTimeout(timer);
    worker?.terminate();
    worker = undefined;
    asked.clear();
  }

  function start() {
    const started = new Worker(new URL("../../../workers/things/worker.ts", import.meta.url), {
      type: "module",
    });
    started.addEventListener("message", ({ data }: MessageEvent<ThingsReply & { id: number }>) => {
      const question = asked.get(data.id);
      // the other parts of a list follow
      if (data.type !== "objects") {
        asked.delete(data.id);
        rest();
      }
      if (data.type === "failed") {
        question?.onError(new Error(data.message));
      } else {
        question?.onReply(data);
      }
    });
    started.addEventListener("error", ({ message }) => {
      const waiting = [...asked.values()];
      end();
      for (const { onError } of waiting) {
        onError(new Error(message));
      }
    });
    return started;
  }

  function rest() {
    clearTimeout(timer);
    if (asked.size === 0) {
      timer = window.setTimeout(end, PATIENCE);
    }
  }

  /** `take` gets every answer, and says what the question was about once it has that */
  function ask<Answer>(
    request: ThingsRequest,
    take: (reply: ThingsReply) => { answer: Answer } | undefined,
  ) {
    return new Promise<Answer>((resolve, reject) => {
      if (stopped.aborted) {
        reject(stopped.reason);
        return;
      }
      clearTimeout(timer);
      last += 1;
      asked.set(last, {
        onReply(reply) {
          const taken = take(reply);
          if (taken) {
            resolve(taken.answer);
          }
        },
        onError: reject,
      });
      worker ??= start();
      worker.postMessage({ ...request, id: last });
    });
  }

  return {
    /** the list of what is on a map (.materials.bin.json), without what the map's own meshes wear */
    list(url: string, hasEffects: boolean) {
      const objects: Record<string, unknown> = {};
      return ask({ type: "list", url, hasEffects }, (reply) => {
        if (reply.type === "objects") {
          Object.assign(objects, reply.objects);
        }
        return reply.type === "listed" ? { answer: objects } : undefined;
      });
    },
    still: (request: StillRequest) =>
      ask<Still | undefined>({ type: "still", ...request }, (reply) =>
        reply.type === "still" ? { answer: reply.still } : undefined,
      ),
    /** the mesh with at most so many triangles */
    shorten: (mesh: Mesh, triangles: number) =>
      ask<Mesh>({ type: "shorten", mesh, triangles }, (reply) =>
        reply.type === "shortened" ? { answer: reply.mesh } : undefined,
      ),
  };
}
