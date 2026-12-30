// The file with the pictures of a map or a model for one kind of card: the small levels of all of them at its start,
// then the larger ones picture by picture, each packed by itself.
import {
  type BlockKind,
  type PictureTable,
  readWish,
  TAIL_SIDE,
  type Tail,
} from "../../lib/tiles/protocol.ts";
import { strengthenAlpha } from "./alpha.ts";
import { levelBytes } from "./blocks.ts";
import type { Buffers } from "./buffers.ts";
import { inflateInto } from "./inflate.ts";
import { fetchLoad, type Part } from "./loads.ts";
import {
  levelsIn,
  roomForLevels,
  type TailFile,
  tailFileOf,
  tailLevels,
  tailsBytes,
  tailsOf,
  writeLevel,
} from "./pictures.ts";
import { levelsOf } from "./tree-file.ts";

export interface PictureFile {
  file: string;
  /** how long the packed tails are */
  tails: number;
  table: PictureTable;
  /** where the larger levels of each picture start */
  levels: Uint32Array;
  blocks: BlockKind;
  /** whether the smaller levels of a picture are fainter than they should be (alpha.ts) */
  isFaint?(picture: number): boolean;
}

/** a file whose small levels are there */
export interface OpenPictures extends PictureFile {
  small: TailFile;
}

interface Way {
  folder: string;
  buffers: Buffers;
  onBytes(count: number): void;
}

/** fetches the small levels of all pictures; `layers` is how many of them the card takes together */
export async function openPictures(from: PictureFile, layers: number, way: Way) {
  const { file, tails: size, table, blocks } = from;
  const bytes = new Uint8Array(tailsBytes(table));
  const parts = [{ wish: 0, file, from: 0, to: size }];
  const onPart = (_: Part, packed: Uint8Array) => inflateInto(packed, bytes);
  await fetchLoad(way.folder, { file, from: 0, to: size, parts }, { ...way, onPart });

  const small = tailFileOf(bytes, table);
  table.sides.forEach((_, picture) => {
    if (from.isFaint?.(picture)) {
      // the smallest ones have no solid spot any more, so they do as those before them
      tailLevels(small, picture, true).reduce(
        (most, level) => strengthenAlpha(level, blocks, most),
        Number.POSITIVE_INFINITY,
      );
    }
  });
  const tails: Tail[] = tailsOf(small, table, { blocks, most: layers });
  return { pictures: { ...from, small }, tails };
}

/** where the levels of a picture are that somebody wishes for */
export function picturePart({ file, levels }: PictureFile, wish: number): Part {
  const { picture = 0, level = 0 } = readWish(wish);
  const own = levelsOf(levels, picture, level);
  return { wish, file, from: own[0], to: own[level + 1] };
}

/** where things are inflated to, when that is not yet what the page gets */
let bench = new Uint8Array(0);

/** a place for so many bytes, which are good until it is used again */
export function benchFor(size: number) {
  bench = bench.length < size ? new Uint8Array(size) : bench;
  return bench.subarray(0, size);
}

/** unpacks what came for a wish, with the small levels of the picture below it */
export function unpackPicture(
  { table, levels: levelTable, blocks, small, isFaint }: OpenPictures,
  { wish, packed }: { wish: number; packed: Uint8Array },
  buffers: Buffers,
) {
  const { picture = 0, level = 0 } = readWish(wish);
  const hasAlpha = table.hasAlpha[picture] === 1;
  const side = (TAIL_SIDE * 2) << level;
  const room = buffers.take(roomForLevels(blocks, { side, hasAlpha }));
  const levels = levelsIn(room, blocks, { side, hasAlpha });
  const offsets = levelsOf(levelTable, picture, level);
  const tail = tailLevels(small, picture, hasAlpha);

  // the smallest level lies first in the file, and the largest first on the card
  levels.forEach((out, i) => {
    const own = level - i;
    const shape = { side: side >> i, hasAlpha };
    if (own < 0) {
      writeLevel(blocks, tail[-own - 1], shape, out);
      return;
    }
    const part = packed.subarray(offsets[own] - offsets[0], offsets[own + 1] - offsets[0]);
    const inflated = benchFor(levelBytes(shape.side, hasAlpha));
    inflateInto(part, inflated);
    if (isFaint?.(picture)) {
      strengthenAlpha(inflated, blocks);
    }
    writeLevel(blocks, inflated, shape, out);
  });
  return { picture, side, levels, room };
}
