// Has a map fetched and unpacked by a worker (workers/tiles), and hands on what comes back.
import type {
  BlockKind,
  Picture,
  Piece,
  Tail,
  TilesReply,
  TilesRequest,
  Tree,
  Walkable,
} from "../../../../workers/tiles/protocol.ts";

/** what becomes of the parts of a map */
export interface Reading {
  onTree(tree: Tree): void;
  onTails(tails: Tail[]): void;
  onPiece(piece: Piece): void;
  onPicture(picture: Picture): void;
  onWalk(walk: Walkable): void;
  /** how much of what the map needs to stand has arrived, 0 to 1 */
  onProgress(share: number): void;
  /** `isMissing` for a map that has no tiles */
  onFailed(isMissing: boolean): void;
}

export interface Reader {
  /** gives back what a piece or a picture came in, once that is on the card */
  giveBack(buffer: ArrayBuffer): void;
  /** what is missing, the most important first (`readWish`) */
  wish(wishes: Uint32Array): void;
  /** asks for the floors */
  walk(): void;
}

/** `folder` is where the map's files are; stops when `stopped` does */
export function readTiles(
  { folder, blocks, layers }: { folder: string; blocks: BlockKind; layers: number },
  reading: Reading,
  stopped: AbortSignal,
): Reader {
  const worker = new Worker(new URL("../../../../workers/tiles/worker.ts", import.meta.url), {
    type: "module",
  });
  const ask = (request: TilesRequest, transfer: Transferable[] = []) =>
    worker.postMessage(request, transfer);
  let received = 0;
  stopped.addEventListener("abort", () => worker.terminate(), { once: true });
  worker.addEventListener("error", () => reading.onFailed(false));
  worker.addEventListener("message", ({ data }: MessageEvent<TilesReply>) => {
    // what was on its way when the map was left
    if (stopped.aborted) {
      return;
    }
    if (data.type === "piece") {
      received += 1;
      reading.onPiece(data);
    } else if (data.type === "picture") {
      received += 1;
      reading.onPicture(data);
    } else if (data.type === "tree") {
      reading.onTree(data.tree);
    } else if (data.type === "tails") {
      reading.onTails(data.tails);
    } else if (data.type === "walk") {
      reading.onWalk(data.walk);
    } else if (data.type === "progress") {
      reading.onProgress(data.share);
    } else {
      reading.onFailed(data.isMissing);
    }
  });

  ask({ type: "open", folder, blocks, layers });
  return {
    giveBack: (buffer) => ask({ type: "spent", buffer }, [buffer]),
    wish: (wishes) => ask({ type: "wish", wishes, received }),
    walk: () => ask({ type: "walk" }),
  };
}
