// The files that move, which are put together out of still ones: every chunk is where a reader looks for it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { crc32 } from "node:zlib";
import { createApng } from "../../src/lib/snapshot/apng.ts";
import { createWebp } from "../../src/lib/snapshot/webp.ts";
import { ByteWriter } from "../byte-writer.ts";
import { PIXEL } from "../glb-checks.ts";

const bytesOf = async (file: Blob) => new Uint8Array(await file.arrayBuffer());
const textOf = (bytes: Uint8Array) => new TextDecoder("latin1").decode(bytes);
const ONE = { width: 1, height: 1 };

/** a still WebP with these chunks, as a browser writes them */
function stillOf(chunks: [name: string, ...bytes: number[]][]) {
  const inside = new ByteWriter().add(new TextEncoder().encode("WEBP"));
  for (const [name, ...bytes] of chunks) {
    inside.add(new TextEncoder().encode(name)).add(Uint32Array.of(bytes.length).buffer);
    inside.bytes(...bytes, ...(bytes.length % 2 ? [0] : []));
  }
  const file = new ByteWriter().add(new TextEncoder().encode("RIFF"));
  file.add(Uint32Array.of(inside.size).buffer).add(inside.done());
  return new Uint8Array(file.done());
}

/** the chunks of a WebP, or of one of its pictures */
function webpChunks(bytes: Uint8Array) {
  const chunks: { name: string; bytes: Uint8Array }[] = [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let at = 0; at < bytes.length; ) {
    const length = view.getUint32(at + 4, true);
    const start = at + 8;
    chunks.push({
      name: textOf(bytes.subarray(at, at + 4)),
      bytes: bytes.subarray(start, start + length),
    });
    at = start + length + (length % 2);
  }
  return chunks;
}

test("a WebP that moves has each picture with its time, and never stops", async () => {
  const webp = createWebp({ width: 300, height: 2 });
  const [clear, colours] = [
    [1, 2, 3],
    [4, 5],
  ];
  webp.add(
    stillOf([
      ["VP8X", 0, 0],
      ["ICCP", 9],
      ["ALPH", ...clear],
      ["VP8 ", ...colours],
    ]),
    33,
  );
  webp.add(stillOf([["VP8L", 6, 7]]), 500);
  const file = await bytesOf(webp.done());

  assert.equal(textOf(file.subarray(0, 4)) + textOf(file.subarray(8, 12)), "RIFFWEBP");
  assert.equal(new DataView(file.buffer).getUint32(4, true), file.length - 8);
  const [start, loop, ...frames] = webpChunks(file.subarray(12));
  assert.equal(start.name, "VP8X");
  // the sizes are one less in the file
  assert.deepEqual([...start.bytes], [0x12, 0, 0, 0, 299 & 0xff, 299 >> 8, 0, 1, 0, 0]);
  assert.deepEqual([loop.name, ...loop.bytes], ["ANIM", 0, 0, 0, 0, 0, 0]);

  assert.deepEqual(
    frames.map(({ name }) => name),
    ["ANMF", "ANMF"],
  );
  const gapOf = ({ bytes }: { bytes: Uint8Array }) => bytes[12] + bytes[13] * 256;
  assert.deepEqual(frames.map(gapOf), [33, 500]);
  const parts = frames.map(({ bytes }) =>
    webpChunks(bytes.subarray(16)).map((part) => [part.name, ...part.bytes]),
  );
  assert.deepEqual(parts, [
    [
      ["ALPH", ...clear],
      ["VP8 ", ...colours],
    ],
    [["VP8L", 6, 7]],
  ]);
});

test("a WebP without a picture is not taken", () => {
  assert.throws(() => createWebp(ONE).add(stillOf([["VP8X", 0, 0]]), 10));
});

function pngChunks(bytes: Uint8Array) {
  const chunks: { name: string; bytes: Uint8Array }[] = [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let at = 8; at < bytes.length; ) {
    const length = view.getUint32(at);
    const named = bytes.subarray(at + 4, at + 8 + length);
    assert.equal(view.getUint32(at + 8 + length), crc32(named));
    chunks.push({ name: textOf(named.subarray(0, 4)), bytes: named.subarray(4) });
    at += length + 12;
  }
  return chunks;
}

test("a PNG that moves shows its first picture where nothing moves", async () => {
  const apng = createApng(ONE);
  apng.add(PIXEL, 50);
  apng.add(PIXEL, 300);
  const file = await bytesOf(apng.done());
  const chunks = pngChunks(file);

  assert.deepEqual([...file.subarray(0, 8)], [...PIXEL.subarray(0, 8)]);
  const names = ["IHDR", "acTL", "fcTL", "IDAT", "fcTL", "fdAT", "IEND"];
  assert.deepEqual(
    chunks.map(({ name }) => name),
    names,
  );
  const [, moves, first, still, second, moving] = chunks;
  assert.deepEqual([...moves.bytes], [0, 0, 0, 2, 0, 0, 0, 0]);
  // those that make it move are counted from 0
  assert.deepEqual(
    [first, second, moving].map(({ bytes }) => bytes[3]),
    [0, 1, 2],
  );
  assert.deepEqual([...moving.bytes.subarray(4)], [...still.bytes]);
  const gapOf = ({ bytes }: { bytes: Uint8Array }) => bytes[20] * 256 + bytes[21];
  assert.deepEqual([first, second].map(gapOf), [50, 300]);
});

test("pictures of two kinds do not go into one PNG", () => {
  const apng = createApng(ONE);
  apng.add(PIXEL, 50);
  const other = PIXEL.slice();
  // as wide as two
  other[19] = 2;
  assert.throws(() => apng.add(other, 50));
});
