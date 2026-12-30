// Fetches the tiles of a map and unpacks them, off the main thread. First comes what the whole map stands with:
// the tree, the small levels of all pictures and the pieces at the top. After that the page says again and
// again what it misses most, and gets that. Lives as long as the map is on the stage.

import {
  plainPicture,
  readWish,
  TAIL_SIDE,
  type TilesReply,
  type TilesRequest,
  type Tree,
} from "../../lib/tiles/protocol.ts";
import { strengthenAlpha } from "./alpha.ts";
import { levelBytes } from "./blocks.ts";
import { createBuffers, release } from "./buffers.ts";
import { inflateInto } from "./inflate.ts";
import { fetchLoad, type Load, LoadError, nextLoad, type Part } from "./loads.ts";
import {
  levelsIn,
  roomForLevels,
  type TailFile,
  tailFileOf,
  tailLevels,
  tailsBytes,
  tailsOf,
  writeLevel,
} from "./pictures.ts";
import { pieceBytes, roomForPieces, unpackPiece } from "./piece.ts";
import { levelsOf, readTree, type TreeFile } from "./tree-file.ts";
import { readWalk } from "./walk-file.ts";

/** requests that are on their way at once */
const AT_ONCE = 4;
/** after a request that failed the next one waits for so many ms, and twice as long each time after that */
const PAUSE = 500;
const MOST_FAILURES = 6;
const NOT_FOUND = 404;

type OpenRequest = Extract<TilesRequest, { type: "open" }>;

/** a map that is open */
interface OpenMap extends OpenRequest, TreeFile {
  /** the room for one piece, as it is packed and as the page gets it */
  pieceRoom: number;
  /** the file with the pictures, and where the levels lie in it */
  pictureFile: string;
  levelTable: Uint32Array;
  tailFile: TailFile;
}

/** what is sent comes back, to be used again */
const buffers = createBuffers();
/** where things are inflated to, when that is not yet what the page gets */
let bench = new Uint8Array(0);

const send = (reply: TilesReply, transfer: Transferable[] = []) => postMessage(reply, { transfer });

let map: OpenMap | undefined;
/** the map is known, and not all of it may be there yet */
let hasTree = false;
/** what the page misses, the most important first */
let waiting: Part[] = [];
/** what is being fetched, and what was sent and may not have arrived */
const loading = new Set<number>();
let sent: number[] = [];
/** how many the page has received of what was sent */
let received = 0;
let requests = 0;
let failures = 0;

addEventListener("message", ({ data }: MessageEvent<TilesRequest>) => {
  if (data.type === "open") {
    openMap(data).catch((error: unknown) => {
      console.error(error);
      const isMissing = error instanceof LoadError && error.status === NOT_FOUND && !hasTree;
      send({ type: "failed", isMissing });
    });
  } else if (data.type === "wish" && map) {
    sent = sent.slice(data.received - received);
    ({ received } = data);
    const { wishes } = data;
    const known = map;
    waiting = Array.from(wishes, (wish) => partFor(known, wish)).filter(
      ({ wish }) => !loading.has(wish) && !sent.includes(wish),
    );
    loadMore();
  } else if (data.type === "spent") {
    buffers.giveBack(data.buffer);
  } else if (data.type === "walk" && map) {
    sendWalk(map).catch(console.error);
  }
});

// ---- the first files ----

async function openMap(request: OpenRequest) {
  const { folder, blocks } = request;
  const url = `${folder}tree.bin`;
  const response = await fetch(url).catch(() => undefined);
  if (!response?.ok) {
    throw new LoadError(url, response?.status ?? 0);
  }

  const file = readTree(await response.arrayBuffer());
  const kind = blocks === "etc" ? "etc" : "bc";
  const pictureFile = file.files[kind] ?? "";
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
  const open = { ...file, ...request, pictureFile, pieceRoom, levelTable: levels[kind] };
  const [tailFile] = await Promise.all([
    sendTails(open, tails[kind] ?? 0, onBytes),
    fetchLoad(folder, firstPieces(file), {
      buffers,
      onPart: (part, bytes) => take(open, part, bytes),
      onBytes,
    }),
  ]);
  map = { ...open, tailFile };
}

