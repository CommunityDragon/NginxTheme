// What the worker makes of the files of a map's tiles, with a small map that is written for these tests.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { deflateRawSync } from "node:zlib";
import { floorsOf } from "../../src/extensions/map/state/world/floors.ts";
import { levelBytes, plainBytes, plainColors } from "../../src/workers/tiles/blocks.ts";
import { createBuffers } from "../../src/workers/tiles/buffers.ts";
import { inflateInto, inflateStart } from "../../src/workers/tiles/inflate.ts";
import { fetchLoad, LoadError, nextLoad, type Part } from "../../src/workers/tiles/loads.ts";
import {
  levelsIn,
  roomForLevels,
  tailFileOf,
  tailLevels,
  tailsBytes,
  tailsOf,
} from "../../src/workers/tiles/pictures.ts";
import { pieceBytes, roomForPieces, unpackPiece } from "../../src/workers/tiles/piece.ts";
import { pictureWish, plainPicture, readWish } from "../../src/workers/tiles/protocol.ts";
import { levelsOf, readTree } from "../../src/workers/tiles/tree-file.ts";
import { readWalk } from "../../src/workers/tiles/walk-file.ts";
import { makeSmallMap, PICTURES, trianglesOf } from "./tiles-file.ts";

const small = makeSmallMap();
const fileOf = (name: string) => small.files.get(name) ?? new Uint8Array();
const { tree, pieces, levels, tails, files } = readTree(fileOf("tree.bin").buffer);

/** numbers that look random and are the same each time */
function noise(count: number, seed: number) {
  let state = seed;
  return Uint8Array.from({ length: count }, () => {
    state = (state * 48271) % 2147483647;
    return state & 255;
  });
}

function unpack(piece: number) {
  const packed = fileOf(files.pieces).subarray(pieces.offsets[piece]);
  const shape = {
    vertexCount: tree.vertices[piece],
    looks: pieces.looks.subarray(piece * 3, piece * 3 + 3),
    step: pieces.steps[piece],
    uvLow: pieces.uvs.subarray(piece * 3, piece * 3 + 2),
    uvSize: pieces.uvs[piece * 3 + 2],
    plain: plainPicture(tree.pictures),
  };
  const bytes = new Uint8Array(pieceBytes(shape));
  inflateInto(packed.subarray(0, pieces.sizes[piece]), bytes);
  return unpackPiece(bytes, shape, new ArrayBuffer(roomForPieces(tree)));
}

test("what was deflated comes out as it was, however it was packed", () => {
  const long = Uint8Array.from({ length: 70_000 }, (_, i) => (i % 251) ^ (i >> 9));
  for (const plain of [new Uint8Array(0), noise(1, 3), noise(5000, 7), long]) {
    for (const options of [{ level: 0 }, { level: 1 }, { level: 9 }, { strategy: 4 }]) {
      const out = new Uint8Array(plain.length);
      inflateInto(deflateRawSync(plain, options), out);
      assert.deepEqual(out, plain);
    }
  }
  assert.deepEqual(inflateStart(deflateRawSync(long), 300), long.slice(0, 300));
});

test("a file that is cut off or of another size is refused", () => {
  // noise is stored as it is, and the rest is packed with codes
  const mixed = Uint8Array.from({ length: 3000 }, (_, i) => (i * i) % 23);
  for (const plain of [noise(3000, 5), mixed]) {
    const packed = deflateRawSync(plain);
    const cut = packed.subarray(0, packed.length - 20);
    assert.throws(() => inflateInto(cut, new Uint8Array(3000)));
    assert.throws(() => inflateInto(packed, new Uint8Array(2999)));
    assert.throws(() => inflateInto(packed, new Uint8Array(3001)));
  }
});

