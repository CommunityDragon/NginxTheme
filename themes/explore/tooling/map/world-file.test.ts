// A map that is one .glb file: read, packed for the graphics card, and picked from for each picture.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createChooser } from "../../src/extensions/map/state/world/choice.ts";
import { floorsOf } from "../../src/extensions/map/state/world/floors.ts";
import { readGlb } from "../../src/lib/scene/glb-reader.ts";
import { viewFrom } from "../../src/lib/scene/view.ts";
import { measureFloors } from "../../src/workers/world/floors.ts";
import { NO_PICTURE, packScene } from "../../src/workers/world/pack.ts";
import { pictureSize } from "../../src/workers/world/picture-size.ts";
import { PLACE_FLOATS, VERTEX_BYTES } from "../../src/workers/world/protocol.ts";
import { readScene } from "../../src/workers/world/scene.ts";
import { bytesOf, stacksOf } from "../../src/workers/world/stacks.ts";
import { floats, indices, shares, smallGlb } from "../models/small-glb.ts";

/** a plate two metres wide, around the middle, in so many triangles */
const plate = (triangles: number) =>
  Array.from({ length: triangles / 2 }, () => [0, 1, 2, 2, 1, 3]).flat();
const CORNERS = [-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1];
const MANY = 400;

const list = (count: number) => ({
  min: [-1, 0, -1],
  max: [1, 0, 1],
  ...floats("VEC3", ...CORNERS),
  count,
});
const primitive = (index: number, material: number) => ({
  attributes: { POSITION: 0, COLOR_0: 1 },
  indices: index,
  material,
});

/** a floor, a statue of many triangles at three places, one of them far behind the map, and a leaf at two */
const file = readGlb(
  smallGlb(
    {
      scenes: [{ nodes: [0, 1, 5] }],
      nodes: [
        { name: "Ground", mesh: 0, scale: [20, 1, 20] },
        { name: "Props", children: [2, 3, 4], translation: [0, 1, 0] },
        { mesh: 1, translation: [5, 0, 0] },
        { mesh: 1, translation: [-5, 0, 0] },
        { mesh: 2, translation: [5, 1, 0] },
        { name: "Bg_Vista_1", children: [6, 7] },
        { mesh: 1, translation: [0, 0, -300] },
        { mesh: 2, translation: [0, 0, -300] },
      ],
      meshes: [
        { primitives: [primitive(2, 0)] },
        { primitives: [primitive(3, 0)] },
        { primitives: [primitive(2, 1)] },
      ],
      materials: [{ name: "stone" }, { name: "leaf", alphaMode: "MASK", alphaCutoff: 0.25 }],
    },
    [
      list(4),
      shares("VEC4", ...Array.from({ length: 16 }, () => 128)),
      indices(...plate(2)),
      indices(...plate(MANY)),
    ],
  ),
);
const things = readScene(file);
const LIMITS = { longest: 1024, room: Number.POSITIVE_INFINITY };
const pack = packScene(file, things, stacksOf(new Map([[NO_PICTURE, [1, 1]]]), LIMITS));

/** from so high over a place, straight down */
const above = (x: number, height: number) =>
  viewFrom({
    target: [x, 0, 0],
    turn: 0,
    tilt: 1.5,
    distance: height,
    angle: 0.6,
    aspect: 1,
    far: 2000,
  });

test("a thing is read once, with all places it stands at", () => {
  assert.deepEqual(
    things.map(({ triangles, places }) => [triangles, places.length]),
    [
      [2, 1],
      [MANY, 3],
      [2, 2],
    ],
  );
  const [, statue] = things;
  assert.deepEqual(
    statue.places.map(({ world, isDistant }) => [...world.slice(12, 15), isDistant]),
    [
      [5, 1, 0, false],
      [-5, 1, 0, false],
      [0, 0, -300, true],
    ],
  );
  assert.deepEqual([things[2].look.look, things[2].look.cut], ["cut", 0.25]);
});

test("what has many triangles and many places is stored once and drawn at each of them", () => {
  assert.deepEqual(
    pack.crowds.map(({ places, indexCount, isDistant }) => [
      places.length / PLACE_FLOATS,
      indexCount,
      isDistant,
    ]),
    [
      [2, MANY * 3, false],
      [1, MANY * 3, true],
    ],
  );
  // three rows of its matrix: the last number of each is where it stands
  const [near] = pack.crowds;
  assert.deepEqual([near.places[3], near.places[7], near.places[11]], [5, 1, 0]);
});

test("what is small is put where it stands, with its neighbours of the same look", () => {
  assert.deepEqual(
    pack.blocks.map(({ look, isDistant, ends }) => [look, isDistant, [...ends]]),
    [
      ["solid", false, [6]],
      ["cut", false, [6]],
      ["cut", true, [6]],
    ],
  );
  const [ground] = pack.blocks;
  const numbers = new Float32Array(pack.vertices.buffer, 0, pack.vertices.length / 4);
  const first = (pack.indices[ground.firstIndex] * VERTEX_BYTES) / 4;
  assert.deepEqual([...numbers.subarray(first, first + 3)], [-20, 0, -20]);
  assert.deepEqual([...pack.vertices.subarray(first * 4 + 20, first * 4 + 24)], [128, 128, 128, 0]);
});

