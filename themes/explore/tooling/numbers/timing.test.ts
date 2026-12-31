// How long an ability takes and how fast it flies (src/extensions/numbers/state/timing.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ability, Missile } from "../../src/extensions/numbers/state/files.ts";
import { flightsOf, isCast, widthOf } from "../../src/extensions/numbers/state/timing.ts";

const shooting = (...missiles: Missile[]): Ability => ({
  slot: "Q",
  spell: "AhriQ",
  name: "Orb of Deception",
  description: "",
  ranks: 5,
  missiles,
});

test("a missile that speeds up or slows down has a slowest and a fastest speed", () => {
  const out = { speed: 2500, minSpeed: 400, maxSpeed: 2500, acceleration: -3200 };
  const back = { speed: 60, minSpeed: 60, maxSpeed: 2600, acceleration: 1900 };

  assert.deepEqual(flightsOf(shooting(out, back)), [
    [400, 2500],
    [60, 2600],
  ]);
});

test("equal speeds are said once and an unknown one is left out", () => {
  assert.deepEqual(flightsOf(shooting({ speed: 1550 }, { speed: 1550 }, {})), [[1550, 1550]]);
  assert.deepEqual(flightsOf(shooting()), []);
});

test("a cast shorter than one step of the game is none", () => {
  assert.equal(isCast(0.005), false);
  assert.equal(isCast(undefined), false);
  assert.equal(isCast(0.25), true);
});

test("a width is said from side to side, and only when everything it shoots is as wide", () => {
  assert.equal(widthOf(shooting({ width: 60 }, { width: 60 }, {})), 120);
  assert.equal(widthOf(shooting({ width: 60 }, { width: 300 })), undefined);
  assert.equal(widthOf(shooting({ speed: 1550 })), undefined);
});