test("the tree says where everything is", () => {
  assert.equal(tree.errors.length, small.pieces.length);
  assert.deepEqual(tree.tops, [
    { piece: 0, isDistant: false },
    { piece: 1, isDistant: true },
  ]);
  assert.equal(tree.first, 4);
  assert.deepEqual([...tree.groups], small.groups);
  assert.deepEqual([...tree.boxes.subarray(0, 6)], [-32, 0, -32, 32, 8, 32]);
  assert.deepEqual([...tree.children], [...small.pieces.map(({ child }) => child)]);
  assert.equal(tree.triangles[0], 128);
  assert.deepEqual(
    [...tree.pictures.sides],
    PICTURES.map(({ side }) => side),
  );
  assert.throws(() => readTree(new ArrayBuffer(64)));
});

test("a piece is unpacked to what was packed", () => {
  for (const [number, sketch] of small.pieces.entries()) {
    const { vertices, indices, frame, runs } = unpack(number);
    const view = new DataView(vertices.buffer);
    const wanted = trianglesOf(sketch).flatMap(({ corners }) => corners);
    assert.equal(indices.length, wanted.length);
    const step = frame[3];
    wanted.forEach(({ place, picture, onPicture }, i) => {
      const at = indices[i] * 16;
      const numbers = Array.from({ length: 6 }, (_, k) => view.getUint16(at + k * 2, true));
      assert.deepEqual(numbers.slice(0, 3), place);
      assert.equal(numbers[3], picture === 0xffff ? PICTURES.length : picture);
      assert.deepEqual(numbers.slice(4), onPicture);
    });
    assert.deepEqual([frame[0] * step, frame[2] * step], sketch.low);

    // each run has one picture and one look, and together they have all triangles
    const lengths = [...runs].filter((_, i) => i % 4 === 3);
    assert.equal(lengths.length, 5);
    assert.equal(
      lengths.reduce((sum, length) => sum + length, 0),
      indices.length,
    );
  }
});

test("a piece says how many metres a picture covers on it, and where", () => {
  const { spans, runs, boxes } = unpack(0);
  // the solid triangles with the first picture are in every row and at both ends
  assert.deepEqual([boxes[0], boxes[2], boxes[3], boxes[5]], [-32, -32, 32, 32]);
  assert.ok(boxes[1] >= 2 && boxes[4] <= 6);
  // each square of 8 m has the whole picture, on ground that is a little steeper than flat
  spans.forEach((span, run) => {
    assert.ok(span >= 8 && span < 9, `run ${runs[run * 4]}: ${span}`);
  });
});

test("light is encoded as a screen wants it", () => {
  const { vertices } = unpack(0);
  assert.deepEqual([...vertices.subarray(12, 15)], [168, 202, 229]);
});

test("wishes are one number for a piece or a level of a picture", () => {
  assert.deepEqual(readWish(4711), { piece: 4711 });
  assert.deepEqual(readWish(pictureWish(300, 4)), { picture: 300, level: 4 });
});

const partAt = (from: number, to: number, file = "one"): Part => ({ wish: from, file, from, to });

test("neighbours come in one request, and what is far away in another", () => {
  const near = [partAt(100_000, 110_000), partAt(90_000, 99_000), partAt(112_000, 120_000)];
  const others = [partAt(900_000, 910_000), partAt(100_500, 101_000, "other")];
  const load = nextLoad([near[0], ...others, near[1], near[2]]);
  assert.deepEqual([load?.from, load?.to], [90_000, 120_000]);
  assert.deepEqual(load?.parts, [near[1], near[0], near[2]]);
  assert.equal(nextLoad([]), undefined);
});

test("a request does not get too large", () => {
  const many = Array.from({ length: 100 }, (_, i) => partAt(i * 10_000, (i + 1) * 10_000));
  const load = nextLoad([many[50], ...many.filter((_, i) => i !== 50)]);
  assert.ok(load && load.to - load.from <= 256 << 10);
  assert.ok(load && load.to - load.from > 200 << 10);
  assert.ok(load?.parts.includes(many[50]));
});

