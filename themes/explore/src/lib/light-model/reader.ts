// Has a light model fetched and unpacked by a worker (workers/light-model), and hands on what comes back.
import { type Later, later } from "../later.ts";
import type { BlockKind, Picture } from "../tiles/protocol.ts";
import type {
  LightReply,
  LightRequest,
  LightShape,
  LightTails,
  LightTracks,
  OpenedImage,
  OpenLightModel,
  SavedFile,
} from "./protocol.ts";

/** what the graphics card takes */
export interface LightCard {
  blocks: BlockKind;
  /** the most pictures of one size that lie together */
  layers: number;
}

/** what becomes of what is drawn */
export interface LightReading {
  onShape(shape: LightShape): void;
  onTails(tails: LightTails): void;
  onPicture(picture: Picture): void;
  onImage(image: OpenedImage): void;
}

export interface LightReader {
  model: OpenLightModel;
  /** Hands on all that is drawn, what has come already first. A card that has lost everything reads once more, and
   *  then it is fetched again */
  read(card: LightCard, reading: LightReading): void;
  /** gives back what a picture came in, once that is on the card */
  giveBack(buffer: ArrayBuffer): void;
  /** the pictures that are missing, the most important first (`pictureWish`) */
  wish(wishes: Uint32Array): void;
  /** asks for a longer list, and for all before it */
  askShape(list: number): void;
  /** undefined for a motion that could not be loaded */
  tracksOf(clip: number): Promise<LightTracks | undefined>;
}

export interface LightSource {
  /** a new workers/light-model/worker.ts: only an extension may start one */
  worker: Worker;
  /** where the light files of the model are */
  folder: string;
  saved: SavedFile | undefined;
  /** the name of the animation it begins with */
  clip: string | undefined;
  /** undefined for a page that cannot draw */
  card: Promise<LightCard | undefined>;
  /** how much of what the model needs to stand has arrived, 0 to 1 */
  onProgress(share: number): void;
}

/** Gives the model once it can stand: with its shortest list, the small levels of its pictures and its first motion.
 *  Undefined when it has no light files, or none that this page can read. Stops when `stopped` does */
export function readLight(
  { worker, card, onProgress, ...first }: LightSource,
  stopped: AbortSignal,
): Promise<LightReader | undefined> {
  const { promise, resolve } = later<LightReader | undefined>();
  const ask = (request: LightRequest, transfer: Transferable[] = []) =>
    worker.postMessage(request, transfer);
  const tracks = new Map<number, Later<LightTracks | undefined>>();
  /** what came before anybody could draw it */
  let held: { shape?: LightShape; tails?: LightTails } = {};
  let reading: LightReading | undefined;
  let received = 0;

  /** the first small levels, which the model does not stand without */
  const tails = later<void>();

  async function open(model: OpenLightModel) {
    const start = model.clips.findIndex(({ name }) => name === first.clip);
    const motion = start < 0 ? undefined : waitFor(start);
    const own = await card;
    if (own) {
      ask({ type: "tails", ...own });
      await tails.promise;
    }
    await motion;
    resolve(readerOf(model));
  }

  function waitFor(clip: number) {
    const waiting = later<LightTracks | undefined>();
    tracks.set(clip, waiting);
    return waiting.promise;
  }

  function readerOf(model: OpenLightModel): LightReader {
    return {
      model,
      read(own, next) {
        reading = next;
        const { shape, tails: small } = held;
        held = {};
        if (shape && small) {
          next.onShape(shape);
          next.onTails(small);
        } else {
          received = 0;
          ask({ type: "open", ...first, clip: undefined });
          ask({ type: "tails", ...own });
        }
      },
      giveBack: (buffer) => ask({ type: "spent", buffer }, [buffer]),
      wish: (wishes) => ask({ type: "wish", wishes, received }),
      askShape: (list) => ask({ type: "shape", list }),
      async tracksOf(clip) {
        let waiting = tracks.get(clip)?.promise;
        if (!waiting) {
          ask({ type: "clip", clip });
          waiting = waitFor(clip);
        }
        const found = await waiting;
        // whoever asked keeps it, and one that failed may be asked for again
        tracks.delete(clip);
        return found;
      },
    };
  }

  stopped.addEventListener(
    "abort",
    () => {
      worker.terminate();
      resolve(undefined);
    },
    { once: true },
  );
  worker.addEventListener("error", () => resolve(undefined));
  worker.addEventListener("message", ({ data }: MessageEvent<LightReply>) => {
    // what was on its way when the model was left
    if (stopped.aborted) {
      return;
    }
    if (data.type === "model") {
      // once more for a card that has lost everything: that one is known
      if (!reading) {
        open(data.model);
      }
    } else if (data.type === "shape") {
      if (reading) {
        reading.onShape(data);
      } else {
        held.shape = data;
      }
    } else if (data.type === "tails") {
      if (reading) {
        reading.onTails(data);
      } else {
        held.tails = data;
        tails.resolve();
      }
    } else if (data.type === "picture") {
      received += 1;
      reading?.onPicture(data);
    } else if (data.type === "image") {
      received += 1;
      reading?.onImage(data);
    } else if (data.type === "clip") {
      tracks.get(data.clip)?.resolve(data.tracks);
    } else if (data.type === "progress") {
      onProgress(data.share);
    } else {
      resolve(undefined);
    }
  });

  ask({ type: "open", ...first });
  return promise;
}