type Opening = Omit<OpenMap, "tailFile">;

async function sendTails(open: Opening, size: number, onBytes: (count: number) => void) {
  const { folder, pictureFile: file, tree, blocks, layers } = open;
  const bytes = new Uint8Array(tailsBytes(tree.pictures));
  const parts = [{ wish: 0, file, from: 0, to: size }];
  await fetchLoad(
    folder,
    { file, from: 0, to: size, parts },
    { buffers, onPart: (_, packed) => inflateInto(packed, bytes), onBytes },
  );

  const tailFile = tailFileOf(bytes, tree.pictures);
  tree.pictures.sides.forEach((_, picture) => {
    if (isFaint(tree, picture)) {
      // the smallest ones have no solid spot any more, so they do as those before them
      tailLevels(tailFile, picture, true).reduce(
        (most, level) => strengthenAlpha(level, blocks, most),
        Number.POSITIVE_INFINITY,
      );
    }
  });
  const tails = tailsOf(tailFile, tree.pictures, { blocks, most: layers });
  send(
    { type: "tails", tails },
    tails.map(({ levels }) => levels[0].buffer),
  );
  return tailFile;
}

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

function partFor(open: OpenMap, wish: number): Part {
  const { piece, picture = 0, level = 0 } = readWish(wish);
  if (piece !== undefined) {
    return piecePart(open, piece);
  }
  const levels = levelsOf(open.levelTable, picture, level);
  return { wish, file: open.pictureFile, from: levels[0], to: levels[level + 1] };
}

function loadMore() {
  while (map && requests < AT_ONCE) {
    const load = nextLoad(waiting);
    if (!load) {
      return;
    }
    waiting = waiting.filter((part) => !load.parts.includes(part));
    requests += 1;
    request(map, load);
  }
}

async function request(open: OpenMap, load: Load) {
  for (const { wish } of load.parts) {
    loading.add(wish);
  }
  try {
    await fetchLoad(open.folder, load, {
      buffers,
      onPart: (part, bytes) => take(open, part, bytes),
    });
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

/** unpacks what somebody waited for, and sends it */
function take(open: Opening | OpenMap, { wish }: Part, bytes: Uint8Array) {
  const { piece, picture = 0, level = 0 } = readWish(wish);
  if (piece !== undefined) {
    sendPiece(open, piece, bytes);
  } else if ("tailFile" in open) {
    sendPicture(open, { picture, level }, bytes);
  }
  loading.delete(wish);
  sent.push(wish);
}

/** a place for so many bytes, which are good until it is used again */
function benchFor(size: number) {
  bench = bench.length < size ? new Uint8Array(size) : bench;
  return bench.subarray(0, size);
}

function sendPiece({ tree, pieces, pieceRoom }: Opening, piece: number, packed: Uint8Array) {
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
}

function sendPicture(
  { tree, levelTable, tailFile, blocks }: OpenMap,
  { picture, level }: { picture: number; level: number },
  packed: Uint8Array,
) {
  const hasAlpha = tree.pictures.hasAlpha[picture] === 1;
  const side = (TAIL_SIDE * 2) << level;
  const room = buffers.take(roomForLevels(blocks, { side, hasAlpha }));
  const levels = levelsIn(room, blocks, { side, hasAlpha });
  const offsets = levelsOf(levelTable, picture, level);
  const tail = tailLevels(tailFile, picture, hasAlpha);

  // the smallest level lies first in the file, and the largest first on the card
  levels.forEach((out, i) => {
    const own = level - i;
    const shape = { side: side >> i, hasAlpha };
    if (own < 0) {
      writeLevel(blocks, tail[-own - 1], shape, out);
      return;
    }
    const part = packed.subarray(offsets[own] - offsets[0], offsets[own + 1] - offsets[0]);
    const inflated = benchFor(levelBytes(shape.side, hasAlpha));
    inflateInto(part, inflated);
    if (isFaint(tree, picture)) {
      strengthenAlpha(inflated, blocks);
    }
    writeLevel(blocks, inflated, shape, out);
  });
  send({ type: "picture", picture, side, levels }, [room]);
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
  const response = await fetch(url);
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
