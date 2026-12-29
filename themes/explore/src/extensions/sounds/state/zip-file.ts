// A zip file made in the browser. Recordings do not get any smaller, so they stand in it as they are, one
// after the other, with the list of them at the end.

export interface ZipEntry {
  /** with its folders: "wushu_en_us/kill/e02_kill.ogg" */
  name: string;
  bytes: Uint8Array<ArrayBuffer>;
}

/** the checksum of every zip file: CRC-32, a byte at a time */
const CRC_OF_BYTE = Uint32Array.from({ length: 256 }, (_, byte) => {
  let value = byte;
  for (let bit = 0; bit < 8; bit++) {
    value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
  }
  return value;
});

function checksum(bytes: Uint8Array) {
  let value = 0xffffffff;
  for (const byte of bytes) {
    value = (value >>> 8) ^ CRC_OF_BYTE[(value ^ byte) & 0xff];
  }
  return (value ^ 0xffffffff) >>> 0;
}

/** numbers of two and four bytes, the lowest byte first */
function numbersOf(parts: [bytes: 2 | 4, value: number][]) {
  const length = parts.reduce((sum, [bytes]) => sum + bytes, 0);
  const view = new DataView(new ArrayBuffer(length));
  let at = 0;
  for (const [bytes, value] of parts) {
    if (bytes === 2) {
      view.setUint16(at, value, true);
    } else {
      view.setUint32(at, value, true);
    }
    at += bytes;
  }
  return new Uint8Array(view.buffer);
}

const FILE_HEADER = 0x04034b50;
const LIST_ENTRY = 0x02014b50;
const LIST_END = 0x06054b50;
/** 2.0, which is enough for files in folders */
const VERSION = 20;
/** the names are in UTF-8 */
const FLAGS = 0x0800;
/** the first of January 1980, where the dates of zip files start */
const FIRST_DAY = 0x21;

/** what the header of a file and its entry in the list both say */
const factsOf = (bytes: Uint8Array, nameLength: number): [2 | 4, number][] => [
  [2, VERSION],
  [2, FLAGS],
  [2, 0], // not packed
  [2, 0],
  [2, FIRST_DAY],
  [4, checksum(bytes)],
  [4, bytes.length],
  [4, bytes.length],
  [2, nameLength],
  [2, 0],
];

export function zipOf(entries: ZipEntry[]): Blob {
  const files: Uint8Array<ArrayBuffer>[] = [];
  const list: Uint8Array<ArrayBuffer>[] = [];
  let at = 0;

  for (const { name, bytes } of entries) {
    const nameBytes = new TextEncoder().encode(name);
    const facts = factsOf(bytes, nameBytes.length);
    const header = numbersOf([[4, FILE_HEADER], ...facts]);
    files.push(header, nameBytes, bytes);
    list.push(
      numbersOf([[4, LIST_ENTRY], [2, VERSION], ...facts, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]),
      nameBytes,
    );
    at += header.length + nameBytes.length + bytes.length;
  }

  const listLength = list.reduce((sum, { length }) => sum + length, 0);
  const end = numbersOf([
    [4, LIST_END],
    [2, 0],
    [2, 0],
    [2, entries.length],
    [2, entries.length],
    [4, listLength],
    [4, at],
    [2, 0],
  ]);
  return new Blob([...files, ...list, end], { type: "application/zip" });
}
