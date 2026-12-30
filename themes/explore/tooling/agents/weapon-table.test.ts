// The table of all weapons, and a few of them side by side.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Weapon } from "../../src/extensions/agents/state/files.ts";
import {
  bestOf,
  comparedIn,
  nextOrder,
  orderIn,
  sortedWeapons,
  sortOf,
  WEAPON_NUMBERS,
} from "../../src/extensions/agents/state/weapon-table.ts";

/** a gun with 40 damage to the body for each of its pellets */
const weapon = (id: string, price: number, fireRate: number | null, pellets: number | null) =>
  ({
    id,
    price,
    stats: {
      wallPenetration: "medium",
      primary: {
        fireRate,
        pellets,
        damage: [{ from: 0, to: null, head: 160, body: 40, legs: 34 }],
      },
    },
  }) as Weapon;

const KNIFE = weapon("melee", 0, null, null);
const SHELLS = weapon("shells", 850, 1.1, 15);
const RIFLE = weapon("rifle", 2900, 9.75, null);
const TWIN = weapon("twin", 2900, 11, null);
/** from a version whose files had no numbers yet */
const UNKNOWN = { id: "unknown" } as Weapon;
const ALL = [RIFLE, UNKNOWN, SHELLS, TWIN, KNIFE];

const numberOf = (id: string) => {
  const number = WEAPON_NUMBERS.find((one) => one.id === id);
  assert.ok(number);
  return number;
};

const idsBy = (sort: string[] | undefined) => sortedWeapons(ALL, orderIn(sort)).map(({ id }) => id);

test("the cheapest is first until somebody picks a column", () => {
  assert.deepEqual(idsBy(undefined), ["melee", "shells", "rifle", "twin", "unknown"]);
  assert.deepEqual(orderIn(["nonsense"]), { id: "price", isMostFirst: false });
});

test("what has no such number is last, either way round", () => {
  assert.deepEqual(idsBy(["-fireRate"]), ["twin", "rifle", "shells", "unknown", "melee"]);
  assert.deepEqual(idsBy(["fireRate"]), ["shells", "rifle", "twin", "unknown", "melee"]);
});

test("a shell counts with all of its pellets", () => {
  assert.equal(numberOf("body").read(SHELLS), 600);
  assert.equal(numberOf("body").read(RIFLE), 40);
  assert.equal(numberOf("body").read(UNKNOWN), null);
});

test("a press has the best first, and the next one turns it round", () => {
  const first = orderIn(undefined);
  const fast = nextOrder(first, numberOf("fireRate"));
  assert.deepEqual(sortOf(fast), ["-fireRate"]);
  assert.deepEqual(sortOf(nextOrder(fast, numberOf("fireRate"))), ["fireRate"]);
  assert.deepEqual(sortOf(nextOrder(first, numberOf("reload"))), ["reload"]);
  assert.deepEqual(sortOf(nextOrder(fast, numberOf("price"))), []);
});

test("every order comes back from the address", () => {
  for (const { id } of WEAPON_NUMBERS) {
    for (const isMostFirst of [true, false]) {
      assert.deepEqual(orderIn(sortOf({ id, isMostFirst })), { id, isMostFirst });
    }
  }
});

test("at most three stand side by side, without those that the version does not have", () => {
  const ids = (picked: string[]) => comparedIn(ALL, picked).map(({ id }) => id);
  assert.deepEqual(ids(["twin", "gone", "rifle"]), ["twin", "rifle"]);
  assert.deepEqual(ids(["twin", "rifle", "shells", "melee"]), ["twin", "rifle", "shells"]);
  assert.deepEqual(ids([]), []);
});

test("the best is the least of what costs, and nobody wins when all are the same", () => {
  assert.equal(bestOf(numberOf("price"), [2900, 850, null]), 850);
  assert.equal(bestOf(numberOf("fireRate"), [9.75, 11, null]), 11);
  assert.equal(bestOf(numberOf("price"), [2900, 2900]), undefined);
  assert.equal(bestOf(numberOf("price"), [2900, null]), undefined);
});
