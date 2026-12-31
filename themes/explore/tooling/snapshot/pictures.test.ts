// Pictures of a model on nothing: their colours, what of the stage they show, which moments, and their names.
import assert from "node:assert/strict";
import { test } from "node:test";
import { nameOfFile } from "../../src/lib/offer-file.ts";
import { IDENTITY } from "../../src/lib/scene/matrix.ts";
import {
  partOf,
  ROOMY,
  STAGE,
  sizeOf,
  timesAsLong,
  viewOf,
  withMargin,
} from "../../src/lib/snapshot/cutout.ts";
import { boxOfSeen, mixInto, toFileColours } from "../../src/lib/snapshot/pixels.ts";
import { timingOf } from "../../src/lib/snapshot/timing.ts";

const pixelsOf = (...colours: number[][]) => Uint8ClampedArray.from(colours.flat());

test("the colours of a file are not weighed by their strength", () => {
  const solid = [10, 20, 30, 255];
  const half = [64, 32, 0, 128];
  const pixels = pixelsOf(solid, half, [0, 0, 0, 0]);
  toFileColours(pixels);
  assert.deepEqual([...pixels], [...solid, 128, 64, 0, 128, 0, 0, 0, 0]);
});

test("light without strength looks on black as it did", () => {
  const light = [100, 50, 0];
  const pixels = pixelsOf([...light, 0]);
  toFileColours(pixels);
  const strength = pixels[3] / 255;
  assert.deepEqual(
    light.map((_, colour) => Math.round(pixels[colour] * strength)),
    light,
  );
});

test("the frame goes round what can be seen, and not round the last glimmer", () => {
  const [empty, seen, glimmer] = [
    [0, 0, 0, 0],
    [0, 0, 90, 0],
    [3, 3, 3, 3],
  ];
  const pixels = pixelsOf(empty, glimmer, empty, empty, empty, seen, empty, empty, empty);
  assert.deepEqual(boxOfSeen(pixels, 3), { left: 2, low: 1, right: 3, high: 2 });
  assert.equal(boxOfSeen(pixelsOf(empty, glimmer), 2), undefined);
});

test("the start of a round is mixed with what comes after its end", () => {
  const pixels = pixelsOf([0, 100, 200, 255]);
  mixInto(pixels, pixelsOf([100, 100, 0, 255]), 0.25);
  assert.deepEqual([...pixels], [25, 100, 150, 255]);
});

test("a picture's longer side has the pixels, on a wide stage too", () => {
  const aspect = 2;
  assert.deepEqual(sizeOf(STAGE, aspect, 512), { width: 512, height: 256 });
  const narrow = { left: -0.1, low: -1, right: 0.1, high: 1 };
  assert.deepEqual(sizeOf(narrow, aspect, 500), { width: 100, height: 500 });
  assert.equal(timesAsLong(ROOMY, STAGE, aspect), 2);
});

test("a cutout has an even margin, but nothing from outside of what may be seen", () => {
  const figure = { left: -0.5, low: -0.99, right: 0.5, high: 0.5 };
  const { left, low, right, high } = withMargin(figure, STAGE, 1, 0.1);
  assert.equal(low, -1);
  assert.deepEqual(
    [left, right, high].map((side) => side.toFixed(3)),
    ["-0.649", "0.649", "0.649"],
  );
});

test("a cutout fills the picture, and the patterns on the canvas stay where they are", () => {
  const cutout = { left: 0, low: 0, right: 0.5, high: 1 };
  const plain = { viewProjection: IDENTITY, right: [1, 0, 0], up: [0, 1, 0], eye: [0, 0, 1] };
  const { viewProjection, piece } = viewOf(plain, cutout, { width: 400, height: 200 });
  const [wide, tall, left, low] = [0, 5, 12, 13].map((at) => viewProjection[at]);
  const shownAt = (x: number, y: number) => [x * wide + left, y * tall + low];
  assert.deepEqual(shownAt(0, 0), [-1, -1]);
  assert.deepEqual(shownAt(0.5, 1), [1, 1]);
  assert.deepEqual(piece, { left: 200, low: 100, high: 200 });
});

test("what is seen in a small picture is found again on the stage", () => {
  const seen = partOf(
    ROOMY,
    { width: 100, height: 100 },
    { left: 25, low: 50, right: 75, high: 100 },
  );
  assert.deepEqual(seen, { left: -1, low: 0, right: 1, high: 2 });
});

test("a moving picture goes round once, as fast as the animation", () => {
  const { count, rate, step, gaps } = timingOf(4, 1, { rate: 30, most: 200 });
  assert.deepEqual([count, rate], [120, 30]);
  assert.equal(Math.round(step * count * 1000), 4000);
  assert.equal(
    gaps.reduce((sum, gap) => sum + gap, 0),
    4000,
  );
});

test("at half the speed it takes twice as long", () => {
  const { count, step } = timingOf(1, 0.5, { rate: 30, most: 200 });
  assert.equal(count, 60);
  assert.equal(Math.round(step * count * 1000), 1000);
});

test("a long animation has fewer pictures a second, and a very long one is cut", () => {
  const long = timingOf(10, 1, { rate: 30, most: 200 });
  assert.deepEqual([long.count, long.rate], [200, 20]);
  const veryLong = timingOf(60, 1, { rate: 30, most: 120 });
  assert.deepEqual([veryLong.count, veryLong.rate], [120, 12]);
  assert.equal(Math.round(veryLong.step * veryLong.count), 10);
});

test("a file is called after what it shows", () => {
  assert.equal(
    nameOfFile(["Spirit Blossom Ahri", undefined, "Dance"]),
    "spirit-blossom-ahri-dance",
  );
  assert.equal(nameOfFile(["Bel'Veth", "K/DA ALL OUT"]), "belveth-k-da-all-out");
  assert.equal(nameOfFile(["灵魂莲华 阿狸"]), "灵魂莲华-阿狸");
  assert.equal(nameOfFile([undefined, "?"]), "model");
});
