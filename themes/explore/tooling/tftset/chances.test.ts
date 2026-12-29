// How likely the shop shows a champion (src/extensions/tftset/state/chances.ts): against values worked out
// by hand, against the formula for one shop, and against many shops drawn from a real bag of copies.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  chanceInShop,
  chancesToFind,
  copiesInShop,
  MOST_COPIES,
  type Pool,
  SLOTS,
} from "../../src/extensions/tftset/state/chances.ts";

/** as good as the same number */
const TINY = 1e-12;

function isNear(value: number, expected: number, tolerance = TINY) {
  assert.ok(Math.abs(value - expected) <= tolerance, `${value} is not ${expected}`);
}

function areNear(values: number[], expected: number[], tolerance = TINY) {
  assert.equal(values.length, expected.length);
  values.forEach((value, index) => {
    isNear(value, expected[index], tolerance);
  });
}

test("a shop without the champion's cost, or without a copy that is left, never has it", () => {
  assert.equal(chanceInShop({ odds: 0, copies: 10, others: 100 }), 0);
  assert.equal(chanceInShop({ odds: 0.5, copies: 0, others: 100 }), 0);
  assert.equal(chanceInShop({ odds: 0.5, copies: 0, others: 0 }), 0);
  areNear(chancesToFind({ odds: 0.5, copies: 10, others: 100 }, 0), Array(MOST_COPIES).fill(0));
});

test("the last copy of a cost is there as soon as one slot has the cost, and only once", () => {
  // 1 - 0.7^5
  areNear(copiesInShop({ odds: 0.3, copies: 1, others: 0 }), [0.16807, 0.83193, 0, 0, 0, 0]);
});

test("one copy of ten is in half of the shops of five", () => {
  const pool = { odds: 1, copies: 1, others: 9 };
  isNear(chanceInShop(pool), 1 / 2);
  isNear(chancesToFind(pool, 3)[0], 7 / 8);
  assert.equal(chancesToFind(pool, 3)[1], 0);
});

test("a copy that was bought is missing in the next shop", () => {
  // of 10 cards 5 show: neither of the two copies in 56 of 252 hands, both in 56 of them
  const pool = { odds: 1, copies: 2, others: 8 };
  areNear(copiesInShop(pool), [2 / 9, 5 / 9, 2 / 9, 0, 0, 0]);
  // the second copy is one of 9 cards then: 5 of 9
  areNear(chancesToFind(pool, 2).slice(0, 3), [77 / 81, 47 / 81, 0]);
});

test("a shop shows five copies at most, and the next one the other four", () => {
  const pool = { odds: 1, copies: 9, others: 0 };
  areNear(chancesToFind(pool, 1), [1, 1, 1, 1, 1, 0, 0, 0, 0]);
  areNear(chancesToFind(pool, 2), Array(MOST_COPIES).fill(1));
});

/** how many ways there are to take so many of them */
const ways = (all: number, taken: number): number =>
  taken === 0 ? 1 : (ways(all - 1, taken - 1) * all) / taken;

/** none in a shop: over how many of its slots have the cost, whose copies are then drawn at once */
function noneByFormula({ odds, copies, others }: Pool) {
  let none = 0;
  for (let slots = 0; slots <= SLOTS; slots += 1) {
    const hasCost = ways(SLOTS, slots) * odds ** slots * (1 - odds) ** (SLOTS - slots);
    none += (hasCost * ways(others, slots)) / ways(copies + others, slots);
  }
  return none;
}

test("one shop gives what the formula says", () => {
  const pools = [
    { odds: 1, copies: 30, others: 420 },
    { odds: 0.3, copies: 10, others: 210 },
    { odds: 0.33, copies: 4, others: 60 },
    { odds: 0.01, copies: 9, others: 198 },
  ];
  for (const pool of pools) {
    isNear(chanceInShop(pool), 1 - noneByFormula(pool));
    isNear(
      copiesInShop(pool).reduce((total, chance) => total + chance, 0),
      1,
    );
  }
});

test("more shops and fewer other copies never make it less likely", () => {
  const pool = { odds: 0.3, copies: 10, others: 210 };
  const chances = [5, 10, 40].map((shops) => chancesToFind(pool, shops));
  for (let found = 0; found < MOST_COPIES; found += 1) {
    assert.ok(chances[0][found] < chances[1][found] && chances[1][found] < chances[2][found]);
    assert.ok(chancesToFind({ ...pool, others: 100 }, 10)[found] > chances[1][found]);
  }
});

/** the same numbers between 0 and 1 in every run (mulberry32) */
function dice(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** the copies somebody finds who buys every one that shows: cards are drawn from a bag, and those that
 *  were not bought go back into it after each shop */
function play({ odds, copies, others }: Pool, shops: number, roll: () => number) {
  const bag = [...Array(copies).fill(true), ...Array(others).fill(false)];
  let found = 0;
  for (let shop = 0; shop < shops; shop += 1) {
    const shown: boolean[] = [];
    for (let slot = 0; slot < SLOTS; slot += 1) {
      if (roll() < odds && bag.length > 0) {
        shown.push(...bag.splice(Math.floor(roll() * bag.length), 1));
      }
    }
    found += shown.filter(Boolean).length;
    bag.push(...shown.filter((isIt) => !isIt));
  }
  return found;
}

test("many matches come out as worked out", () => {
  const MATCHES = 10_000;
  /** more than four times what chance alone makes of so many */
  const TOLERANCE = 0.02;
  const roll = dice(19);
  const cases: [Pool, number][] = [
    [{ odds: 0.3, copies: 10, others: 210 }, 25],
    [{ odds: 0.4, copies: 6, others: 12 }, 8],
    [{ odds: 1, copies: 12, others: 20 }, 3],
  ];
  for (const [pool, shops] of cases) {
    const atLeast = Array(MOST_COPIES).fill(0);
    for (let match = 0; match < MATCHES; match += 1) {
      const found = Math.min(play(pool, shops, roll), MOST_COPIES);
      for (let copy = 0; copy < found; copy += 1) {
        atLeast[copy] += 1 / MATCHES;
      }
    }
    areNear(chancesToFind(pool, shops), atLeast, TOLERANCE);
  }
});
