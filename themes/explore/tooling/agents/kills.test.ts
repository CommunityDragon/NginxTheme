// How many shots a gun needs. The guns are those of 13.11; what is expected of them is what players know, not
// what the sums said: hotspawn.com's comparison of the two rifles has the shots and the seconds of a body shot.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  hasToReload,
  hitPlaces,
  secondsBetween,
  shotsToKill,
  type Target,
} from "../../src/extensions/agents/state/kills.ts";
import type { WeaponButton } from "../../src/extensions/agents/state/number-files.ts";

const NOBODY: Target = { health: 100 };
const LIGHT: Target = { health: 100, shield: { amount: 25, takes: 66 } };
const HEAVY: Target = { health: 100, shield: { amount: 50, takes: 66 } };
const REFILLING: Target = { health: 100, shield: { amount: 25, takes: 100 } };

const button = (own: Partial<WeaponButton>) =>
  ({ pellets: null, damageFromBehind: null, fireRate: null, ...own }) as WeaponButton;

test("a head shot of the Vandal kills everybody, one of the Phantom only up close", () => {
  assert.equal(shotsToKill(160, HEAVY), 1);
  assert.equal(shotsToKill(156, HEAVY), 1);
  assert.equal(shotsToKill(140, HEAVY), 2);
  assert.equal(shotsToKill(140, LIGHT), 1);
});

test("the body takes four shots of both rifles with a heavy shield, and five of the Phantom from afar", () => {
  assert.equal(shotsToKill(40, HEAVY), 4);
  assert.equal(shotsToKill(39, HEAVY), 4);
  assert.equal(shotsToKill(35, HEAVY), 5);
  assert.equal(shotsToKill(40, NOBODY), 3);
});

test("those four shots take 0.308 seconds with the Vandal and 0.273 with the Phantom", () => {
  assert.equal(secondsBetween(button({ fireRate: 9.75 }), 4)?.toFixed(3), "0.308");
  assert.equal(secondsBetween(button({ fireRate: 11 }), 4)?.toFixed(3), "0.273");
});

test("the guns that kill with one shot, and those that only do so without a heavy shield", () => {
  const sheriff = { near: 159, far: 145 };
  assert.equal(shotsToKill(sheriff.near, HEAVY), 1);
  assert.equal(shotsToKill(sheriff.far, HEAVY), 2);
  const [operator, outlaw, marshal] = [150, 140, 101];
  assert.equal(shotsToKill(operator, HEAVY), 1);
  assert.deepEqual(
    [NOBODY, LIGHT, HEAVY].map((target) => shotsToKill(outlaw, target)),
    [1, 1, 2],
  );
  assert.deepEqual(
    [NOBODY, LIGHT, HEAVY].map((target) => shotsToKill(marshal, target)),
    [1, 2, 2],
  );
});

test("a shield that takes all of a hit counts like health, and nobody dies of nothing", () => {
  assert.equal(shotsToKill(125, REFILLING), 1);
  assert.equal(shotsToKill(124, REFILLING), 2);
  assert.equal(shotsToKill(50, { health: 100 }), 2);
  assert.equal(shotsToKill(0, NOBODY), Number.POSITIVE_INFINITY);
});

test("a burst waits only between two of them", () => {
  const bulldog = button({ burst: { shots: 3, fireRate: 10, pause: 0.25 } });
  assert.equal(secondsBetween(bulldog, 1), 0);
  assert.equal(secondsBetween(bulldog, 3), 0.2);
  assert.equal(secondsBetween(bulldog, 4), 0.55);
  assert.equal(secondsBetween(button({}), 2), undefined);
});

test("more shots than the magazine has need a reload", () => {
  const classic = button({ type: "burst", pellets: 3 });
  assert.equal(hasToReload(classic, 12, 4), false);
  assert.equal(hasToReload(classic, 12, 5), true);
  assert.equal(hasToReload(button({ pellets: 15 }), 5, 5), false);
  assert.equal(hasToReload(button({}), null, 99), false);
});

test("a shell hits with all of its pellets, the knife knows the back", () => {
  const range = { from: 0, to: 8, head: 40, body: 20, legs: 17 };
  assert.deepEqual(
    hitPlaces(button({ pellets: 15 }), range).map(({ damage }) => damage),
    [600, 300, 255],
  );
  assert.deepEqual(hitPlaces(button({ damageFromBehind: 100 }), { ...range, body: 50 }), [
    { id: "front", damage: 50 },
    { id: "behind", damage: 100 },
  ]);
});
