// What is sent of a given picture: the part in the frame, made small in the browser, so that a question costs some KB
// and not the megabytes of a screenshot.
import { type Frame, inside, type Size } from "./frame.ts";

/** the longer side of what is sent; the service looks at no more than that */
export const LONGEST = 512;
/** a PNG with clear parts goes as it is up to this size */
const SMALL_BYTES = 100_000;
/** of a WebP or JPEG: what a screenshot had before */
const QUALITY = 0.9;
/** the share of a colour in a point's four numbers that says how clear it is */
const CLEAR_AT = 3;
const POINT = 4;
const OPAQUE = 255;

/** a part of a picture in its own points */
export interface Part extends Size {
  x: number;
  y: number;
}

/** the points in the frame, one at least; a frame partly outside is cut */
export function partIn({ width, height }: Size, frame: Frame): Part {
  const shares = inside(frame);
  const x = Math.min(Math.round(shares.x * width), width - 1);
  const y = Math.min(Math.round(shares.y * height), height - 1);
  return {
    x,
    y,
    width: Math.min(Math.max(1, Math.round(shares.width * width)), width - x),
    height: Math.min(Math.max(1, Math.round(shares.height * height)), height - y),
  };
}

/** as large as it may be, and never larger than it was */
export function smallSize({ width, height }: Size, longest = LONGEST): Size {
  const share = Math.min(1, longest / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * share)),
    height: Math.max(1, Math.round(height * share)),
  };
}

/** whether something in it is clear */
export function isClear(points: ArrayLike<number>) {
  for (let i = CLEAR_AT; i < points.length; i += POINT) {
    if (points[i] < OPAQUE) {
      return true;
    }
  }
  return false;
}

/** a canvas, or what stands in for one in the tests */
export type Sheet = Pick<HTMLCanvasElement, "width" | "height" | "getContext" | "toBlob">;

const newSheet = (): Sheet => document.createElement("canvas");

const saved = (sheet: Sheet, type: string) =>
  new Promise<Blob>((resolve, reject) => {
    sheet.toBlob(
      (file) => (file ? resolve(file) : reject(new Error("the picture cannot be written"))),
      type,
      QUALITY,
    );
  });

/** the part of the picture in the frame as a small file */
export async function smallFile(picture: Sheet, frame: Frame, create = newSheet): Promise<Blob> {
  const part = partIn(picture, frame);
  const draw = (size: Size) => copied({ picture, part, size, sheet: create() });
  const { sheet, points } = draw(smallSize(part));
  if (!isClear(points)) {
    return photo(sheet);
  }

  const png = await saved(sheet, "image/png");
  if (png.size <= SMALL_BYTES) {
    return png;
  }
  const webp = await saved(sheet, "image/webp");
  // Safari writes a PNG when it is asked for a WebP, and a JPEG has no clear parts: half as large is small enough
  return webp.type === "image/webp"
    ? webp
    : saved(draw(smallSize(part, LONGEST / 2)).sheet, "image/png");
}

/** a picture without clear parts */
async function photo(sheet: Sheet) {
  const webp = await saved(sheet, "image/webp");
  return webp.type === "image/webp" ? webp : saved(sheet, "image/jpeg");
}

interface Copy {
  picture: Sheet;
  part: Part;
  size: Size;
  /** an empty one */
  sheet: Sheet;
}

/** the part of the picture on the sheet, and its points */
function copied({ picture, part, size, sheet }: Copy) {
  sheet.width = size.width;
  sheet.height = size.height;
  const context = sheet.getContext("2d", { willReadFrequently: true });
  if (!context) {
    throw new Error("the browser has no canvas left");
  }
  context.imageSmoothingQuality = "high";
  context.drawImage(
    picture as HTMLCanvasElement,
    part.x,
    part.y,
    part.width,
    part.height,
    0,
    0,
    size.width,
    size.height,
  );
  return { sheet, points: context.getImageData(0, 0, size.width, size.height).data };
}