test("parts are handed over from an answer, whether the server knows ranges or not", async (t) => {
  const whole = noise(300_000, 11);
  let knowsRanges = true;
  const server = createServer((request, response) => {
    const [, from, to] = /bytes=(\d+)-(\d+)/.exec(request.headers.range ?? "") ?? [];
    if (request.url === "/missing") {
      response.writeHead(404).end();
    } else if (request.url === "/short") {
      response.writeHead(206).end(whole.subarray(0, 100));
    } else if (knowsRanges) {
      response.writeHead(206).end(whole.subarray(Number(from), Number(to) + 1));
    } else {
      response.writeHead(200).end(whole);
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const folder = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  const parts = [partAt(150_000, 150_010), partAt(150_020, 210_000), partAt(210_000, 211_000)];
  const load = { file: "one", from: 150_000, to: 211_000, parts };
  const buffers = createBuffers();

  for (const isKnown of [true, false]) {
    knowsRanges = isKnown;
    const got = new Map<number, Uint8Array>();
    let count = 0;
    await fetchLoad(folder, load, {
      buffers,
      onPart: ({ wish }, bytes) => got.set(wish, bytes.slice()),
      onBytes: (more) => {
        count += more;
      },
    });
    assert.equal(count, 61_000);
    for (const { from, to } of parts) {
      assert.deepEqual(got.get(from), whole.slice(from, to));
    }
  }

  const receiver = { buffers, onPart: () => undefined };
  await assert.rejects(
    fetchLoad(folder, { ...load, file: "missing" }, receiver),
    (error) => error instanceof LoadError && error.status === 404,
  );
  await assert.rejects(fetchLoad(folder, { ...load, file: "short" }, receiver), LoadError);
});

test("only one request at a time for a file goes through the browser's cache", async (t) => {
  const asked: string[] = [];
  const server = createServer((request, response) => {
    const isRound = request.headers["cache-control"] === "no-cache";
    asked.push(`${request.url} ${isRound ? "round" : "through"}`);
    setTimeout(() => response.writeHead(206).end(new Uint8Array(100)), 20);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const folder = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  const receiver = { buffers: createBuffers(), onPart: () => undefined };
  const fetchOne = (file: string) =>
    fetchLoad(folder, { file, from: 0, to: 100, parts: [partAt(0, 100, file)] }, receiver);

  await Promise.all(["one", "one", "two"].map(fetchOne));
  assert.deepEqual(asked.sort(), ["/one round", "/one through", "/two through"]);
  asked.length = 0;
  await fetchOne("one");
  assert.deepEqual(asked, ["/one through"]);
});

test("a buffer that comes back is used again, and only for the same size", () => {
  const buffers = createBuffers();
  const buffer = buffers.take(100);
  buffers.giveBack(buffer);
  assert.notEqual(buffers.take(200), buffer);
  assert.equal(buffers.take(100), buffer);
  assert.notEqual(buffers.take(100), buffer);
});

test("blocks become plain colours", () => {
  // red and blue, and the two between them, each for one row
  const [red, blue] = [
    [0x00, 0xf8],
    [0x1f, 0x00],
  ];
  const rows = [0b00000000, 0b01010101, 0b10101010, 0b11111111];
  const out = new Uint8Array(plainBytes(4));
  plainColors(Uint8Array.of(...red, ...blue, ...rows), { side: 4, hasAlpha: false }, out);
  const colorOf = (pixel: number) => [...out.subarray(pixel * 4, pixel * 4 + 4)];
  assert.deepEqual(colorOf(0), [255, 0, 0, 255]);
  assert.deepEqual(colorOf(4), [0, 0, 255, 255]);
  assert.deepEqual(colorOf(8), [170, 0, 85, 255]);
  assert.deepEqual(colorOf(12), [85, 0, 170, 255]);

  // the first pixel has the first alpha, the second one the other, and the third one of those between
  const alphas = [240, 16, 0b10001000, 0, 0, 0, 0, 0];
  const colors = [...red, ...blue, ...rows];
  plainColors(Uint8Array.of(...alphas, ...colors), { side: 4, hasAlpha: true }, out);
  assert.deepEqual([out[3], out[7], out[11]], [240, 16, 208]);
});

test("the small levels of all pictures go to the card in one piece, with a white one", () => {
  const bytes = new Uint8Array(tailsBytes(tree.pictures));
  inflateInto(fileOf("bc.bin").subarray(0, tails.bc), bytes);
  const file = tailFileOf(bytes, tree.pictures);
  assert.deepEqual(
    tailLevels(file, 1, true).map(({ length }) => length),
    [32, 16, 8, 4].map((side) => levelBytes(side, true)),
  );

  const [solid, clear] = tailsOf(file, tree.pictures, { blocks: "bc", most: 256 });
  assert.deepEqual(solid.pictures, [0, 2, 3, plainPicture(tree.pictures)]);
  assert.deepEqual(clear.pictures, [1]);
  assert.equal(solid.levels[0].length, 4 * levelBytes(32, false));
  assert.deepEqual([...solid.levels[0].subarray(0, 4)], [0x00, 0xf8, 0, 0]);
  assert.deepEqual([...solid.levels[0].subarray(-8)], [255, 255, 255, 255, 0, 0, 0, 0]);

  const plain = tailsOf(file, tree.pictures, { blocks: "plain", most: 3 });
  assert.deepEqual(
    plain.map(({ pictures }) => pictures.length),
    [3, 1, 1],
  );
  assert.deepEqual([...plain[1].levels[3].subarray(0, 4)], [255, 255, 255, 255]);
});

test("the large levels of a picture lie one after the other", () => {
  const offsets = levelsOf(levels.bc, 0, 2);
  assert.equal(offsets.length, 4);
  const largest = new Uint8Array(levelBytes(256, false));
  inflateInto(fileOf("bc.bin").subarray(offsets[2], offsets[3]), largest);
  assert.deepEqual([...largest.subarray(0, 2)], [0x00, 0xf8]);

  const level = { side: 256, hasAlpha: false };
  const room = new ArrayBuffer(roomForLevels("bc", level));
  assert.deepEqual(
    levelsIn(room, "bc", level).map(({ length }) => length),
    [256, 128, 64, 32, 16, 8, 4].map((side) => levelBytes(side, false)),
  );
});

test("the floors of a square lie next to each other, from the highest down", () => {
  const { levels: floors, views } = readWalk(fileOf("walk.bin"), tree.groups.length);
  assert.deepEqual([...floors.starts.subarray(0, 3)], [0, 2, 3]);
  assert.equal(floors.starts.at(-1), 16 * 16 + 1);
  assert.equal(floors.lowest, 1);
  assert.deepEqual([...floors.heights.subarray(0, 3)], [500, 0, 0]);
  assert.equal(views.cells[0], 1);
  assert.equal(views.sets[0], 0xffffffff);
  assert.equal(views.sets[Math.ceil(tree.groups.length / 32)], 1);
});

test("one stands on the floor under the feet, and on a step", () => {
  const { levels: floors } = readWalk(fileOf("walk.bin"), tree.groups.length);
  const { under, closest, usual, view } = floorsOf(floors);
  assert.equal(under(0, 0, 1), 1);
  // the floor above is five metres higher: too high for a step, but not from above
  assert.equal(under(-31, -31, 1), 1);
  assert.equal(under(-31, -31, 5.5), 6);
  assert.equal(closest(-31, -31, 4), 6);
  assert.equal(usual, 1);
  assert.equal(under(0, 0, -3), undefined);
  assert.equal(under(100, 0, 1), undefined);
  // a wall at the first corner is in the way of who looks there, along -x
  const alongX = Math.PI / 2;
  assert.ok(view([-10, 2, -30], alongX, 40) < 20);
  assert.equal(view([10, 2, 10], alongX, 40), 40);
});
