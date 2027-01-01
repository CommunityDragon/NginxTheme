// The planner's board: what an address and a team code can put on it, and the traits it turns on.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { PlannerData, Unit } from "../../src/workers/tftplan/protocol.ts";

const address = { hash: "" };
Object.assign(globalThis, { location: address });
const { readTeam, teamTraits, unitsOfCode } = await import(
  "../../src/extensions/tftplan/state/team.ts"
);

const LETTERS = [..."ABCDEFGHIJKL"];
const units = LETTERS.map((key, i): Unit => [key, key, 1, i ? ["Mage"] : ["Collab"], "", i + 1]);
const unitsByKey = new Map(units.map((unit) => [unit[0], unit]));
const data: PlannerData = {
  set: "19",
  u: units,
  t: { Collab: ["", [3, 5], [1, 5]], Mage: ["", [2], [1]] },
  groups: {
    Collab: [
      "Collab",
      [
        ["B", "C", "D"],
        ["D", "E", "F", "G"],
      ],
    ],
  },
};
const read = (hash: string) => {
  address.hash = hash;
  return readTeam(unitsByKey);
};
const countOf = (trait: string, hash: string) =>
  teamTraits(read(hash), unitsByKey, data).find(({ name }) => name === trait)?.count;

test("an address puts each unit of the set on the board once, ten at most", () => {
  assert.deepEqual(read("#team=B.A"), { keys: ["B", "A"], group: "" });
  assert.deepEqual(read("#team=B.B.Nobody.A.B").keys, ["B", "A"]);
  assert.deepEqual(read(`#team=A.A.${LETTERS.join(".")}`).keys, LETTERS.slice(0, 10));
  assert.deepEqual(read("").keys, []);
});

test("a code keeps its order and the same rules", () => {
  assert.deepEqual(unitsOfCode([3, 1, 2], unitsByKey), ["C", "A", "B"]);
  assert.deepEqual(unitsOfCode([3, 3, 99, 1], unitsByKey), ["C", "A"]);
});

test("one unit twice in the address does not turn a trait on", () => {
  assert.equal(countOf("Mage", "#team=B.B"), 1);
});

test("a group counts for its trait only when the address names it", () => {
  assert.equal(countOf("Collab", "#team=A.B.C.D"), 1);
  assert.equal(countOf("Collab", "#team=A.B.C.D&group=Collab"), 4);
  // one taken off, and one that is not of the group
  assert.equal(countOf("Collab", "#team=A.B.C&group=Collab"), 3);
  assert.equal(countOf("Collab", "#team=A.B.C.D.H&group=Collab"), 4);
  // units of two groups are never in one match
  assert.equal(countOf("Collab", "#team=B.C.E&group=Collab"), 2);
});

test("a group that the set does not have changes nothing", () => {
  for (const group of ["Mage", "Nobody", "toString"]) {
    assert.equal(countOf("Mage", `#team=A.B&group=${group}`), 1, group);
  }
});
