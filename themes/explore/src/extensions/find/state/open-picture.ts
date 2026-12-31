// A given file as a picture on a canvas: upright, and no larger than a phone can hold.
import type { Size } from "./frame.ts";

/** a screenshot of a large monitor fits; a photo of a new phone has five times as many */
const MOST_POINTS = 9_000_000;
/** browsers draw no canvas with a longer side than some thousand points */
const MOST_SIDE = 4096;
/** how far the form of a picture made small may be off by rounding */
const TOLERANCE = 0.02;

/** the size it is kept at: its own, unless that is too large */
export function keptSize({ width, height }: Size): Size {
  const share = Math.min(
    1,
    MOST_SIDE / Math.max(width, height),
    Math.sqrt(MOST_POINTS / (width * height)),
  );
  return {
    width: Math.max(1, Math.round(width * share)),
    height: Math.max(1, Math.round(height * share)),
  };
}

/** A phone writes a photo as its camera lies and says beside it how to turn it. Some browsers forget that when they
 *  make a picture small: then its form is another one than that of the upright picture */
export const isUpright = (upright: Size, read: Size) => {
  const wanted = upright.width / upright.height;
  const rounding = 1 / Math.min(read.width, read.height);
  return Math.abs(read.width / read.height / wanted - 1) < TOLERANCE + rounding;
};

/** fails when the browser cannot read the file */
export async function openPicture(file: Blob): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    // it knows how large the picture is upright, before it has read all of its points
    const image = await loaded(url);
    const upright = { width: image.naturalWidth, height: image.naturalHeight };
    const size = keptSize(upright);
    const small = await madeSmall(file, upright, size);

    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    canvas.getContext("2d")?.drawImage(small ?? image, 0, 0, size.width, size.height);
    small?.close();
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function loaded(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () =>
      image.naturalWidth > 0 ? resolve(image) : reject(new Error("a picture without a size"));
    image.onerror = () => reject(new Error("not a picture"));
    image.src = url;
  });
}

/** read beside the page, which goes on meanwhile; nothing when the browser cannot do that with this file */
async function madeSmall(file: Blob, upright: Size, size: Size) {
  const isLarge = size.width < upright.width;
  const small = await createImageBitmap(file, {
    imageOrientation: "from-image",
    // its height follows from its form, which says whether it was turned
    ...(isLarge && { resizeWidth: size.width, resizeQuality: "medium" }),
  }).catch(() => undefined);
  if (small && !isUpright(upright, small)) {
    small.close();
    return undefined;
  }
  return small;
}
