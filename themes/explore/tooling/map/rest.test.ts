// When the camera over a map counts as resting, and what the governor learns on its way (src/lib/tiles/rest.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { IDENTITY } from "../../src/lib/scene/matrix.ts";
import { createRest } from "../../src/lib/tiles/rest.ts";
import { createGovernor } from "../../src/lib/viewer/governor.ts";

const seenFrom = (x: number) => IDENTITY.map((value, i) => (i === 12 ? x : value));
const LIMITS = {
  least: { triangles: 10_000, density: 0.5 },
  most: { triangles: 100_000, density: 2 },
};

test("a camera rests a moment after it has stopped", () => {
  const rest = createRest();
  rest.watch(seenFrom(1), 1000);
  assert.equal(rest.watch(seenFrom(2), 1016).isMoving, true);
  assert.equal(rest.watch(seenFrom(2), 1032).isMoving, true);
  assert.equal(rest.watch(seenFrom(2), 1100).isMoving, true);
  assert.deepEqual(rest.watch(seenFrom(2), 1120), { hasMoved: false, isMoving: false, took: 0 });
  // what was between the two is no slow picture
  assert.deepEqual(rest.watch(seenFrom(3), 9000), {
    hasMoved: true,
    isMoving: true,
    took: undefined,
  });
});

test("on a slow machine a finger that waits for one picture is still on its way", () => {
  const rest = createRest();
  const governor = createGovernor(LIMITS, 0.5);
  let now = 1000;
  for (let i = 0; i < 6; i += 1) {
    // the finger has moved, then it has not, and the picture that costs something is followed by one that does not
    for (const wait of [1300, 16]) {
      const { isMoving, took } = rest.watch(seenFrom(i), now);
      assert.equal(isMoving, true);
      if (took) {
        governor.watch(took, now);
      }
      now += wait;
    }
  }
  assert.deepEqual(governor.effort(), LIMITS.least);
});

test("a finger that waits for a moment makes no picture slow", () => {
  const rest = createRest();
  const seen = [1, 2, 2, 2, 2, 3];
  const took = seen.map((x, i) => rest.watch(seenFrom(x), 1000 + i * 16).took);
  assert.deepEqual(took, [undefined, 16, 0, 0, 0, 16]);
});

test("a map that opens is new, even when the camera is where it was", () => {
  const rest = createRest();
  rest.watch(seenFrom(1), 1000);
  rest.clear();
  assert.equal(rest.watch(seenFrom(1), 1016).hasMoved, true);
});
