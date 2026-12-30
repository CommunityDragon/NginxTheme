// Has the .glb of a map read by a worker (workers/world), and hands on what comes back.
import {
  type Levels,
  type Pack,
  type Slot,
  type Stack,
  TAKEN,
  type WorldReply,
  type WorldRequest,
} from "../../../../workers/world/protocol.ts";

/** what becomes of the parts of a map, in the order in which they come */
export interface Reading {
  onPack(pack: Pack, stacks: Stack[]): void;
  onPicture(slot: Slot, image: ImageBitmap): void;
  /** the map looks as it should */
  onDressed(): void;
  onFloors(levels: Levels): void;
}

/** settles when all of it was handed on; fails when the file cannot be read */
export function readWorld(
  request: WorldRequest,
  { onPack, onPicture, onDressed, onFloors }: Reading,
  stopped: AbortSignal,
) {
  const worker = new Worker(new URL("../../../../workers/world/worker.ts", import.meta.url), {
    type: "module",
  });
  return new Promise<void>((resolve, reject) => {
    stopped.addEventListener("abort", () => reject(stopped.reason), { once: true });
    worker.addEventListener("error", () => reject(new Error("the worker failed")));
    worker.addEventListener("message", ({ data }: MessageEvent<WorldReply>) => {
      if (data.type === "pack") {
        onPack(data.pack, data.stacks);
      } else if (data.type === "picture") {
        onPicture(data.slot, data.image);
        data.image.close();
        worker.postMessage(TAKEN);
      } else if (data.type === "dressed") {
        onDressed();
      } else if (data.type === "floors") {
        onFloors(data.levels);
        resolve();
      } else {
        reject(new Error("a map that cannot be read"));
      }
    });
    worker.postMessage(request, [request.file]);
  }).finally(() => worker.terminate());
}
