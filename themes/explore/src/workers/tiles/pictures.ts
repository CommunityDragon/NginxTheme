// Puts the levels of a map's pictures together, as the graphics card takes them.
import { levelBytes, plainColors } from "./blocks.ts";
import {
  type BlockKind,
  type PictureTable,
  plainPicture,
  SMALLEST_SIDE,
  TAIL_SIDE,
  type Tail,
} from "./protocol.ts";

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

/** the level of a picture as the card takes it */
export const levelFor = (blocks: BlockKind, bytes: Uint8Array, side: number, hasAlpha: boolean) =>
  blocks === "plain" ? plainColors(bytes, side, hasAlpha) : bytes.slice();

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

  return kinds.flatMap((kind) =>
    partsOf(kind.pictures, most).map((part) => ({
      hasAlpha: kind.hasAlpha,
      pictures: part,
      levels: TAIL_SIDES.map((side, level) =>
        joined(
          part.map((picture) => {
            const bytes =
              picture === white
                ? whiteLevel(blocks, side)
                : tailLevels(file, picture, kind.hasAlpha)[level];
            return levelFor(blocks, bytes, side, kind.hasAlpha);
          }),
        ),
      ),
    })),
  );
}

function whiteLevel(blocks: BlockKind, side: number) {
  const block = blocks === "etc" ? WHITE.etc : WHITE.bc;
  return Uint8Array.from({ length: levelBytes(side, false) }, (_, i) => block[i % block.length]);
}

const partsOf = (items: number[], most: number) =>
  Array.from({ length: Math.ceil(items.length / most) }, (_, i) =>
    items.slice(i * most, (i + 1) * most),
  );

function joined(lists: Uint8Array[]) {
  const out = new Uint8Array(lists.reduce((sum, { length: size }) => sum + size, 0));
  let place = 0;
  for (const list of lists) {
    out.set(list, place);
    place += list.length;
  }
  return out;
}
