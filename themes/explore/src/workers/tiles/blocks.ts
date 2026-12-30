// The pictures of a map are blocks of 4 by 4 pixels which graphics cards read as they are. For one that knows
// neither kind the blocks of computers (BC1, and BC3 with alpha) are turned into plain colours here.

const BLOCK_SIDE = 4;
const PIXEL_BYTES = 4;

/** a block with alpha has eight bytes more, for that */
export const blockBytes = (hasAlpha: boolean) => (hasAlpha ? 16 : 8);

/** what a square level takes as blocks */
export const levelBytes = (side: number, hasAlpha: boolean) =>
  (side / BLOCK_SIDE) ** 2 * blockBytes(hasAlpha);

/** and as red, green, blue and alpha */
export const plainBytes = (side: number) => side * side * PIXEL_BYTES;

/** turns a square level of blocks into plain colours */
export function plainColors(
  blocks: Uint8Array,
  { side, hasAlpha }: { side: number; hasAlpha: boolean },
  out: Uint8Array,
) {
  const across = side / BLOCK_SIDE;
  const size = blockBytes(hasAlpha);
  const palette = new Uint8Array(4 * PIXEL_BYTES);
  const alphas = new Uint8Array(8);
  // hot: a picture of 256 px has 4,096 blocks
  for (let block = 0; block < across * across; block += 1) {
    const at = block * size;
    const colors = at + size - 8;
    readPalette(blocks, colors, palette, hasAlpha);
    if (hasAlpha) {
      readAlphas(blocks, at, alphas);
    }

    const corner = (Math.floor(block / across) * side + (block % across)) * BLOCK_SIDE;
    for (let pixel = 0; pixel < BLOCK_SIDE * BLOCK_SIDE; pixel += 1) {
      const row = pixel >> 2;
      const color = ((blocks[colors + 4 + row] >> ((pixel & 3) * 2)) & 3) * PIXEL_BYTES;
      const to = (corner + row * side + (pixel & 3)) * PIXEL_BYTES;
      out[to] = palette[color];
      out[to + 1] = palette[color + 1];
      out[to + 2] = palette[color + 2];
      out[to + 3] = hasAlpha ? alphas[alphaIndex(blocks, at + 2, pixel)] : 255;
    }
  }
}

/** the four colours of a block: two that are stored with 16 bits, and two between them */
function readPalette(blocks: Uint8Array, at: number, palette: Uint8Array, hasAlpha: boolean) {
  const one = blocks[at] | (blocks[at + 1] << 8);
  const other = blocks[at + 2] | (blocks[at + 3] << 8);
  [one, other].forEach((color, i) => {
    const [red, green, blue] = [color >> 11, (color >> 5) & 63, color & 31];
    palette[i * PIXEL_BYTES] = (red << 3) | (red >> 2);
    palette[i * PIXEL_BYTES + 1] = (green << 2) | (green >> 4);
    palette[i * PIXEL_BYTES + 2] = (blue << 3) | (blue >> 2);
  });

  // a block without alpha whose first colour is not the larger one has one colour between, and black
  const isThirds = hasAlpha || one > other;
  for (let k = 0; k < 3; k += 1) {
    const [first, second] = [palette[k], palette[PIXEL_BYTES + k]];
    palette[8 + k] = isThirds ? (first * 2 + second) / 3 : (first + second) / 2;
    palette[12 + k] = isThirds ? (first + second * 2) / 3 : 0;
  }
}

/** the eight alphas of a block: two that are stored, and those between them */
function readAlphas(blocks: Uint8Array, at: number, alphas: Uint8Array) {
  const [one, other] = [blocks[at], blocks[at + 1]];
  const between = one > other ? 7 : 5;
  alphas[0] = one;
  alphas[1] = other;
  for (let i = 1; i < between; i += 1) {
    alphas[i + 1] = (one * (between - i) + other * i) / between;
  }
  if (between === 5) {
    alphas[6] = 0;
    alphas[7] = 255;
  }
}

/** three bits for each pixel, which may lie across two bytes */
function alphaIndex(blocks: Uint8Array, at: number, pixel: number) {
  const bit = pixel * 3;
  const byte = at + (bit >> 3);
  return ((blocks[byte] | (blocks[byte + 1] << 8)) >> (bit & 7)) & 7;
}
