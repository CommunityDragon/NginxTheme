// How a light model is read and what is drawn of it, with a small one that is written for these tests.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createDetail, NONE, placesOf } from "../../src/lib/light-model/detail.ts";
import type { LightModel, LightPart } from "../../src/lib/light-model/protocol.ts";
import { IDENTITY } from "../../src/lib/scene/matrix.ts";
import { viewFrom } from "../../src/lib/scene/view.ts";
import { stackBytes, stacksFor } from "../../src/lib/tiles/stacks.ts";
import { createPace } from "../../src/lib/viewer/pace.ts";
import { readModel, unpackClip, unpackShape } from "../../src/workers/light-model/model-file.ts";
import { LISTS, MOTION, makeSmallModel, partOf } from "./light-file.ts";

const small = makeSmallModel();
const bytesOf = (name: string) => Uint8Array.from(small.files.get(name) ?? []);
const { model, first } = readModel(bytesOf("model.bin").buffer);

/** a picture of the point 0 from so far away; an error of a pixel shows */
const wantedFrom = (distance: number, triangles = 1_000_000) => ({
  view: viewFrom({ target: [0, 0, 0], turn: 0, tilt: 0, distance, angle: 1, aspect: 1 }),
  ...{ high: 1000, error: 1, triangles },
});

function detailOf(parts: LightPart[], joints: LightModel["joints"] = []) {
  const { model: sketch } = makeSmallModel({ parts, joints });
  return createDetail(sketch, placesOf(sketch));
}

const standAt = (x: number, size = 1) => {
  const matrix = [...IDENTITY].map((value, i) => (i < 12 ? value * size : value));
  matrix[12] = x;
  return matrix;
};

const everything = () => true;

test("the table of a light model comes out as it went in", () => {
  const { rests, table, ...own } = model;
  assert.deepEqual(own, JSON.parse(JSON.stringify(small.model)));
  assert.deepEqual([...table.sides], [1024]);
  assert.deepEqual([...rests.subarray(26, 36)], [0, 0, 0, 0, 0, 0, 1, 1, 1, 1]);
});

test("a file that is no light model of this format is told apart", () => {
  const cut = bytesOf("model.bin").slice(0, -1);
  const page = new TextEncoder().encode("<html>not found</html>");
  const newer = makeSmallModel({ format: 99 }).files.get("model.bin") ?? [];
  for (const bytes of [new Uint8Array(3), cut, page, Uint8Array.from(newer)]) {
    assert.throws(() => readModel(bytes.buffer), /light model/);
  }
});

test("a list brings the vertices that no shorter one has, and may use all of them", () => {
  const packed = [first, bytesOf("shape.1.bin")];
  packed.forEach((bytes, list) => {
    const shape = unpackShape(model, list, bytes);
    assert.deepEqual([...shape.vertices], [...LISTS[list].vertices]);
    assert.deepEqual([...shape.indices], LISTS[list].indices);
  });
});

test("a motion has frames for what changes, one for what does not, and nothing for a joint at rest", () => {
  const [root, top] = unpackClip(model, model.clips[0], bytesOf("clips.1.bin"));
  assert.equal(root, undefined);
  assert.deepEqual([...(top?.translations ?? [])], MOTION.translations);
  assert.deepEqual([...(top?.rotations ?? [])], MOTION.rotations);
  assert.deepEqual([...(top?.scales ?? [])], MOTION.scales);
});

test("a part gets its shortest list far away, and all its triangles close up", () => {
  const detail = detailOf([partOf([30, 300, 3000])]);
  const listFrom = (distance: number) => {
    detail.choose(everything, wantedFrom(distance));
    return detail.lists[0];
  };
  assert.equal(listFrom(500), 0);
  assert.equal(listFrom(50), 1);
  assert.equal(listFrom(3), 2);
});

test("with few triangles to spend, what is off by most gets them", () => {
  const copies = [standAt(-1), standAt(1, 0.5), standAt(0, 0.01), standAt(500)];
  const detail = detailOf([partOf([30, 300], copies)]);
  detail.choose(everything, wantedFrom(8));
  assert.deepEqual([...detail.lists], [1, 1, 0, NONE]);
  // the large one takes what there is, and nothing is left for the speck
  detail.choose(everything, wantedFrom(8, 115));
  assert.deepEqual([...detail.lists], [1, 0, NONE, NONE]);
});

test("a part that is hidden is not drawn, and one that joints move never counts as out of sight", () => {
  const joints = [{ name: "root", parent: -1 }];
  const aside = { ...partOf([30, 300]), box: [99, 0, 0, 100, 1, 1] };
  const detail = detailOf([aside, partOf([30, 300])], joints);
  detail.choose((part) => part === 0, wantedFrom(8));
  assert.notEqual(detail.lists[0], NONE);
  assert.equal(detail.lists[1], NONE);
});

test("a place that is seen as in a mirror is known, and an error counts by how large it stands there", () => {
  const mirrored = standAt(0, 3).map((value, i) => (i < 4 ? -value : value));
  const places = placesOf(makeSmallModel({ parts: [partOf([30], [mirrored, standAt(2)])] }).model);
  assert.deepEqual(
    places.map(({ isMirrored, scale }) => [isMirrored, scale]),
    [
      [true, 3],
      [false, 1],
    ],
  );
  assert.deepEqual(places[1].low, [1.5, -0.5, -0.5]);
});

test("pictures larger than the blocks get places for plain colours, within the same memory", () => {
  const sides = Uint16Array.from({ length: 8 }, () => 1024);
  const pictures = { sides, hasAlpha: new Uint8Array(8), cuts: new Uint8Array(8) };
  const bytes = 24 << 20;
  const shares = { 64: 0.05, 128: 0.05, 256: 0.1, 512: 0.3, 1024: 0.5 };
  const stacks = stacksFor(pictures, {
    ...{ bytes, shares, isUnpacked: false, layers: 256 },
    plainAbove: 256,
  });
  assert.deepEqual(
    stacks.map(({ side, isPlain = false }) => [side, isPlain]),
    [
      [1024, true],
      [512, true],
      [256, false],
      [128, false],
      [64, false],
    ],
  );
  const taken = stacks.reduce(
    (sum, { side, count, isPlain }) => sum + count * stackBytes(side, false, isPlain ?? false),
    0,
  );
  assert.ok(taken <= bytes);
});

test("without a card a light model moves with few triangles, and stands still with many", () => {
  Object.assign(globalThis, { devicePixelRatio: 3 });
  const pace = createPace({ isSoftware: true, isLight: true, isLeast: false });
  let now = 0;
  const after = (time: number, isMoving: boolean) => {
    now += time;
    return pace.effort(isMoving, now);
  };
  const begin = after(0, true);
  let slow = begin;
  for (let picture = 0; picture < 100; picture += 1) {
    slow = after(200, true);
  }
  const still = after(200, false);
  assert.ok(slow.triangles < begin.triangles && slow.density < begin.density);
  assert.ok(still.triangles > begin.triangles && still.density > begin.density);
});

test("a model that was too much for a device comes back with less of everything", () => {
  Object.assign(globalThis, { devicePixelRatio: 3 });
  for (const isSoftware of [true, false]) {
    for (const isLight of [true, false]) {
      const usual = createPace({ isSoftware, isLight, isLeast: false });
      const least = createPace({ isSoftware, isLight, isLeast: true });
      for (const isMoving of [true, false]) {
        const [before, after] = [usual, least].map((pace) => pace.effort(isMoving, 0));
        assert.ok(after.density <= 1 && after.density <= before.density);
        assert.ok(after.triangles <= before.triangles);
      }
    }
  }
});
