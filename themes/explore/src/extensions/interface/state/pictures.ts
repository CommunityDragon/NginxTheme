// The pictures of the screen that shows: each is asked for once, when it is to be seen, and all of them are given back
// when the page is left.
import { signal } from "@preact/signals";
import { fetchWatched, isSilence } from "../../../lib/fetch-watched.ts";
import { interfaceFile } from "../../../lib/interface-url.ts";
import { ServiceError } from "../../../lib/service.ts";
import { type Side, smallPicture } from "../../../lib/small-picture.ts";
import type { Picture } from "./files.ts";

export type Pictures = ReturnType<typeof createPictures>;

/** a picture is never larger on a screen than this: the server's small one is a fifth of the bytes */
const SIDE: Side = 512;
/** so many come at once, that the words and the page's own files are not behind hundreds of them */
const AT_ONCE = 12;
/** the colour of a part that leaves its picture as it is */
const PLAIN = "255,255,255";

type Drawable = ImageBitmap | HTMLCanvasElement;

/** where the page has a picture from: the same address everywhere, so that it comes only once */
export const drawnPicture = (folder: string, id: string) =>
  smallPicture(interfaceFile(folder, `${id}.png`), SIDE);

/** for the pictures of a folder, until the page has `ended` */
export function createPictures(folder: string, ended: AbortSignal) {
  const images = new Map<string, ImageBitmap>();
  /** in the colour of a part: the picture, and copies that are half as large, a quarter and so on */
  const copies = new Map<string, Drawable[]>();
  const asked = new Set<string>();
  const waiting: string[] = [];
  const failed = signal<ReadonlySet<string>>(new Set());
  /** another number for each picture that came: what is drawn is old then */
  const arrived = signal(0);
  /** how many are on their way */
  const missing = signal(0);
  let running = 0;

  /** those will not come now */
  function giveUp(ids: string[]) {
    failed.value = new Set([...failed.peek(), ...ids]);
  }

  async function load(id: string) {
    const before = images.size;
    try {
      const response = await fetchWatched(drawnPicture(folder, id), { signal: ended });
      if (!response.ok) {
        throw new ServiceError(response.status);
      }
      const image = await createImageBitmap(await response.blob());
      if (ended.aborted) {
        image.close();
        return;
      }
      images.set(id, image);
    } catch (error) {
      if (ended.aborted) {
        return;
      }
      giveUp([id]);
      // a server that sent none of them in all that time has nothing for those that wait either
      if (isSilence(error) && images.size === before) {
        missing.value -= waiting.length;
        giveUp(waiting.splice(0));
      }
    }
  }

  async function next() {
    const id = waiting.shift();
    if (id === undefined || ended.aborted) {
      return;
    }
    running += 1;
    await load(id);
    running -= 1;
    missing.value -= 1;
    arrived.value += 1;
    next();
  }

  /** loads those that were not asked for yet */
  function want(ids: Iterable<string>) {
    const fresh = [...new Set(ids)].filter((id) => !asked.has(id));
    for (const id of fresh) {
      asked.add(id);
      waiting.push(id);
    }
    missing.value += fresh.length;
    for (let free = AT_ONCE - running; free > 0; free -= 1) {
      next();
    }
  }

  ended.addEventListener("abort", () => {
    for (const image of images.values()) {
      image.close();
    }
    images.clear();
    copies.clear();
  });

  return {
    failed,
    arrived,
    missing,
    want,
    get: (id: string) => images.get(id),
    /** it came, or will not */
    isDone: (id: string) => images.has(id) || failed.value.has(id),
    /** the picture with each of its colours multiplied by those of a part, "255,120,0", at least as wide as it is to be
     *  drawn. One that is made much smaller each time it is drawn takes the browser five times as long */
    drawn(id: string, colour: string, width: number) {
      const image = images.get(id);
      if (!image) {
        return undefined;
      }
      const name = `${id} ${colour}`;
      const sizes = copies.get(name) ?? [colour === PLAIN ? image : tinted(image, colour)];
      copies.set(name, sizes);

      const wanted = Math.max(0, Math.floor(Math.log2(image.width / width)));
      while (sizes.length <= wanted) {
        sizes.push(halved(sizes[sizes.length - 1]));
      }
      return sizes[wanted];
    },
    /** asks again for those that did not come */
    again() {
      const ids = [...failed.peek()];
      failed.value = new Set();
      for (const id of ids) {
        asked.delete(id);
      }
      want(ids);
    },
  };
}

function canvasOf(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return { canvas, context: canvas.getContext("2d") };
}

function tinted(image: Drawable, colour: string) {
  const { width, height } = image;
  const { canvas, context } = canvasOf(width, height);
  if (context) {
    context.drawImage(image, 0, 0);
    context.globalCompositeOperation = "multiply";
    context.fillStyle = `rgb(${colour})`;
    context.fillRect(0, 0, width, height);
    // the colour fills what is clear in the picture too: only the picture's own form is kept
    context.globalCompositeOperation = "destination-in";
    context.drawImage(image, 0, 0);
  }
  return canvas;
}

function halved(image: Drawable) {
  const [width, height] = [Math.ceil(image.width / 2), Math.ceil(image.height / 2)];
  const { canvas, context } = canvasOf(width, height);
  context?.drawImage(image, 0, 0, width, height);
  return canvas;
}

/** one picture of a film strip, in pixels: all of a picture that is none */
export function frameSize({ width, height, frames }: Picture) {
  if (!frames) {
    return { width, height, columns: 1, rows: 1 };
  }
  const columns = Math.min(frames.columns, frames.count);
  const rows = Math.ceil(frames.count / frames.columns);
  return { width: Math.floor(width / columns), height: Math.floor(height / rows), columns, rows };
}
