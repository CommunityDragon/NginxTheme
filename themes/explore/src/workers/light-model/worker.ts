// Fetches a model in its light form and unpacks it, off the main thread. First comes what it stands with: the table
// with its shortest list of triangles, the small levels of its pictures and one animation. After that the page asks
// for longer lists and larger pictures. Lives as long as the model is on the stage.

import {
  LARGEST,
  type LightReply,
  type LightRequest,
  type OpenLightModel,
} from "../../lib/light-model/protocol.ts";
import { readWish, TAIL_SIDE } from "../../lib/tiles/protocol.ts";
import { createBuffers } from "../tiles/buffers.ts";
import { fetchLoad, LoadError, type Part } from "../tiles/loads.ts";
import {
  type OpenPictures,
  openPictures,
  type PictureFile,
  picturePart,
  unpackPicture,
} from "../tiles/picture-file.ts";
import { createQueue, type Queue } from "../tiles/queue.ts";
import { type ModelFile, readModel, unpackClip, unpackShape } from "./model-file.ts";

const NOT_FOUND = 404;
/** how a picture of the .glb is opened: with its numbers as they are in the file */
const AS_STORED = { premultiplyAlpha: "none", colorSpaceConversion: "none" } as const;

type Ask<Type> = Extract<LightRequest, { type: Type }>;

interface OpenFile extends ModelFile, Ask<"open"> {}

/** its pictures, once their small levels are there */
interface Wardrobe {
  pictures: OpenPictures;
  queue: Queue;
}

/** what is sent comes back, to be used again */
const buffers = createBuffers();

const send = (reply: LightReply, transfer: Transferable[] = []) => postMessage(reply, { transfer });

let opening: Promise<OpenFile> | undefined;
let wardrobe: Wardrobe | undefined;
/** the lists are sent one after the other */
let shapes: Promise<void> = Promise.resolve();
/** how many of them were asked for */
let listCount = 1;

addEventListener("message", ({ data }: MessageEvent<LightRequest>) => {
  if (data.type === "open") {
    wardrobe = undefined;
    listCount = 1;
    loaded = 0;
    opening = openModel(data);
    opening.then((file) => sendClip(file, startOf(file))).catch(fail);
  } else if (data.type === "tails") {
    opening?.then((file) => sendTails(file, data)).catch(fail);
  } else if (data.type === "shape") {
    opening?.then((file) => askShapes(file, data.list));
  } else if (data.type === "clip") {
    opening?.then((file) => sendClip(file, data.clip));
  } else if (data.type === "wish") {
    askPictures(data);
  } else {
    buffers.giveBack(data.buffer);
  }
});

/** nothing of the model can be shown */
function fail(error: unknown) {
  const isMissing = error instanceof LoadError && error.status === NOT_FOUND;
  if (!isMissing) {
    console.error(error);
  }
  send({ type: "failed", isMissing });
}

// ---- what it stands with ----

let loaded = 0;
let total = 0;

function onBytes(count: number) {
  loaded += count;
  send({ type: "progress", share: Math.min(1, loaded / total) });
}

async function openModel(request: Ask<"open">): Promise<OpenFile> {
  const url = `${request.folder}model.bin`;
  const response = await fetch(url).catch(() => undefined);
  if (!response?.ok) {
    throw new LoadError(url, response?.status ?? 0);
  }
  const bytes = await response.arrayBuffer();
  const file = readModel(bytes);
  const { model, first } = file;
  const { tails } = model.pictures;
  // what is still to come is about as much for either kind of card
  total = bytes.byteLength + tails.etc;
  onBytes(bytes.byteLength);

  const shape = unpackShape(model, 0, first);
  send({ type: "model", model });
  send({ type: "shape", ...shape }, [shape.vertices.buffer, shape.indices.buffer]);
  return { ...request, ...file };
}

