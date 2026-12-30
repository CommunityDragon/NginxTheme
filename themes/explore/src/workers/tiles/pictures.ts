// Puts the levels of a map's pictures together, as the graphics card takes them.

import {
  type BlockKind,
  type PictureTable,
  plainPicture,
  SMALLEST_SIDE,
  TAIL_SIDE,
  type Tail,
} from "../../lib/tiles/protocol.ts";
import { levelBytes, plainBytes, plainColors } from "./blocks.ts";

/** white blocks of 4 by 4 pixels, for what has only light on it */
const WHITE = {
  etc: [0xf8, 0xf8, 0xf8, 0x02, 0, 0, 0, 0],
  bc: [0xff, 0xff, 0xff, 0xff, 0, 0, 0, 0],
};

/** the sides of the levels from this one down */
export function sidesFrom(side: number) {
  const sides: number[] = [];
  for (let smaller = side; smaller >= SMALLEST_SIDE; smaller /= 2) {
    sides.push(smaller);
  }
  return sides;
}

const TAIL_SIDES = sidesFrom(TAIL_SIDE);

/** the bytes of a tail with this many pictures */
const tailBytes = (hasAlpha: boolean) =>
  TAIL_SIDES.reduce((sum, side) => sum + levelBytes(side, hasAlpha), 0);

/** how large the tails are once they are inflated */
export const tailsBytes = ({ hasAlpha }: PictureTable) =>
  hasAlpha.reduce((sum, alpha) => sum + tailBytes(alpha === 1), 0);

/** a square level of a picture */
export interface Level {
  side: number;
  hasAlpha: boolean;
}

/** what a level takes as the card gets it */
const cardBytes = (blocks: BlockKind, { side, hasAlpha }: Level) =>
  blocks === "plain" ? plainBytes(side) : levelBytes(side, hasAlpha);

/** room for the levels from `side` down, one after the other, `layers` times each */
export function roomForLevels(blocks: BlockKind, { side, hasAlpha }: Level, layers = 1) {
  const sizes = sidesFrom(side).map((one) => layers * cardBytes(blocks, { side: one, hasAlpha }));
  return sizes.reduce((sum, size) => sum + size, 0);
}

/** splits such a room */
export function levelsIn(
  room: ArrayBuffer,
  blocks: BlockKind,
  { side, hasAlpha }: Level,
  layers = 1,
) {
  let place = 0;
  return sidesFrom(side).map((one) => {
    const level = new Uint8Array(room, place, layers * cardBytes(blocks, { side: one, hasAlpha }));
    place += level.length;
    return level;
  });
}

/** puts a level as it is in the file where the card takes it from */
export function writeLevel(blocks: BlockKind, bytes: Uint8Array, level: Level, out: Uint8Array) {
  if (blocks === "plain") {
    plainColors(bytes, level, out);
  } else {
    out.set(bytes);
  }
}

/** the tails as they lie in the file, picture after picture, those without alpha first */
export interface TailFile {
  bytes: Uint8Array;
  /** where each picture starts */
  starts: Uint32Array;
}

export function tailFileOf(bytes: Uint8Array, { hasAlpha }: PictureTable): TailFile {
  const starts = new Uint32Array(hasAlpha.length);
  let start = 0;
  for (const alpha of [0, 1]) {
    hasAlpha.forEach((value, picture) => {
      if (value === alpha) {
        starts[picture] = start;
        start += tailBytes(alpha === 1);
      }
    });
  }
  return { bytes, starts };
}

/** the small levels of one picture, TAIL_SIDE first */
export function tailLevels({ bytes, starts }: TailFile, picture: number, hasAlpha: boolean) {
  let start = starts[picture];
  return TAIL_SIDES.map((side) => {
    const level = bytes.subarray(start, start + levelBytes(side, hasAlpha));
    start += level.length;
    return level;
  });
}

/** the tails as the card takes them, with `most` layers in each at most: level after level. The one without
 *  alpha that comes last has a white layer more, for what has no picture */
export function tailsOf(
  file: TailFile,
  table: PictureTable,
  { blocks, most }: { blocks: BlockKind; most: number },
): Tail[] {
  const white = plainPicture(table);
  const pictures = Array.from(table.sides, (_, picture) => picture);
  const kinds = [false, true].map((hasAlpha) => ({
    hasAlpha,
    pictures: [
      ...pictures.filter((picture) => (table.hasAlpha[picture] === 1) === hasAlpha),
      ...(hasAlpha ? [] : [white]),
    ],
  }));

  return kinds.flatMap(({ hasAlpha, pictures: ofKind }) =>
    partsOf(ofKind, most).map((part) => {
      const level = { side: TAIL_SIDE, hasAlpha };
      const room = new ArrayBuffer(roomForLevels(blocks, level, part.length));
      const levels = levelsIn(room, blocks, level, part.length);
      part.forEach((picture, layer) => {
        const own = picture === white ? whiteLevels(blocks) : tailLevels(file, picture, hasAlpha);
        levels.forEach((all, i) => {
          const size = all.length / part.length;
          const out = all.subarray(layer * size, (layer + 1) * size);
          writeLevel(blocks, own[i], { side: TAIL_SIDES[i], hasAlpha }, out);
        });
      });
      return { hasAlpha, pictures: part, levels };
    }),
  );
}

function whiteLevels(blocks: BlockKind) {
  const block = blocks === "etc" ? WHITE.etc : WHITE.bc;
  return TAIL_SIDES.map((side) =>
    Uint8Array.from({ length: levelBytes(side, false) }, (_, i) => block[i % block.length]),
  );
}

const partsOf = (items: number[], most: number) =>
  Array.from({ length: Math.ceil(items.length / most) }, (_, i) =>
    items.slice(i * most, (i + 1) * most),
  );
