// Where the vertices of a mesh go when it grows. A sharp edge has several vertices at one place, each with the
// normal of its own side: they have to go the same way, or the line around the model has gaps there.
import type { Mesh } from "../../../lib/character/skn.ts";

/** a direction for every vertex: the normals of all that are at its place together, as long as they are many */
export function outwardOf({ positions, normals }: Pick<Mesh, "positions" | "normals">) {
  const firsts = firstsOf(positions);
  const sums = new Float32Array(positions.length);
  for (let i = 0; i < normals.length; i += 1) {
    sums[firsts[Math.floor(i / 3)] * 3 + (i % 3)] += normals[i];
  }

  const outward = new Float32Array(positions.length);
  for (const [vertex, first] of firsts.entries()) {
    const sum = sums.subarray(first * 3, first * 3 + 3);
    // the two sides of a leaf go apart
    const isLeaf = Math.hypot(...sum) < 0.1;
    outward.set(isLeaf ? normals.subarray(vertex * 3, vertex * 3 + 3) : sum, vertex * 3);
  }
  return outward;
}

/** for every vertex the first one at the same place */
function firstsOf(positions: Float32Array) {
  const count = positions.length / 3;
  const bits = new Uint32Array(positions.buffer, positions.byteOffset, positions.length);
  // a table of vertices by a number made of their place, with twice the room they need
  const size = 2 ** Math.ceil(Math.log2(count * 2 + 1));
  const table = new Int32Array(size).fill(-1);
  const firsts = new Uint32Array(count);
  const isSame = (one: number, other: number) =>
    bits[one * 3] === bits[other * 3] &&
    bits[one * 3 + 1] === bits[other * 3 + 1] &&
    bits[one * 3 + 2] === bits[other * 3 + 2];

  for (let vertex = 0; vertex < count; vertex += 1) {
    const mixed =
      Math.imul(bits[vertex * 3], 73856093) ^
      Math.imul(bits[vertex * 3 + 1], 19349663) ^
      Math.imul(bits[vertex * 3 + 2], 83492791);
    let slot = (mixed ^ (mixed >>> 15)) & (size - 1);
    while (table[slot] >= 0 && !isSame(table[slot], vertex)) {
      slot = (slot + 1) & (size - 1);
    }
    if (table[slot] < 0) {
      table[slot] = vertex;
    }
    firsts[vertex] = table[slot];
  }
  return firsts;
}