async function sendTails({ folder, saved, model }: OpenFile, { blocks, layers }: Ask<"tails">) {
  const kind = blocks === "etc" ? "etc" : "bc";
  const { tails, levels } = model.pictures;
  const file: PictureFile = {
    file: model.files[kind],
    tails: tails[kind],
    table: model.table,
    levels: Uint32Array.from(levels[kind]),
    blocks,
  };
  const opened = await openPictures(file, layers, { folder, buffers, onBytes });
  const queue = createQueue({ folder, buffers, onPart: takePicture });
  wardrobe = { pictures: opened.pictures, queue };

  // the places of its pictures were counted in a .glb of this size
  const isSame = saved?.size === model.glbSize;
  finestFile = saved && isSame ? { path: saved.path, model, above: LARGEST[kind] } : undefined;
  const largest = finestFile ? Math.max(...model.table.sides) : LARGEST[kind];
  send(
    { type: "tails", tails: opened.tails, largest },
    opened.tails.map((tail) => tail.levels[0].buffer),
  );
}

// ---- pictures ----

/** where the levels are that the files for the card do not have */
let finestFile: { path: string; model: OpenLightModel; above: number } | undefined;

const sideOf = (wish: number) => (TAIL_SIDE * 2) << (readWish(wish).level ?? 0);

function askPictures({ wishes, received }: Ask<"wish">) {
  const { pictures, queue } = wardrobe ?? {};
  if (pictures && queue) {
    queue.wish(
      Array.from(wishes, (wish) => finestPart(wish) ?? picturePart(pictures, wish)),
      received,
    );
  }
}

/** undefined for a level that the file for the card has */
function finestPart(wish: number): Part | undefined {
  if (!finestFile || sideOf(wish) <= finestFile.above) {
    return undefined;
  }
  const { path, model } = finestFile;
  const { picture: wanted } = readWish(wish);
  const own = model.pictures.finest.find(({ picture }) => picture === wanted);
  return own && { wish, file: path, from: own.from, to: own.to };
}

function takePicture({ wish, file }: Part, packed: Uint8Array) {
  if (!wardrobe) {
    return undefined;
  }
  if (file === finestFile?.path) {
    // the bytes are copied here, and it goes on when somebody has opened them
    return openFinest(wish, new Blob([packed as Uint8Array<ArrayBuffer>]), wardrobe.queue);
  }
  const { room, ...picture } = unpackPicture(wardrobe.pictures, { wish, packed }, buffers);
  send({ type: "picture", ...picture }, [room]);
  wardrobe.queue.sent(wish);
  return undefined;
}

async function openFinest(wish: number, file: Blob, queue: Queue) {
  const { picture = 0 } = readWish(wish);
  const side = sideOf(wish);
  const size = { resizeWidth: side, resizeHeight: side, resizeQuality: "medium" } as const;
  const image = await createImageBitmap(file, { ...AS_STORED, ...size }).catch(() => undefined);
  send({ type: "image", picture, side, image }, image ? [image] : []);
  queue.sent(wish);
}

// ---- triangles and animations ----

/** the lists up to this one that were not asked for yet */
function askShapes({ folder, model }: OpenFile, last: number) {
  for (let list = listCount; list <= last; list += 1) {
    const { from, to } = model.lists[list];
    const part = { wish: list, file: model.files.shape, from, to };
    shapes = shapes
      .then(() =>
        fetchLoad(
          folder,
          { ...part, parts: [part] },
          {
            buffers,
            onPart(_, packed) {
              const shape = unpackShape(model, list, packed);
              send({ type: "shape", ...shape }, [shape.vertices.buffer, shape.indices.buffer]);
            },
          },
        ),
      )
      .catch((error: unknown) => {
        // without it the model stays as coarse as it is
        console.warn(error);
      });
  }
  listCount = Math.max(listCount, last + 1);
}

/** the animation that it begins with */
const startOf = ({ model, clip }: OpenFile) => model.clips.findIndex(({ name }) => name === clip);

async function sendClip({ folder, model }: OpenFile, clip: number) {
  const { clips } = model.files;
  const wanted = model.clips[clip];
  if (!clips || !wanted) {
    return;
  }
  const { from, to } = wanted;
  const part = { wish: clip, file: clips, from, to };
  let tracks: ReturnType<typeof unpackClip> | undefined;
  const onPart = (_: Part, packed: Uint8Array) => {
    tracks = unpackClip(model, wanted, packed);
  };
  await fetchLoad(folder, { ...part, parts: [part] }, { buffers, onPart }).catch(console.warn);
  const lists = tracks?.flatMap((track) => (track ? Object.values(track) : [])) ?? [];
  send(
    { type: "clip", clip, tracks },
    lists.map((list: Float32Array<ArrayBuffer>) => list.buffer),
  );
}
