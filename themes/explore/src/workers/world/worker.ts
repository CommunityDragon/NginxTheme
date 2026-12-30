// Reads the .glb of a map off the main thread: there are up to 54 MB of it, and up to ten thousand things to
// put together. Lives as long as the map is on the stage, and stops with it.
import { inTurns } from "../../lib/in-turns.ts";
import { type GlbFile, readGlb } from "../../lib/scene/glb-reader.ts";
import { measureFloors } from "./floors.ts";
import { NO_PICTURE, packScene } from "./pack.ts";
import { pictureSize } from "./picture-size.ts";
import type { WorldReply, WorldRequest } from "./protocol.ts";
import { TAKEN } from "./protocol.ts";
import { readScene } from "./scene.ts";
import { type Stacks, stacksOf } from "./stacks.ts";

/** so many pictures are unpacked at once: each takes its full size until the page has it */
const PICTURES_AT_ONCE = 4;

const send = (reply: WorldReply, transfer: Transferable[] = []) => postMessage(reply, { transfer });

/** pictures that the page has not taken yet */
const untaken: (() => void)[] = [];

addEventListener("message", async ({ data }: MessageEvent<WorldRequest | typeof TAKEN>) => {
  if (data === TAKEN) {
    untaken.shift()?.();
    return;
  }
  try {
    await readWorld(data);
  } catch (error) {
    console.error(error);
    send({ type: "failed" });
  }
});

async function readWorld({ file: buffer, largestPicture, area }: WorldRequest) {
  const file = readGlb(buffer);
  const things = readScene(file);
  const sizes = new Map<number, [number, number]>([[NO_PICTURE, [1, 1]]]);
  file.json.images?.forEach((_, image) => {
    sizes.set(image, pictureSize(file.pictureBytes(image)));
  });

  const stacks = stacksOf(sizes, largestPicture);
  const pack = packScene(file, things, stacks);
  send({ type: "pack", pack, stacks: stacks.stacks }, [pack.vertices.buffer, pack.indices.buffer]);
  await sendPictures(file, stacks);
  send({ type: "dressed" });

  const levels = measureFloors(file, things, area);
  const { first, heights, nexts, filled } = levels;
  send({ type: "floors", levels }, [first.buffer, heights.buffer, nexts.buffer, filled.buffer]);
}

const sendPictures = (file: GlbFile, { stacks, slots }: Stacks) =>
  inTurns([...slots], PICTURES_AT_ONCE, async ([picture, slot]) => {
    const { side } = stacks[slot.stack];
    const image = await openSquare(picture === NO_PICTURE ? white() : file.picture(picture), side);
    if (image) {
      const taken = new Promise<void>((resolve) => untaken.push(resolve));
      send({ type: "picture", slot, image }, [image]);
      await taken;
    }
  });

/** as wide and as high as its stack; undefined for one that the browser cannot read */
const openSquare = (source: ImageBitmapSource, side: number) =>
  createImageBitmap(source, {
    resizeWidth: side,
    resizeHeight: side,
    resizeQuality: "high",
    premultiplyAlpha: "none",
    colorSpaceConversion: "none",
  }).catch(() => undefined);

const white = () => new ImageData(new Uint8ClampedArray([255, 255, 255, 255]), 1, 1);
