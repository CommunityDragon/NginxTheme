// Fetches the tiles of a map and unpacks them, off the main thread. First comes what the whole map stands with:
// the tree, the small levels of all pictures and the pieces at the top. After that the page says again and
// again what it misses most, and gets that. Lives as long as the map is on the stage.
import { levelBytes } from "./blocks.ts";
import { fetchLoad, type Load, LoadError, nextLoad, type Part } from "./loads.ts";
import {
  levelFor,
  sidesFrom,
  type TailFile,
  tailFileOf,
  tailLevels,
  tailsBytes,
  tailsOf,
} from "./pictures.ts";
import { pieceBytes, unpackPiece } from "./piece.ts";
import {
  plainPicture,
  readWish,
  TAIL_SIDE,
  type TilesReply,
  type TilesRequest,
} from "./protocol.ts";
import { levelsOf, readTree, type TreeFile } from "./tree-file.ts";
import { inflate, inflateAll, release } from "./unpack.ts";
import { readWalk } from "./walk-file.ts";

/** requests that are on their way at once */
const AT_ONCE = 3;
/** after a request that failed the next one waits for so many ms, and twice as long each time after that */
const PAUSE = 500;
const MOST_FAILURES = 6;
const NOT_FOUND = 404;

type OpenRequest = Extract<TilesRequest, { type: "open" }>;

/** a map that is open */
interface OpenMap extends OpenRequest, TreeFile {
  /** the file with the pictures, and where the levels lie in it */
  pictureFile: string;
  levelTable: Uint32Array;
  tailFile: TailFile;
}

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

  const open = { ...file, ...request, pictureFile, levelTable: levels[kind] };
  const [tailFile] = await Promise.all([
    sendTails(open, tails[kind] ?? 0, onBytes),
    fetchLoad(folder, firstPieces(file), {
      onPart: (part, bytes) => take(open, part, bytes),
      onBytes,
    }),
  ]);
  map = { ...open, tailFile };
}

type Opening = Omit<OpenMap, "tailFile">;

async function sendTails(open: Opening, size: number, onBytes: (count: number) => void) {
  const { folder, pictureFile: file, tree, blocks, layers } = open;
  let bytes = new Uint8Array(0);
  const parts = [{ wish: 0, file, from: 0, to: size }];
  await fetchLoad(
    folder,
    { file, from: 0, to: size, parts },
    {
      async onPart(_, packed) {
        bytes = await inflate(packed, tailsBytes(tree.pictures));
      },
      onBytes,
    },
  );

  const tailFile = tailFileOf(bytes, tree.pictures);
  const tails = tailsOf(tailFile, tree.pictures, { blocks, most: layers });
  send(
    { type: "tails", tails },
    tails.flatMap(({ levels }) => levels.map(({ buffer }) => buffer)),
  );
  return tailFile;
}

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
    const { buffer } = await fetchLoad(open.folder, load, {
      onPart: (part, bytes) => take(open, part, bytes),
    });
    release(buffer);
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
async function take(open: Opening | OpenMap, { wish }: Part, bytes: Uint8Array<ArrayBuffer>) {
  const { piece, picture = 0, level = 0 } = readWish(wish);
  if (piece !== undefined) {
    await sendPiece(open, piece, bytes);
  } else if ("tailFile" in open) {
    await sendPicture(open, { picture, level }, bytes);
  }
  loading.delete(wish);
  sent.push(wish);
}

async function sendPiece(
  { tree, pieces }: Opening,
  piece: number,
  packed: Uint8Array<ArrayBuffer>,
) {
  const shape = {
    vertexCount: tree.vertices[piece],
    looks: pieces.looks.subarray(piece * 3, piece * 3 + 3),
    step: pieces.steps[piece],
    uvLow: pieces.uvs.subarray(piece * 3, piece * 3 + 2),
    uvSize: pieces.uvs[piece * 3 + 2],
    plain: plainPicture(tree.pictures),
  };
  const bytes = await inflate(packed, pieceBytes(shape));
  const unpacked = unpackPiece(bytes, shape);
  release(bytes.buffer);
  const { vertices, indices } = unpacked;
  send({ type: "piece", piece, ...unpacked }, [vertices.buffer, indices.buffer]);
}

async function sendPicture(
  { tree, levelTable, tailFile, blocks }: OpenMap,
  { picture, level }: { picture: number; level: number },
  packed: Uint8Array<ArrayBuffer>,
) {
  const hasAlpha = tree.pictures.hasAlpha[picture] === 1;
  const offsets = levelsOf(levelTable, picture, level);
  const side = (TAIL_SIDE * 2) << level;

  const large = await Promise.all(
    sidesFrom(side)
      .slice(0, level + 1)
      .map((smaller, i) => {
        const [from, to] = [offsets[level - i] - offsets[0], offsets[level - i + 1] - offsets[0]];
        return inflate(packed.subarray(from, to), levelBytes(smaller, hasAlpha));
      }),
  );
  const all = [...large, ...tailLevels(tailFile, picture, hasAlpha)];
  const levels = sidesFrom(side).map((smaller, i) => levelFor(blocks, all[i], smaller, hasAlpha));
  for (const { buffer } of large) {
    release(buffer);
  }

  send(
    { type: "picture", picture, side, levels },
    levels.map(({ buffer }) => buffer),
  );
}

// ---- walking ----

async function sendWalk({ folder, files, tree }: OpenMap) {
  if (!files.walk) {
    return;
  }
  const url = folder + files.walk;
  const response = await fetch(url);
  if (!response.ok || !response.body) {
    throw new LoadError(url, response.status);
  }
  const buffer = await inflateAll(response.body as ReadableStream<Uint8Array<ArrayBuffer>>);
  send({ type: "walk", walk: readWalk(buffer, tree.groups.length) }, [buffer]);
}
