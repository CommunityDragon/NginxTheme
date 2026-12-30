// How a mesh gets fewer triangles without losing its shape or what it wears.
import assert from "node:assert/strict";
import { test } from "node:test";
import { foldEdges } from "../../src/lib/character/folding.ts";
import { shorten, shorterLists } from "../../src/lib/character/shorter.ts";
import type { Mesh } from "../../src/lib/character/skn.ts";

const SQUARES = 16;

/** a mesh of these triangles, whose corners each have a place and a spot in the picture */
function meshOf(corners: { position: number[]; worn: number[] }[], indices: number[]): Mesh {
  return {
    parts: [{ name: "all", firstIndex: 0, indexCount: indices.length }],
    indices: Uint32Array.from(indices),
    positions: Float32Array.from(corners.flatMap(({ position }) => position)),
    normals: Float32Array.from(corners.flatMap(() => [0, 1, 0])),
    uvs: Float32Array.from(corners.flatMap(({ worn }) => worn)),
    influences: new Uint16Array(corners.length * 4),
    weights: new Float32Array(corners.length * 4),
  };
}

/** Flat ground of 2 by 1 squares in two halves, which wear two other pieces of the picture. `hill` is how high the ground
 *  is somewhere */
function ground(hill: (x: number, z: number) => number) {
  const corners: { position: number[]; worn: number[] }[] = [];
  const indices: number[] = [];
  for (const half of [0, 1]) {
    const first = corners.length;
    for (let row = 0; row <= SQUARES; row += 1) {
      for (let column = 0; column <= SQUARES; column += 1) {
        const [x, z] = [half + column / SQUARES, row / SQUARES];
        corners.push({ position: [x, hill(x, z), z], worn: wornAt(half, x, z) });
      }
    }
    for (let square = 0; square < SQUARES * SQUARES; square += 1) {
      const corner = first + square + Math.floor(square / SQUARES);
      const next = corner + SQUARES + 1;
      indices.push(corner, next, corner + 1, corner + 1, next, next + 1);
    }
  }
  return meshOf(corners, indices);
}

/** the second half lies the other way round in the picture */
const wornAt = (half: number, x: number, z: number) =>
  half === 0 ? [x / 2, z] : [1 - (x - 1) / 2, 1 - z];

/** the triangles that are left, each with its corners' places and spots in the picture */
function trianglesOf({ positions, uvs, indices }: Mesh) {
  const corners = Array.from(indices, (vertex) => ({
    place: [...positions.subarray(vertex * 3, vertex * 3 + 3)],
    worn: [...uvs.subarray(vertex * 2, vertex * 2 + 2)],
  }));
  return Array.from({ length: corners.length / 3 }, (_, i) => corners.slice(i * 3, i * 3 + 3));
}

test("flat ground needs hardly any triangles, and still covers all and wears the same", () => {
  const triangles = trianglesOf(
    shorten(
      ground(() => 0),
      8,
    ),
  );
  assert.ok(triangles.length <= 8, `${triangles.length} triangles`);

  let size = 0;
  for (const triangle of triangles) {
    const [one, two, three] = triangle.map(({ place }) => place);
    const twice = (two[2] - one[2]) * (three[0] - one[0]) - (two[0] - one[0]) * (three[2] - one[2]);
    assert.ok(twice > 0, "a triangle shows its other side");
    size += twice / 2;
    const half = (one[0] + two[0] + three[0]) / 3 < 1 ? 0 : 1;
    for (const { place, worn } of triangle) {
      assert.deepEqual(worn, wornAt(half, place[0], place[2]));
    }
  }
  assert.ok(Math.abs(size - 2) < 1e-6, `it covers ${size}`);
});

test("what sticks out stays, and the ground around it goes", () => {
  const isTop = (x: number, z: number) => x === 0.5 && z === 0.5;
  const short = shorten(
    ground((x, z) => (isTop(x, z) ? 1 : 0)),
    40,
  );
  const heights = trianglesOf(short).flatMap((triangle) => triangle.map(({ place }) => place[1]));
  assert.equal(Math.max(...heights), 1);
  assert.ok(short.indices.length / 3 <= 40);
});

