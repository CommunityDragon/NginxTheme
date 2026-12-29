// A champion's stats with a level and items, and the groups of the overviews
// (src/extensions/numbers/state/stats.ts, wearer.ts, groups.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Champion, Item, Rune } from "../../src/extensions/numbers/state/files.ts";

Object.assign(globalThis, { window: { CD: { lang: "en" } } });
const { isFinished, statIn, statsOf } = await import("../../src/extensions/numbers/state/stats.ts");
const { questionsOf, wearerOf } = await import("../../src/extensions/numbers/state/wearer.ts");
const { shelves, trees } = await import("../../src/extensions/numbers/state/groups.ts");

const champion = {
  stats: {
    health: 590,
    healthPerLevel: 104,
    healthRegen: 0.5,
    mana: 418,
    manaPerLevel: 25,
    attackDamage: 53,
    attackDamagePerLevel: 3,
    armor: 21,
    armorPerLevel: 4.2,
    magicResist: 30,
    attackSpeed: 0.668,
    attackSpeedPerLevel: 2.2,
    attackSpeedRatio: 0.625,
    attackRange: 550,
    critDamage: 2,
    moveSpeed: 330,
  },
} as unknown as Champion;

let lastId = 0;
const item = (more: Partial<Item>): Item => {
  lastId += 1;
  return {
    id: lastId,
    name: `Item ${lastId}`,
    description: "",
    price: 0,
    priceTotal: 0,
    from: [],
    to: [],
    categories: [],
    inStore: true,
    playedIn: ["CLASSIC"],
    stats: {},
    ...more,
  };
};
const build = (level: number, more = {}) => ({
  level,
  items: [],
  abilityPower: 0,
  attackDamage: 0,
  ...more,
});

test("level 1 has the base stats, level 18 all of the growth", () => {
  const first = statsOf(champion, build(1), []);
  const last = statsOf(champion, build(18), []);
  assert.equal(first.health.total, 590);
  assert.equal(Math.round(last.health.total), 590 + 104 * 17);
  assert.equal(first.attackSpeed.total, 0.668);
  assert.equal(last.attackSpeed.bonus.toFixed(3), "0.374");
});

test("items add up, shares multiply, and some raise the whole stat", () => {
  const items = [
    item({ stats: { abilityPower: 130, tenacity: 0.3 }, values: { APAmp: [0.3] } }),
    item({ stats: { abilityPower: 70, tenacity: 0.3, moveSpeed: 45 } }),
  ];
  const stats = statsOf(champion, build(1, { abilityPower: 100 }), items);
  assert.equal(stats.abilityPower.total, 390);
  assert.equal(stats.tenacity.total.toFixed(2), "0.51");
  assert.equal(stats.moveSpeed.total, 375);
});

test("what formulas call the stats", () => {
  const stats = statsOf(champion, build(1), [item({ stats: { attackDamage: 40 } })]);
  assert.deepEqual(
    ["ad", "base ad", "bonus ad", "ap", "stacks"].map((asked) => statIn(stats, asked)),
    [93, 53, 40, 0, undefined],
  );
});

test("a formula asks for what no build has", () => {
  const thing = {
    name: "",
    description: "",
    markup: '<number of="Damage">1</number>',
    formulas: {
      Damage: {
        text: "",
        parts: [
          { by: "stacks", values: [1] },
          { by: "target's health", values: [0.1] },
        ],
      },
      Hidden: { text: "", parts: [{ by: "elapsed", values: [1] }] },
    },
  };
  assert.deepEqual(questionsOf("NasusQ", thing), [
    { name: "stacks", key: "NasusQ stacks" },
    { name: "targetHealth", key: "targetHealth" },
  ]);
  const setup = {
    level: 1,
    stats: statsOf(champion, build(1), []),
    worn: [item({ from: [1], priceTotal: 3000 }), item({ to: [1] })],
    given: { "NasusQ stacks": 300 },
  };
  const { has } = wearerOf("NasusQ", setup, 1, 5);
  assert.deepEqual(["stacks", "target's health", "legendary items"].map(has), [300, 1000, 1]);
});

test("items as in a shop", () => {
  const shop = [
    item({ from: [2], priceTotal: 3000 }),
    item({ to: [1], priceTotal: 400 }),
    item({ to: [1], from: [3], priceTotal: 1300 }),
    item({ categories: ["Boots"], from: [3], priceTotal: 1100 }),
    item({ priceTotal: 450 }),
    item({ categories: ["Consumable"], priceTotal: 50 }),
  ];
  assert.deepEqual(
    shelves(shop).map(({ id }) => id),
    ["finished", "boots", "parts", "basic", "starter", "consumables"],
  );
  assert.equal(shop.filter(isFinished).length, 1);
});

test("a rune tree has a row for each choice", () => {
  const rune = (id: number, row: string, tree?: number) =>
    ({ id, name: "", description: "", row, tree, treeName: tree && "Precision" }) as Rune;
  const groups = trees([
    rune(1, "1", 8000),
    rune(2, "keystone", 8000),
    rune(3, "keystone", 8000),
    rune(4, "shard"),
  ]);
  assert.deepEqual(
    groups.map(({ id, rows }) => [id, rows.map((row) => row.map((one) => one.id))]),
    [
      ["8000", [[2, 3], [1], [], []]],
      ["shards", [[4]]],
    ],
  );
});
