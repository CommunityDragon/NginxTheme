// The numbers of the table of all weapons; what the table does with them is in tooling/number-table.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Weapon } from "../../src/extensions/agents/state/files.ts";
import { START, WEAPON_NUMBERS } from "../../src/extensions/agents/state/weapon-table.ts";

/** a gun with 40 damage to the body for each of its pellets */
const weapon = (id: string, wallPenetration: string, pellets: number | null) =>
  ({
    id,
    price: 850,
    stats: {
      wallPenetration,
      primary: {
        fireRate: 1.1,
        pellets,
        damage: [{ from: 0, to: null, head: 160, body: 40, legs: 34 }],
      },
    },
  }) as Weapon;

const SHELLS = weapon("shells", "low", 15);
const RIFLE = weapon("rifle", "high", null);
/** from a version whose files had no numbers yet */
const UNKNOWN = { id: "unknown" } as Weapon;

const numberOf = (id: string, from: Weapon) => {
  const number = WEAPON_NUMBERS.find((one) => one.id === id);
  assert.ok(number);
  return number.read(from);
};

test("a shell counts with all of its pellets", () => {
  assert.equal(numberOf("body", SHELLS), 600);
  assert.equal(numberOf("body", RIFLE), 40);
});

test("what goes through more walls is more", () => {
  assert.ok(
    Number(numberOf("wallPenetration", RIFLE)) > Number(numberOf("wallPenetration", SHELLS)),
  );
});

test("a weapon without numbers has none in any column", () => {
  assert.deepEqual(
    WEAPON_NUMBERS.filter(({ read }) => read(UNKNOWN) !== null),
    [],
  );
});

test("the table starts with a number that it has", () => {
  assert.equal(numberOf(START, RIFLE), 850);
});