test("only what the camera sees is drawn", () => {
  const choose = createChooser(pack);
  const all = choose(above(0, 60), { smallest: 0, hasDistant: false });
  assert.equal(all.draws.length, 3);
  assert.equal(all.places.length, 2 * PLACE_FLOATS);
  // solid things first, and what has holes after them
  assert.deepEqual(
    all.draws.map(({ lot }) => lot.look),
    ["solid", "solid", "cut"],
  );

  // near the left statue the right one is out of sight, and so is the leaf over it
  const left = choose(above(-5, 6), { smallest: 0, hasDistant: false });
  assert.deepEqual(
    left.draws.map(({ places }) => places?.count),
    [undefined, 1],
  );
  assert.equal(left.places[3], -5);
});

test("what is too small to be seen is left out, and what costs much sooner", () => {
  const choose = createChooser(pack);
  const view = above(0, 60);
  const count = (smallest: number) => choose(view, { smallest, hasDistant: false }).draws.length;
  assert.equal(count(0.01), 3);
  // the statue has as many triangles as a wall, and is no larger than the leaf
  assert.equal(count(0.021), 2);
  assert.equal(count(0.1), 1);
});

test("the scenery far away can be left out", () => {
  const choose = createChooser(pack);
  const ahead = viewFrom({
    ...{ target: [0, 2, 0], turn: 0, tilt: 0, distance: 0, angle: 1, aspect: 1 },
    ...{ near: 0.1, far: 2000 },
  });
  const distant = (hasDistant: boolean) =>
    choose(ahead, { smallest: 0, hasDistant }).draws.filter(({ lot }) => lot.isDistant).length;
  assert.equal(distant(true), 2);
  assert.equal(distant(false), 0);
});

test("one stands on the floor under the feet, and on a step", () => {
  const area = { low: [-12, -5, -12], high: [12, 20, 12] };
  const floors = floorsOf(measureFloors(file, things, area));
  const near = (value: number | undefined, wanted: number) =>
    assert.ok(Math.abs((value ?? Number.NaN) - wanted) < 0.05, `${value} is not ${wanted}`);
  near(floors.under(0, 0, 0), 0);
  // the statue's plate is a metre higher: too high for a step, but not from above
  near(floors.under(5, 0, 0), 0);
  near(floors.under(5, 0, 1.2), 1);
  near(floors.closest(5, 0, 0.8), 1);
  near(floors.usual, 0);
  assert.equal(floors.under(0, 0, -3), undefined);
  assert.equal(floors.under(40, 0, 0), undefined);
});

test("pictures are sorted by their size into stacks", () => {
  const sizes = new Map<number, [number, number]>([
    [0, [64, 64]],
    [1, [512, 256]],
    [2, [2048, 2048]],
    [3, [300, 20]],
  ]);
  const { stacks, slots } = stacksOf(sizes, LIMITS);
  assert.deepEqual(stacks, [
    { side: 256, count: 1 },
    { side: 512, count: 2 },
    { side: 1024, count: 1 },
  ]);
  assert.deepEqual(slots.get(3), { stack: 1, layer: 1 });

  const many = new Map(Array.from({ length: 300 }, (_, i) => [i, [8, 8] as [number, number]]));
  assert.deepEqual(
    stacksOf(many, LIMITS).stacks.map(({ count }) => count),
    [256, 44],
  );
});

test("all pictures get smaller by half until there is room for them", () => {
  const sizes = new Map<number, [number, number]>([
    [0, [64, 64]],
    [1, [512, 256]],
    [2, [1024, 1024]],
  ]);
  const sidesIn = (room: number) =>
    stacksOf(sizes, { longest: 1024, room }).stacks.map(({ side }) => side);
  const all = bytesOf(stacksOf(sizes, LIMITS).stacks);
  assert.deepEqual(sidesIn(all), [256, 512, 1024]);
  assert.deepEqual(sidesIn(all - 1), [128, 256, 512]);
  assert.deepEqual(sidesIn(all / 16), [64, 128, 256]);
  // nothing is left of a picture that is made smaller again and again
  assert.deepEqual(sidesIn(1), [32, 64, 128]);
});

test("the size of a picture is read from its first bytes", () => {
  const png = [0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 1, 0];
  assert.deepEqual(pictureSize(Uint8Array.from(png)), [512, 256]);
  // a segment that says nothing about it comes first
  const jpeg = [
    ...[0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2],
    ...[0xff, 0xc0, 0, 11, 8, 0, 128, 1, 0, 1, 0, 0, 0],
  ];
  assert.deepEqual(pictureSize(Uint8Array.from(jpeg)), [256, 128]);
  assert.throws(() => pictureSize(new Uint8Array(24)));
});
