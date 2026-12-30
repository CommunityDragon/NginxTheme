// Which triangles of a part can be seen through. Most pictures have clear spots somewhere, for the tips of the
// hair or a sleeve, and few triangles use them. Those are drawn three times (body.ts), and all others once.
import type { MeshPart } from "./skn.ts";

/** a picture is looked at in so many squares each way */
const SQUARES = 64;
/** alpha from here on lets nothing through that could be seen, 0 to 255 */
const SOLID = 245;

/** for each square of a picture, row by row, 1 when something in it is not solid */
export type Clearness = Uint8Array;

let canvas: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null | undefined;

/** undefined when the browser does not let the page read pictures. A worker can ask too */
export function clearnessOf(image: ImageBitmap): Clearness | undefined {
  canvas ??= newCanvas().getContext("2d", { willReadFrequently: true }) as typeof canvas;
  if (!canvas) {
    return undefined;
  }
  const { width, height } = image;
  canvas.canvas.width = width;
  canvas.canvas.height = height;
  canvas.drawImage(image, 0, 0);
  const { data } = canvas.getImageData(0, 0, width, height);
  // the memory of a large picture is not kept
  canvas.canvas.width = 0;
  return squaresOf(data, width, height);
}

const newCanvas = () =>
  typeof document === "undefined" ? new OffscreenCanvas(1, 1) : document.createElement("canvas");

export function squaresOf(pixels: Uint8ClampedArray, width: number, height: number): Clearness {
  const squares = new Uint8Array(SQUARES * SQUARES);
  for (let y = 0; y < height; y += 1) {
    const top = firstSquare(y, height);
    const bottom = lastSquare(y, height);
    for (let x = 0; x < width; x += 1) {
      if (pixels[(y * width + x) * 4 + 3] < SOLID) {
        for (let row = top; row <= bottom; row += 1) {
          const from = row * SQUARES;
          squares.fill(1, from + firstSquare(x, width), from + lastSquare(x, width) + 1);
        }
      }
    }
  }
  return squares;
}

// a pixel is in several squares where the picture has fewer pixels than there are squares
const firstSquare = (pixel: number, side: number) => Math.floor((pixel * SQUARES) / side);
const lastSquare = (pixel: number, side: number) => Math.ceil(((pixel + 1) * SQUARES) / side) - 1;

/** Puts the triangles of a part that show only what is solid of its picture before the others, which stay in
 *  their order. Says how many indices those are */
export function putSolidFirst(
  indices: Uint32Array,
  { firstIndex, indexCount }: MeshPart,
  uvs: Float32Array,
  squares: Clearness,
) {
  const clear: number[] = [];
  let next = firstIndex;
  for (let i = firstIndex; i < firstIndex + indexCount; i += 3) {
    const corners = indices.slice(i, i + 3);
    if (isSolid(corners, uvs, squares)) {
      indices.set(corners, next);
      next += 3;
    } else {
      clear.push(...corners);
    }
  }
  indices.set(clear, next);
  return next - firstIndex;
}

function isSolid(corners: Uint32Array, uvs: Float32Array, squares: Clearness) {
  const [left, right] = reach(uvs[corners[0] * 2], uvs[corners[1] * 2], uvs[corners[2] * 2]);
  const [top, bottom] = reach(
    uvs[corners[0] * 2 + 1],
    uvs[corners[1] * 2 + 1],
    uvs[corners[2] * 2 + 1],
  );
  for (let y = top; y <= bottom; y += 1) {
    for (let x = left; x <= right; x += 1) {
      if (squares[wrap(y) * SQUARES + wrap(x)] === 1) {
        return false;
      }
    }
  }
  return true;
}

/** the squares from the first to the last that a triangle touches; pictures repeat, so once round is all */
function reach(...places: number[]) {
  const first = Math.floor(Math.min(...places) * SQUARES);
  const last = Math.floor(Math.max(...places) * SQUARES);
  return [first, Math.min(last, first + SQUARES - 1)];
}

const wrap = (square: number) => ((square % SQUARES) + SQUARES) % SQUARES;
