// A map that is one .glb file, as the program that cuts it into tiles reads it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readGlb } from "../../src/lib/scene/glb-reader.ts";
import { measureFloors } from "../../src/workers/world/floors.ts";
import { readScene } from "../../src/workers/world/scene.ts";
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

test("the floors are measured, one for each height that one can stand on", () => {
  const area = { low: [-12, -5, -12], high: [12, 20, 12] };
  const { low, cell, squares, first, heights, nexts } = measureFloors(file, things, area);
  const floorsAt = (x: number, z: number) => {
    const across = Math.floor((x - low[0]) / cell);
    const deep = Math.floor((z - low[2]) / cell);
    const found: number[] = [];
    for (let floor = first[deep * squares[0] + across]; floor > 0; floor = nexts[floor]) {
      found.push(Math.round(heights[floor] * 10) / 10);
    }
    return found.sort((one, other) => one - other);
  };
  assert.deepEqual(floorsAt(0, 0), [0]);
  // the statue's plate is a metre above the ground
  assert.deepEqual(floorsAt(5, 0), [0, 1]);
});
