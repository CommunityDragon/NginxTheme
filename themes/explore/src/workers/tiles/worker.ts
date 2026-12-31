// Fetches the tiles of a map and unpacks them, off the main thread. First comes what the whole map stands with:
// the tree, the small levels of all pictures and the pieces at the top. After that the page says again and
// again what it misses most, and gets that. Lives as long as the map is on the stage.

import { fetchWatched } from "../../lib/fetch-watched.ts";
import {
  plainPicture,
  readWish,
  type TilesReply,
  type TilesRequest,
  type Tree,
} from "../../lib/tiles/protocol.ts";
import { createBuffers, release } from "./buffers.ts";
import { inflateInto } from "./inflate.ts";
import { fetchLoad, type Load, LoadError, type Part } from "./loads.ts";
import {
  benchFor,
  type OpenPictures,
  openPictures,
  picturePart,
  unpackPicture,
} from "./picture-file.ts";
import { pieceBytes, roomForPieces, unpackPiece } from "./piece.ts";
import { createQueue, type Queue } from "./queue.ts";
import { readTree, type TreeFile } from "./tree-file.ts";
import { readWalk } from "./walk-file.ts";

const NOT_FOUND = 404;

type OpenRequest = Extract<TilesRequest, { type: "open" }>;

/** a map that is open */
interface OpenMap extends OpenRequest, TreeFile {
  /** the room for one piece, as it is packed and as the page gets it */
  pieceRoom: number;
  queue: Queue;
  pictures: OpenPictures;
}

/** what is sent comes back, to be used again */
const buffers = createBuffers();

const send = (reply: TilesReply, transfer: Transferable[] = []) => postMessage(reply, { transfer });

let map: OpenMap | undefined;
/** the map is known, and not all of it may be there yet */
let hasTree = false;

addEventListener("message", ({ data }: MessageEvent<TilesRequest>) => {
  if (data.type === "open") {
    openMap(data).catch((error: unknown) => {
      console.error(error);
      const isMissing = error instanceof LoadError && error.status === NOT_FOUND && !hasTree;
      send({ type: "failed", isMissing });
    });
  } else if (data.type === "wish" && map) {
    const known = map;
    const parts = Array.from(data.wishes, (wish) => partFor(known, wish));
    known.queue.wish(parts, data.received);
  } else if (data.type === "spent") {
    buffers.giveBack(data.buffer);
  } else if (data.type === "walk" && map) {
    sendWalk(map).catch(console.error);
  }
});

// ---- the first files ----

async function openMap(request: OpenRequest) {
  const { folder, blocks, layers } = request;
  const url = `${folder}tree.bin`;
  const response = await fetchWatched(url).catch(() => undefined);
  if (!response?.ok) {
    throw new LoadError(url, response?.status ?? 0);
  }

  const file = readTree(await response.arrayBuffer());
  const kind = blocks === "etc" ? "etc" : "bc";
  const { tree, first, tails, levels } = file;
  send({ type: "tree", tree });
  hasTree = true;

  let loaded = 0;
  const total = first + (tails[kind] ?? 0);
  const onBytes = (count: number) => {
    loaded += count;
    send({ type: "progress", share: loaded / total });
  };

  const pieceRoom = roomForPieces(tree);
  const queue = createQueue({
    folder,
    buffers,
    onPart: (part, bytes) => map && take(map, part, bytes),
  });
  const open = { ...file, ...request, pieceRoom, queue };
  const pictureFile = {
    file: file.files[kind] ?? "",
    tails: tails[kind] ?? 0,
    table: tree.pictures,
    levels: levels[kind],
    blocks,
    isFaint: (picture: number) => isFaint(tree, picture),
  };
  const [{ pictures }] = await Promise.all([
    openPictures(pictureFile, layers, { folder, buffers, onBytes }).then((opened) => {
      const buffersOfTails = opened.tails.map((tail) => tail.levels[0].buffer);
      send({ type: "tails", tails: opened.tails }, buffersOfTails);
      return opened;
    }),
    fetchLoad(folder, firstPieces(file), {
      buffers,
      onPart: (part, bytes) => sendPiece(open, part.wish, bytes),
      onBytes,
    }),
  ]);
  map = { ...open, pictures };
}

type Opening = Omit<OpenMap, "pictures">;

/** whether a picture is blended and has smaller levels that are fainter than they should be (alpha.ts) */
const isFaint = ({ painted, pictures }: Tree, picture: number) =>
  painted !== undefined && pictures.hasAlpha[picture] === 1 && pictures.cuts[picture] > 0;

function firstPieces(file: TreeFile): Load {
  const parts = Array.from({ length: file.tree.first }, (_, piece) => piecePart(file, piece));
  return { file: file.files.pieces, from: 0, to: file.first, parts };
}

// ---- what is wished for ----

function piecePart({ files, pieces }: TreeFile, piece: number): Part {
  const from = pieces.offsets[piece];
  return { wish: piece, file: files.pieces, from, to: from + pieces.sizes[piece] };
}

const partFor = (open: OpenMap, wish: number): Part =>
  readWish(wish).piece === undefined ? picturePart(open.pictures, wish) : piecePart(open, wish);

/** unpacks what somebody waited for, and sends it */
function take(open: OpenMap, { wish }: Part, packed: Uint8Array) {
  if (readWish(wish).piece === undefined) {
    const { room, ...picture } = unpackPicture(open.pictures, { wish, packed }, buffers);
    send({ type: "picture", ...picture }, [room]);
    open.queue.sent(wish);
  } else {
    sendPiece(open, wish, packed);
  }
}

function sendPiece({ tree, pieces, pieceRoom, queue }: Opening, piece: number, packed: Uint8Array) {
  const shape = {
    vertexCount: tree.vertices[piece],
    looks: pieces.looks.subarray(piece * 3, piece * 3 + 3),
    step: pieces.steps[piece],
    uvLow: pieces.uvs.subarray(piece * 3, piece * 3 + 2),
    uvSize: pieces.uvs[piece * 3 + 2],
    plain: plainPicture(tree.pictures),
    painted: tree.painted && {
      vertexBytes: tree.painted.vertexBytes,
      isLit: pieces.areLit?.[piece] === 1,
    },
  };
  const bytes = benchFor(pieceBytes(shape));
  inflateInto(packed, bytes);
  const room = buffers.take(pieceRoom);
  send({ type: "piece", piece, ...unpackPiece(bytes, shape, room) }, [room]);
  queue.sent(piece);
}

// ---- walking ----

/** it is asked for once */
let hasWalk = false;

async function sendWalk({ folder, files, tree }: OpenMap) {
  if (!files.walk || hasWalk) {
    return;
  }
  hasWalk = true;

  const url = folder + files.walk;
  const response = await fetchWatched(url);
  if (!response.ok) {
    throw new LoadError(url, response.status);
  }
  const packed = await response.arrayBuffer();
  const walk = readWalk(new Uint8Array(packed), tree.groups.length);
  release(packed);
  const lists = [walk.levels.starts, walk.levels.heights, walk.levels.filled, walk.views.cells];
  send(
    { type: "walk", walk },
    [...lists, walk.views.sets].map((list) => list.buffer),
  );
}
