// Unpacks raw deflate (RFC 1951) into memory that is there already. A browser can unpack that by itself, but only
// as a stream, which makes new memory for whatever comes out: with a hundred small things a second that adds up to
// many megabytes that a phone does not have.
import { FormatError } from "../../lib/scene/bytes.ts";

/** no code has more bits than this */
const LONGEST = 15;
const TABLE_SIZE = 1 << LONGEST;
const END = 256;

/** what a length from 257 on and a distance start at, and how many more bits say how far over that it is */
const LENGTHS = startsOf(
  [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0],
  3,
);

LENGTHS.starts[28] = 258;

const DISTANCES = startsOf(
  [
    0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13,
    13,
  ],
  1,
);

/** the order in which a block says how long the codes for the lengths of its codes are */
const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

/** All codes of one kind. The next bits of the file are the place in the list, where the symbol stands with the
 *  number of its bits */
interface Codes {
  list: Uint16Array;
  /** the longest code has so many bits */
  bits: number;
}

const emptyCodes = (): Codes => ({ list: new Uint16Array(TABLE_SIZE), bits: 0 });
const literals = emptyCodes();
const distances = emptyCodes();
const sizes = emptyCodes();
const lengths = new Uint8Array(320);

function startsOf(extra: number[], first: number) {
  const starts = new Uint16Array(extra.length);
  let start = first;
  extra.forEach((bits, i) => {
    starts[i] = start;
    start += 1 << bits;
  });
  return { starts, extra: Uint8Array.from(extra) };
}

/** `out` has exactly the size of what comes out */
export function inflateInto(packed: Uint8Array, out: Uint8Array) {
  /** the place in the file, in bits */
  let at = 0;
  let filled = 0;

  /** the next bits, 17 of them at least */
  const peek = () => {
    const byte = at >> 3;
    return (packed[byte] | (packed[byte + 1] << 8) | (packed[byte + 2] << 16)) >> (at & 7);
  };
  const take = (bits: number) => {
    const value = peek() & ((1 << bits) - 1);
    at += bits;
    return value;
  };
  const next = ({ list, bits }: Codes) => {
    const entry = list[peek() & ((1 << bits) - 1)];
    at += entry & 15;
    return entry >> 4;
  };

  function copyStored() {
    const start = (at + 7) >> 3;
    const size = packed[start] | (packed[start + 1] << 8);
    const stored = packed.subarray(start + 4, start + 4 + size);
    out.set(stored.subarray(0, out.length - filled), filled);
    if (stored.length < size || filled + size > out.length) {
      throw new FormatError("packed bytes that do not end where they should");
    }
    filled += size;
    at = (start + 4 + size) * 8;
  }

  /** a block says first how long its codes are, with codes of its own */
  function readCodes() {
    const literalCount = take(5) + 257;
    const distanceCount = take(5) + 1;
    const sizeCount = take(4) + 4;
    lengths.fill(0);
    for (let i = 0; i < sizeCount; i += 1) {
      lengths[ORDER[i]] = take(3);
    }
    setCodes(sizes, lengths.subarray(0, ORDER.length));

    lengths.fill(0);
    const count = literalCount + distanceCount;
    for (let i = 0; i < count; ) {
      const symbol = next(sizes);
      if (symbol < 16) {
        lengths[i] = symbol;
        i += 1;
      } else {
        const value = symbol === 16 ? lengths[i - 1] : 0;
        const times = repeats(symbol);
        lengths.fill(value, i, i + times);
        i += times;
      }
    }
    setCodes(literals, lengths.subarray(0, literalCount));
    setCodes(distances, lengths.subarray(literalCount, count));
  }

  function repeats(symbol: number) {
    if (symbol === 16) {
      return 3 + take(2);
    }
    return symbol === 17 ? 3 + take(3) : 11 + take(7);
  }

  function setFixedCodes() {
    lengths.fill(8, 0, 144).fill(9, 144, 256).fill(7, 256, 280).fill(8, 280, 288);
    setCodes(literals, lengths.subarray(0, 288));
    setCodes(distances, lengths.fill(5, 0, 30).subarray(0, 30));
  }

  /** hot: everything that is unpacked goes through here */
  function readBlock() {
    for (let symbol = next(literals); symbol !== END; symbol = next(literals)) {
      if (symbol < END) {
        out[filled] = symbol;
        filled += 1;
      } else {
        const size = LENGTHS.starts[symbol - 257] + take(LENGTHS.extra[symbol - 257]);
        const far = next(distances);
        const from = filled - DISTANCES.starts[far] - take(DISTANCES.extra[far]);
        if (!(from >= 0)) {
          throw new FormatError("packed bytes that make no sense");
        }
        // what goes beyond the end is not kept, and refused below
        for (let i = 0; i < size; i += 1) {
          out[filled + i] = out[from + i];
        }
        filled += size;
      }
      if (at > packed.length * 8 || filled > out.length) {
        throw new FormatError("packed bytes that do not end where they should");
      }
    }
  }

  for (let isLast = false; !isLast; ) {
    isLast = take(1) === 1;
    const kind = take(2);
    if (kind === 0) {
      copyStored();
    } else {
      if (kind === 1) {
        setFixedCodes();
      } else {
        readCodes();
      }
      readBlock();
    }
  }
  if (filled !== out.length) {
    throw new FormatError(`${filled} bytes in place of ${out.length}`);
  }
}

/** only the first `size` bytes of what comes out */
export function inflateStart(packed: Uint8Array, size: number) {
  const out = new Uint8Array(size);
  try {
    inflateInto(packed, out);
  } catch {
    // it goes on after that
  }
  return out;
}

/** makes the list for codes of these lengths: shorter codes first, those of one length in their order */
function setCodes(codes: Codes, ofSymbols: Uint8Array) {
  const counts = new Uint16Array(LONGEST + 1);
  for (const size of ofSymbols) {
    counts[size] += 1;
  }
  counts[0] = 0;
  const nextCodes = new Uint16Array(LONGEST + 2);
  codes.bits = 1;
  for (let size = 1; size <= LONGEST; size += 1) {
    nextCodes[size + 1] = (nextCodes[size] + counts[size]) << 1;
    codes.bits = counts[size] > 0 ? size : codes.bits;
  }

  const { list, bits } = codes;
  const end = 1 << bits;
  list.fill(0, 0, end);
  ofSymbols.forEach((size, symbol) => {
    if (size === 0) {
      return;
    }
    // the bits of a code lie in the file the other way round
    let code = nextCodes[size];
    nextCodes[size] += 1;
    let turned = 0;
    for (let i = 0; i < size; i += 1) {
      turned = (turned << 1) | (code & 1);
      code >>= 1;
    }
    for (let place = turned; place < end; place += 1 << size) {
      list[place] = (symbol << 4) | size;
    }
  });
}
