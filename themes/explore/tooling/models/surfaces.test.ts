// What the parts of a model look like in each of its colours, the paints that stand for a colour, and where the
// line around a model goes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { outwardOf } from "../../src/extensions/models/state/contours.ts";
import { type GltfPrimitive, readGlb } from "../../src/extensions/models/state/glb.ts";
import { mostOf } from "../../src/extensions/models/state/paints.ts";
import { surfacesOf } from "../../src/extensions/models/state/surface.ts";
import { smallGlb } from "./small-glb.ts";

const file = readGlb(
  smallGlb(
    {
      materials: [
        { pbrMetallicRoughness: { baseColorTexture: { index: 1 }, metallicFactor: 0 } },
        {
          pbrMetallicRoughness: { baseColorTexture: { index: 0 } },
          emissiveFactor: [1, 0.5, 0],
          extensions: { KHR_materials_emissive_strength: { emissiveStrength: 8 } },
        },
        { alphaMode: "BLEND", doubleSided: true, extensions: { KHR_materials_unlit: {} } },
      ],
      textures: [{ source: 1 }, { source: 0 }],
      extensions: { KHR_materials_variants: { variants: [{ name: "red" }, { name: "blue" }] } },
    },
    [],
    [Uint8Array.of(1), Uint8Array.of(2)],
  ),
);

const primitives = new Map<string, GltfPrimitive>([
  [
    "barrel",
    {
      attributes: {},
      indices: 0,
      material: 0,
      extensions: {
        KHR_materials_variants: {
          mappings: [
            { material: 0, variants: [0] },
            { material: 1, variants: [1] },
          ],
        },
      },
    },
  ],
  ["glass", { attributes: {}, indices: 0, material: 2 }],
]);

test("a part has the surface of its colour", () => {
  const red = surfacesOf(file, primitives, "red").get("barrel");
  assert.equal(red?.pictures.colour, 0);
  assert.equal(red?.metal, 0);
  assert.deepEqual(red?.glow, [0, 0, 0]);

  const blue = surfacesOf(file, primitives, "blue").get("barrel");
  assert.equal(blue?.pictures.colour, 1);
  assert.deepEqual(blue?.glow, [8, 4, 0]);
  assert.equal(blue?.look, "solid");
  assert.equal(blue?.isOneSided, true);
});

test("a part that is the same in all colours stays, and an unknown colour is the first", () => {
  const glass = surfacesOf(file, primitives, "blue").get("glass");
  assert.equal(glass?.look, "clear");
  assert.equal(glass?.isPainted, true);
  assert.equal(glass?.isOneSided, false);
  assert.deepEqual(
    surfacesOf(file, primitives, "green").get("barrel"),
    surfacesOf(file, primitives, "red").get("barrel"),
  );
});

test("the paints that say most about a colour come first", () => {
  const grey = [120, 120, 120] as [number, number, number];
  const red = [220, 20, 20] as [number, number, number];
  const darkRed = [200, 10, 10] as [number, number, number];
  const speck = [0, 0, 255] as [number, number, number];
  const paints = mostOf([grey, red, darkRed, speck], [10, 6, 6, 0.1]);
  // two reds are one paint, and a speck is none
  assert.deepEqual(paints, [[210, 15, 15], grey]);
});

test("the sides of an edge go the same way, and those of a leaf apart", () => {
  const edge = outwardOf({
    positions: Float32Array.of(1, 2, 3, 1, 2, 3, 0, 0, 0),
    normals: Float32Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1),
  });
  assert.deepEqual([...edge], [1, 1, 0, 1, 1, 0, 0, 0, 1]);

  const leaf = outwardOf({
    positions: Float32Array.of(1, 2, 3, 1, 2, 3),
    normals: Float32Array.of(0, 0, 1, 0, 0, -1),
  });
  assert.deepEqual([...leaf], [0, 0, 1, 0, 0, -1]);
});
