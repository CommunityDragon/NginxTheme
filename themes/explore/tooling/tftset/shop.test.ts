// The shop of a Teamfight Tactics set (src/extensions/tftset/state): what follows from its rules, the
// numbers a champion is looked for with, and the addresses of both.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Champion } from "../../src/extensions/tftset/state/files.ts";

const address = { search: "" };
Object.assign(globalThis, { window: { CD: { lang: "en" } }, location: address });
const { chanceInShort, chanceText } = await import("../../src/extensions/tftset/state/amounts.ts");
const { addressOf, isSamePage, picksInAddress } = await import(
  "../../src/extensions/tftset/state/address.ts"
);
const rolls = await import("../../src/extensions/tftset/state/roll.ts");
const { BLANK_RULES, copiesOfRivals, fullPool, isInShop, priceOf, roundName } = await import(
  "../../src/extensions/tftset/state/rules.ts"
);

const champion = (key: string, cost: number, copies: number | null) =>
  ({ key, cost, copies }) as Champion;

const ahri = champion("ahri", 4, 10);
const champions = [ahri, champion("aurora", 4, 10), champion("gwen", 4, 12)];
champions.push(champion("ahribeast", 4, null), champion("elise", 1, 30));

const odds = [0.15, 0.2, 0.32, 0.3, 0.03];
const rules = {
  ...BLANK_RULES,
  player: { ...BLANK_RULES.player, rerollPrice: 2, experiencePrice: 4, experienceBought: 4 },
  levels: BLANK_RULES.levels.map((row) => (row.level === 8 ? { ...row, odds } : row)),
};

test("experience is sold in portions", () => {
  const price = (experience: number) => priceOf(experience, rules.player);
  assert.deepEqual([2, 4, 6, 68].map(price), [4, 4, 8, 68]);
});

test("rounds are named by their stage", () => {
  const names = [0, 3, 4, 10, 11].map((index) => roundName(index, rules.stages));
  assert.deepEqual(names, ["1-1", "1-4", "2-1", "2-7", "3-1"]);
  assert.equal(roundName(1000, rules.stages), "");
});

test("a form that the shop never offers takes no part in it", () => {
  assert.equal(isInShop(champions[3]), false);
  assert.equal(isInShop({ key: "old" } as Champion), false);
  assert.equal(copiesOfRivals(ahri, champions), 22);
  const row = { level: 8, experience: 68, odds };
  assert.deepEqual(fullPool(ahri, champions, row), { odds: 0.3, copies: 10, others: 22 });
});

test("copies that are gone are not in the pool", () => {
  const roll = { level: 8, taken: 3, others: 20, gold: 51 };
  const pool = rolls.poolOf(roll, ahri, { rules, champions });
  assert.deepEqual(pool, { odds: 0.3, copies: 7, others: 2 });
  assert.equal(rolls.shopsFor(roll, rules), 25);
});

test("a new shop costs 2 gold where the files do not say it", () => {
  const { player: _, ...ofLeague } = rules;
  assert.equal(rolls.shopsFor({ level: 8, taken: 0, others: 0, gold: 51 }, ofLeague), 25);
});

test("no number is more than there is", () => {
  const limits = rolls.limitsFor(rules, ahri, champions);
  const typed = { level: 40, taken: 11, others: -5, gold: 1e9 };
  assert.deepEqual(rolls.possible(typed, limits), { level: 11, taken: 10, others: 0, gold: 300 });
  assert.equal(rolls.within(Number("nonsense"), limits.level), 1);
  assert.equal(rolls.within(7.9, limits.level), 7);

  const nobody = rolls.limitsFor(rules, undefined, champions);
  const { taken, others } = rolls.possible(typed, nobody);
  assert.deepEqual([taken, others], [0, 0]);
});

test("plus and minus stop at round numbers and at the limits", () => {
  const limits = { least: 0, most: 22, step: 5 };
  assert.deepEqual(
    [0, 3, 20, 22].map((value) => rolls.stepped(value, 1, limits)),
    [5, 5, 22, 22],
  );
  assert.deepEqual(
    [22, 20, 3, 0].map((value) => rolls.stepped(value, -1, limits)),
    [20, 15, 0, 0],
  );
});

test("the shop's address has the champion and what is not as it starts", () => {
  const shop = { kind: "shop", key: "ahri" } as const;
  const roll = { level: 9, taken: 2, others: 0, gold: 50 };
  address.search = addressOf(shop, { roll });
  assert.equal(address.search, "?view=tftset&show=shop&champion=ahri&level=9&taken=2");
  assert.deepEqual(picksInAddress(), shop);
  assert.deepEqual(rolls.rollInAddress(), roll);

  address.search = addressOf({ kind: "shop", key: "" }, { roll: rolls.FIRST_ROLL });
  assert.equal(address.search, "?view=tftset&show=shop");
  assert.deepEqual(rolls.rollInAddress(), rolls.FIRST_ROLL);
  address.search = "?view=tftset&show=shop&level=x&gold=0";
  assert.deepEqual(rolls.rollInAddress(), { ...rolls.FIRST_ROLL, level: 0, gold: 0 });
});

test("the shop is one page, whoever is looked for", () => {
  const shop = { kind: "shop", key: "ahri" } as const;
  assert.equal(isSamePage(shop, { ...shop, key: "" }), true);
  assert.equal(isSamePage(shop, { kind: "champions", key: "ahri" }), false);
  assert.equal(isSamePage({ kind: "traits", key: "" }, { kind: "traits", key: "kda" }), false);
});

test("a chance is only 0% or 100% when it is certain", () => {
  const texts = [0, 0.0004, 0.05, 0.4204, 0.9996, 1].map(chanceText);
  assert.deepEqual(texts, ["0%", "< 0.1%", "5.0%", "42.0%", "> 99.9%", "100%"]);
  assert.deepEqual([0.067, 0.114].map(chanceInShort), ["6.7%", "11%"]);
});
