// How many triangles the shorter lists of a model get.
import assert from "node:assert/strict";
import { test } from "node:test";
import { countsFor } from "../../src/extensions/model/state/lists.ts";
import type { MeshPart } from "../../src/lib/character/skn.ts";

const part = (triangles: number): MeshPart => ({
  name: "body",
  firstIndex: 0,
  indexCount: triangles * 3,
});
const meshOf = (triangles: number) => ({ indices: new Uint32Array(triangles * 3) });

test("a small model needs no shorter lists", () => {
  assert.deepEqual(countsFor(meshOf(3500), [part(3500)]), []);
});

test("one that has few triangles itself may lose about half, and a rich one keeps enough for its face", () => {
  const [poor] = countsFor(meshOf(5000), [part(5000)]);
  assert.ok(poor < 4000);
  const rich = countsFor(meshOf(24_000), [part(24_000)]);
  assert.ok(Math.min(...rich) > 4000);
});

test("a large one gets several, each much shorter than the one before", () => {
  const counts = countsFor(meshOf(24_000), [part(24_000)]);
  assert.ok(counts.length > 1);
  counts.reduce((before, count) => {
    assert.ok(count < before * 0.8);
    return count;
  }, 24_000);
});

test("parts that do not show get their share beside those that do", () => {
  const [all] = countsFor(meshOf(48_000), [part(24_000)]);
  const [shown] = countsFor(meshOf(24_000), [part(24_000)]);
  assert.equal(all, shown * 2);
});
