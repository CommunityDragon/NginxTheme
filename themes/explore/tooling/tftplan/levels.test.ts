// The planner's trait breakpoints out of the game's effect lists.
import assert from "node:assert/strict";
import { test } from "node:test";
import { traitLevels } from "../../src/workers/tftplan/levels.ts";

const effect = (minUnits: number | null, style: number) => ({ minUnits, style });

test("a plain trait keeps its breakpoints and styles", () => {
  assert.deepEqual(traitLevels([effect(2, 1), effect(4, 3), effect(6, 5)]), {
    units: [2, 4, 6],
    styles: [1, 3, 5],
  });
});

test("a trait with two sides shows each breakpoint once", () => {
  const side = [effect(3, 1), effect(5, 5), effect(5, 6)];
  assert.deepEqual(traitLevels([...side, ...side]), { units: [3, 5], styles: [1, 5] });
});

test("a breakpoint of 0 needs one unit", () => {
  assert.deepEqual(traitLevels([effect(0, 1)]), { units: [1], styles: [1] });
});

test("effects without a unit count are left out", () => {
  assert.deepEqual(traitLevels([effect(null, 1), { style: 2 }]), { units: [], styles: [] });
});
