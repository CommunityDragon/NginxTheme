// The canvas that a picture is put on, out of the pixels that the graphics card gave, and the file that the browser
// makes of it.
import type { Size } from "./cutout.ts";
import type { OnPiece } from "./studio.ts";

/** how much of the colours a WebP keeps; how clear a pixel is it keeps as it is */
const QUALITY = 0.85;

export function createPaper({ width, height }: Size) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  // it is only ever written to and read, so it need not be on the graphics card
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    throw new Error("no canvas of this size");
  }

  return {
    /** puts down some rows and columns, which come from the lowest to the highest */
    put: ((pixels, { x, y, width: wide, height: high }) => {
      const turned = new ImageData(wide, high);
      for (let row = 0; row < high; row += 1) {
        const from = (high - 1 - row) * wide * 4;
        turned.data.set(pixels.subarray(from, from + wide * 4), row * wide * 4);
      }
      context.putImageData(turned, x, height - y - high);
    }) as OnPiece,
    /** a browser that cannot write a kind of file writes a PNG */
    file: (type: "image/png" | "image/webp") =>
      new Promise<Blob>((resolve, reject) => {
        const done = (blob: Blob | null) =>
          blob ? resolve(blob) : reject(new Error("the browser made no file"));
        canvas.toBlob(done, type, QUALITY);
      }),
    /** gives its memory back, which some browsers keep for a while */
    clear() {
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}
