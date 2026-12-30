// What of a part can be seen through.
import assert from "node:assert/strict";
import { test } from "node:test";
import { putSolidFirst, squaresOf } from "../../src/lib/character/clearness.ts";
import type { MeshPart } from "../../src/lib/character/skn.ts";

/** a picture of 128 pixels each way that is clear in its right half */
const SIDE = 128;
const pixels = new Uint8ClampedArray(SIDE * SIDE * 4).map((_, i) =>
  i % 4 === 3 && (i >> 2) % SIDE >= SIDE / 2 ? 0 : 255,
);
const squares = squaresOf(pixels, SIDE, SIDE);

/** whether one triangle with these corners in the picture is solid */
function isTriangleSolid(...uvs: number[]) {
  const part = { firstIndex: 0, indexCount: 3 } as MeshPart;
  return putSolidFirst(new Uint32Array([0, 1, 2]), part, new Float32Array(uvs), squares) === 3;
}

test("a triangle is solid when it uses only what is solid of the picture", () => {
  assert.equal(isTriangleSolid(0.1, 0.1, 0.4, 0.1, 0.4, 0.9), true);
  assert.equal(isTriangleSolid(0.6, 0.1, 0.9, 0.1, 0.9, 0.9), false);
  assert.equal(isTriangleSolid(0.1, 0.1, 0.6, 0.1, 0.1, 0.9), false);
});

test("the solid triangles of a part come first, and nothing else changes", () => {
  // corners 0 to 2 are in the solid half, 3 to 5 in the clear one
  const uvs = new Float32Array([0.1, 0.1, 0.4, 0.1, 0.4, 0.9, 0.6, 0.1, 0.9, 0.1, 0.9, 0.9]);
  const indices = new Uint32Array([9, 9, 9, 3, 4, 5, 0, 1, 2, 5, 4, 3, 2, 1, 0, 9, 9, 9]);
  const part = { firstIndex: 3, indexCount: 12 } as MeshPart;
  assert.equal(putSolidFirst(indices, part, uvs, squares), 6);
  assert.deepEqual([...indices], [9, 9, 9, 0, 1, 2, 2, 1, 0, 3, 4, 5, 5, 4, 3, 9, 9, 9]);
});

test("a picture repeats beyond its edges", () => {
  assert.equal(isTriangleSolid(-0.9, 2.1, -0.6, 2.1, -0.6, 2.9), true);
  assert.equal(isTriangleSolid(-0.4, 0.1, -0.1, 0.1, -0.1, 0.9), false);
  assert.equal(isTriangleSolid(0.1, 0.1, 7.4, 0.1, 0.1, 0.9), false);
});

test("alpha that nobody can tell from solid counts as solid", () => {
  const nearly = new Uint8ClampedArray(64 * 64 * 4).fill(250);
  assert.ok(squaresOf(nearly, 64, 64).every((square) => square === 0));
});

test("a picture smaller than the squares it is looked at in is clear all over when it is", () => {
  const blank = new Uint8ClampedArray(4 * 4 * 4);
  assert.ok(squaresOf(blank, 4, 4).every((square) => square === 1));
  // 100 pixels in 64 squares: the first pixel is in one of them, the second in two
  const second = new Uint8ClampedArray(100 * 100 * 4).fill(255);
  second[4 + 3] = 0;
  assert.deepEqual([...squaresOf(second, 100, 100).subarray(0, 3)], [1, 1, 0]);
});
