// The versions that changed a number: how they are called, found and counted.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { PatchNumbers } from "../../src/extensions/agents/state/number-files.ts";
import {
  patchAt,
  patchesBeside,
  patchesWith,
  patchGroups,
  patchLabel,
} from "../../src/extensions/agents/state/patches.ts";

Object.assign(globalThis, { window: { CD: { lang: "en", disabledExtensions: {} } } });
const { changesIn } = await import("../../src/lib/match-numbers.ts");

const patch = (version: string, own: object = {}) =>
  ({ version, between: null, agents: [], weapons: [], rules: [], ...own }) as PatchNumbers;

const NEW_GUN = patch("12.00.00.4183428", {
  weapons: [{ id: "compact", name: "Bandit", what: "new", changes: [] }],
});
const SMOKES = patch("11.08.00.3890000", {
  agents: [
    { id: "sarge", name: "Brimstone", what: "changed", changes: [{ ability: "Sky Smoke" }, {}] },
  ],
  rules: [{ of: "rush" }],
});
const OLD = patch("01.09.00.0490000", { rules: [{ of: null }] });
const ALL = [NEW_GUN, SMOKES, OLD];

const nameOf = (id: string) => (id === "rush" ? "Spike Rush" : undefined);

test("a version is called what players call it", () => {
  assert.equal(patchLabel("13.06.00.5590001"), "13.06");
  assert.equal(patchLabel("01.07.00.0470745"), "1.07");
  assert.equal(patchLabel("release"), "release");
});

test("the versions are found by what they changed, and by their own name", () => {
  assert.deepEqual(patchesWith(ALL, "bandit", nameOf), [NEW_GUN]);
  assert.deepEqual(patchesWith(ALL, " sky smo", nameOf), [SMOKES]);
  assert.deepEqual(patchesWith(ALL, "spike rush", nameOf), [SMOKES]);
  assert.deepEqual(patchesWith(ALL, "1.09", nameOf), [OLD]);
  assert.deepEqual(patchesWith(ALL, "nothing like it", nameOf), []);
});

test("the versions of a year stand together, the newest first", () => {
  const newer = patch("12.10.00.1");
  assert.deepEqual(
    patchGroups([newer, ...ALL]).map(({ id, patches }) => [id, patches.length]),
    [
      ["12", 2],
      ["11", 1],
      ["1", 1],
    ],
  );
});

test("a version is at its full number and at the short one", () => {
  assert.equal(patchAt(ALL, "11.08.00.3890000"), SMOKES);
  assert.equal(patchAt(ALL, "11.08"), SMOKES);
  assert.equal(patchAt(ALL, "1.09"), OLD);
  assert.equal(patchAt(ALL, "9.99"), undefined);
});

test("the ends have a neighbour on one side only", () => {
  assert.deepEqual(patchesBeside(ALL, SMOKES), { newer: NEW_GUN, older: OLD });
  assert.deepEqual(patchesBeside(ALL, NEW_GUN), { newer: undefined, older: SMOKES });
});

test("something new counts as one change", () => {
  assert.deepEqual(ALL.map(changesIn), [1, 3, 1]);
});
