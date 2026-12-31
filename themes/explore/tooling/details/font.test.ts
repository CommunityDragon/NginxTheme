// What a font says about itself (extensions/details/state/font): made by hand here, with two scripts and two names.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFont } from "../../src/extensions/details/state/font.ts";

const words = (...values: number[]) => values.flatMap((value) => [value >> 8, value & 255]);
const long = (value: number) => words(value >>> 16, value & 0xffff);
const utf16 = (text: string) => words(...Array.from(text, (letter) => letter.charCodeAt(0)));

/** names of Windows, by their number */
function nameTable(names: Record<number, string>) {
  const texts = Object.entries(names).map(([id, text]) => ({ id: Number(id), bytes: utf16(text) }));
  let start = 0;
  const records = texts.flatMap(({ id, bytes }) => {
    const record = words(3, 1, 0x409, id, bytes.length, start);
    start += bytes.length;
    return record;
  });
  const head = words(0, texts.length, 6 + texts.length * 12);
  return [...head, ...records, ...texts.flatMap(({ bytes }) => bytes)];
}

/** the usual table of characters: runs that the font has shapes of */
function segments(runs: [number, number][]) {
  const all = [...runs, [0xffff, 0xffff]];
  const table = words(
    ...[4, 0, 0, all.length * 2, 0, 0, 0],
    ...all.map(([, end]) => end),
    0,
    ...all.map(([start]) => start),
    ...all.map(() => 1),
    ...all.map(() => 0),
  );
  return [...words(0, 1), ...words(3, 1), ...long(12), ...table];
}

/** the same for a large font */
const largeRuns = (runs: [number, number][]) => [
  ...words(0, 1, 3, 10),
  ...long(12),
  ...words(12, 0),
  ...long(0),
  ...long(0),
  ...long(runs.length),
  ...runs.flatMap(([start, end]) => [...long(start), ...long(end), ...long(1)]),
];

function fontWith(tables: Record<string, number[]>) {
  const entries = Object.entries(tables);
  let start = 12 + entries.length * 16;
  const list = entries.flatMap(([tag, bytes]) => {
    const record = [...Buffer.from(tag), ...long(0), ...long(start), ...long(bytes.length)];
    start += bytes.length;
    return record;
  });
  const head = [...long(0x4f54544f), ...words(entries.length, 0, 0, 0)];
  return Uint8Array.from([...head, ...list, ...entries.flatMap(([, bytes]) => bytes)]).buffer;
}

const ASCII: [number, number] = [0x20, 0x7e];

test("a font shows the scripts it has all letters of, and says whose it is", () => {
  const { samples, rights, licence } = readFont(
    fontWith({
      cmap: segments([ASCII, [0x3b1, 0x3b8], [0x410, 0x44f]]),
      name: nameTable({ 0: "Copyright by its maker", 14: "https://example.com/licence.pdf" }),
    }),
  );
  assert.equal(rights, "Copyright by its maker");
  assert.equal(licence, "https://example.com/licence.pdf");
  // the small Greek letters alone are not enough
  assert.deepEqual(
    samples.map((letters) => letters.slice(0, 3)),
    ["ABC", "АБВ"],
  );
});

test("large fonts have another table", () => {
  const { samples } = readFont(
    fontWith({
      cmap: largeRuns([ASCII, [0xac00, 0xd7a3]]),
      name: nameTable({ 14: "example.com" }),
    }),
  );
  assert.deepEqual(samples.slice(1), ["가나다라마바사"]);
});

test("an address that is none is no licence, and a packed font says nothing", () => {
  const named = fontWith({
    cmap: segments([ASCII]),
    name: nameTable({ 14: "javascript:alert(1)" }),
  });
  assert.equal(readFont(named).licence, "");
  const packed = Uint8Array.from([...Buffer.from("wOF2"), ...long(0), ...long(0)]).buffer;
  assert.deepEqual(readFont(packed).rights, "");
  assert.equal(readFont(packed).samples.length, 1);
});