test("the triangles that are left keep their places in the list", () => {
  const whole = ground(() => 0);
  const { corners, isLeft } = foldEdges(whole, 100);
  assert.equal(corners.length, whole.indices.length);
  assert.equal(isLeft.length, whole.indices.length / 3);
  const left = isLeft.reduce((sum, one) => sum + one, 0);
  assert.ok(left <= 100 && left > 50, `${left} triangles`);
});

test("single leaves have no edges to fold, and get fewer all the same", () => {
  const leaves = Array.from({ length: 900 }, (_, i) => {
    const [x, y, z] = [i % 10, Math.floor(i / 10) % 10, Math.floor(i / 100)];
    return [
      { position: [x, y, z], worn: [0, 0] },
      { position: [x + 0.9, y, z], worn: [1, 0] },
      { position: [x, y + 0.9, z], worn: [0, 1] },
    ];
  }).flat();
  const tree = meshOf(
    leaves,
    leaves.map((_, i) => i),
  );
  const count = shorten(tree, 200).indices.length / 3;
  assert.ok(count <= 200 && count > 20, `${count} triangles`);
});

test("a small part keeps its triangles while a large one loses many", () => {
  const whole = ground(() => 0);
  const small = 40 * 3;
  const large = whole.indices.length - small;
  whole.parts = [
    { name: "body", firstIndex: 0, indexCount: large },
    { name: "eye", firstIndex: large, indexCount: small },
  ];
  const { isLeft } = foldEdges(whole, 300);
  const left = isLeft.subarray(large / 3).reduce((sum, one) => sum + one, 0);
  assert.ok(left > small / 3 / 2, `${left} triangles`);
});

test("shorter lists use the vertices the mesh has, and keep its parts in their order", () => {
  const whole = ground((x, z) => Math.sin(x * 9) * Math.cos(z * 7) * 0.2);
  const half = whole.indices.length / 2;
  whole.parts = [
    { name: "left", firstIndex: 0, indexCount: half },
    { name: "right", firstIndex: half, indexCount: half },
  ];
  const lists = [...shorterLists(whole, [600, 200])];
  assert.deepEqual(
    lists.map(({ indices }) => indices.length / 3 <= 600),
    [true, true],
  );
  assert.ok(lists[1].indices.length / 3 <= 200);
  for (const { indices, parts } of lists) {
    assert.deepEqual(
      parts.map(({ name }) => name),
      ["left", "right"],
    );
    assert.equal(parts[1].firstIndex, parts[0].indexCount);
    assert.ok(indices.every((vertex) => vertex < whole.positions.length / 3));
  }
});

test("the two sides of a leaf keep facing their own ways", () => {
  const front = ground((x, z) => Math.sin(x * 5) * Math.cos(z * 4) * 0.1);
  const count = front.positions.length / 3;
  const turned = Array.from(front.indices, (_, i) => front.indices[i + [0, 1, -1][i % 3]] + count);
  const leaf = meshOf(
    [1, -1].flatMap(() =>
      Array.from({ length: count }, (_, i) => ({
        position: [...front.positions.subarray(i * 3, i * 3 + 3)],
        worn: [...front.uvs.subarray(i * 2, i * 2 + 2)],
      })),
    ),
    [...front.indices, ...turned],
  );
  leaf.normals.fill(0);
  leaf.normals.forEach((_, i) => {
    if (i % 3 === 1) {
      leaf.normals[i] = i < count * 3 ? 1 : -1;
    }
  });

  const { corners, isLeft } = foldEdges(leaf, 200);
  const half = front.indices.length;
  corners.forEach((vertex, i) => {
    if (isLeft[Math.floor(i / 3)] === 1) {
      assert.equal(vertex < count, i < half);
    }
  });
});
