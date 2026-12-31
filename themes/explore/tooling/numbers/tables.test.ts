// The tables of all champions and of all items with their numbers (src/extensions/numbers/state/champion-table.ts,
// item-table.ts), also with what comes next year.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { ListedItem, ListedStats } from "../../src/extensions/numbers/state/files.ts";
import type { ListedChampion } from "../../src/lib/champion-list.ts";
import { bestOf, telling } from "../../src/lib/number-table.ts";
import { known } from "../list-library.ts";

Object.assign(globalThis, {
  window: { CD: { lang: "en" } },
  location: { search: "" },
});
const { championColumns, championRows } = await import(
  "../../src/extensions/numbers/state/champion-table.ts"
);
const { basicItems, itemColumns, itemRows, worthOf } = await import(
  "../../src/extensions/numbers/state/item-table.ts"
);

const t = known("stat_soulPower");

const ofAhri = {
  health: 590,
  healthPerLevel: 104,
  healthRegen: 0.5,
  healthRegenPerLevel: 0.12,
  mana: 418,
  manaPerLevel: 25,
  manaRegen: 1.6,
  attackDamage: 53,
  attackDamagePerLevel: 3,
  armor: 21,
  armorPerLevel: 4.2,
  attackSpeed: 0.668,
  attackSpeedPerLevel: 2.2,
  attackSpeedRatio: 0.625,
  attackRange: 550,
  critDamage: 2,
  moveSpeed: 330,
};

const listed = (key: string) => ({ key, name: key, icon: `${key}.png` }) as ListedChampion;
const rowsOf = (champions: Record<string, ListedStats>, level = 1) =>
  championRows(
    { champions: Object.keys(champions).map(listed) },
    new Map(Object.entries(champions)),
    level,
  );

test("a champion grows with the level as on its own page", () => {
  const [first] = rowsOf({ ahri: { stats: ofAhri, resource: "Mana" } });
  const [last] = rowsOf({ ahri: { stats: ofAhri, resource: "Mana" } }, 18);
  assert.deepEqual([first.values.health, last.values.health], [590, 2358]);
  assert.deepEqual([first.values.healthRegen, first.values.attackSpeed], [2.5, 0.67]);
  assert.equal(first.values.damagePerSecond, Math.round(53 * 0.668));
  assert.equal(last.values.armor, Math.round(21 + 4.2 * 17));
});

test("a size that only some champions have is a column of its own", () => {
  const rows = rowsOf({
    teemo: { stats: { ...ofAhri, gameplayRadius: 55 } },
    malphite: { stats: { ...ofAhri, gameplayRadius: 80 } },
    ahri: { stats: ofAhri },
  });
  const size = championColumns(rows, t).find(({ id }) => id === "gameplayRadius");
  assert.ok(size);
  assert.deepEqual(rows.map(size.read), [55, 80, null]);
});

test("energy is named and not compared with mana, and fury is neither", () => {
  const rows = rowsOf({
    ahri: { stats: ofAhri, resource: "Mana" },
    lux: { stats: ofAhri, resource: "Mana" },
    akali: { stats: { ...ofAhri, mana: 200, manaRegen: 10 }, resource: "Energy" },
    tryndamere: { stats: { ...ofAhri, mana: 100, manaRegen: 0 }, resource: "Fury" },
  });
  const mana = championColumns(rows, t).find(({ id }) => id === "mana");
  assert.ok(mana);
  assert.deepEqual(rows.map(mana.read), [418, 418, 200, null]);
  assert.deepEqual(
    rows.map((row) => mana.about?.(row)),
    [undefined, undefined, "Energy", undefined],
  );
  assert.equal(bestOf(mana, [rows[0], rows[2]]), undefined);
});

test("a champion that the numbers do not have yet is left out", () => {
  const rows = championRows(
    { champions: ["ahri", "vexora"].map(listed) },
    new Map([["ahri", { stats: ofAhri }]]),
    1,
  );
  assert.deepEqual(
    rows.map(({ key }) => key),
    ["ahri"],
  );
});

test("a stat that came later is a column of its own, one that is the same for all is none", () => {
  const champions = Object.fromEntries(
    [1, 2, 3, 4, 5].map((soul) => [
      `c${soul}`,
      { stats: { ...ofAhri, soulPower: soul * 10, soulPowerPerLevel: 2 } },
    ]),
  );
  const rows = rowsOf(champions, 2);
  const { columns } = telling(championColumns(rows, t), rows);
  assert.deepEqual(
    columns.map(({ id, name }) => [id, name]),
    [["soulPower", "Soul power"]],
  );
  assert.equal(columns[0].write(columns[0].read(rows[0]) ?? 0), "11.4");
});

let lastId = 1000;
const item = (name: string, more: Partial<ListedItem>) => {
  lastId += 1;
  return { id: lastId, name, from: [], priceTotal: 0, stats: {}, ...more } as ListedItem;
};
const SWORD = item("Sword", { priceTotal: 350, stats: { attackDamage: 10 } });
const PICKAXE = item("Pickaxe", { priceTotal: 875, stats: { attackDamage: 25 } });
const CRYSTAL = item("Crystal", { priceTotal: 400, stats: { health: 150 } });
const CULL = item("Cull", { priceTotal: 100, stats: { attackDamage: 7 }, summary: "Gives gold" });
const HAMMER = item("Hammer", {
  priceTotal: 1100,
  from: [SWORD.id, CRYSTAL.id],
  stats: { attackDamage: 20, health: 300 },
});
const FANGS = item("Fangs", {
  priceTotal: 1000,
  from: [SWORD.id],
  stats: { attackDamage: 20, lifeSteal: 0.1 },
});
const BOOTS = item("Boots", { priceTotal: 300, stats: { moveSpeed: 25 } });
const WINGS = item("Wings", { priceTotal: 900, from: [1], stats: { moveSpeedPercent: 0.07 } });
const SHOP = [SWORD, PICKAXE, CRYSTAL, CULL, HAMMER, FANGS, BOOTS, WINGS];

test("a stat costs what the cheapest item costs that has nothing else", () => {
  const basic = basicItems(SHOP);
  assert.equal(basic.get("attackDamage"), SWORD);
  assert.deepEqual([...basic.keys()], ["attackDamage", "health", "moveSpeed"]);
  assert.deepEqual(worthOf(HAMMER, basic), { gold: 1500, isAtLeast: false });
});

test("a stat that no basic item has is told and not guessed", () => {
  const basic = basicItems(SHOP);
  assert.deepEqual(worthOf(FANGS, basic), { gold: 700, isAtLeast: true });
  assert.equal(worthOf(WINGS, basic), undefined);
  assert.equal(worthOf(item("Ward", {}), basic), undefined);

  const rows = itemRows(SHOP, { pictureOf: () => "" });
  const worth = itemColumns(rows, t).find(({ id }) => id === "worth");
  const rowOf = (name: string) => rows.filter((row) => row.name === name);
  assert.ok(worth);
  assert.equal(worth.write(700, rowOf("Fangs")[0]), "≥ 700");
  assert.equal(bestOf(worth, [...rowOf("Fangs"), ...rowOf("Hammer")]), undefined);
  assert.equal(bestOf(worth, [...rowOf("Sword"), ...rowOf("Hammer")]), 1500);
});

test("every stat of the shop is a column, the share of one beside it", () => {
  const rows = itemRows([...SHOP, item("Orb", { stats: { soulPower: 30 } })], {
    pictureOf: () => "",
  });
  const columns = itemColumns(rows, t);
  assert.deepEqual(
    columns.map(({ id }) => id),
    [
      "price",
      "worth",
      "efficiency",
      "attackDamage",
      "health",
      "moveSpeed",
      "moveSpeedPercent",
      "lifeSteal",
      "soulPower",
    ],
  );
  const names = new Map(columns.map(({ id, name }) => [id, name]));
  assert.equal(names.get("moveSpeedPercent"), "text: stat_moveSpeed %");
  assert.equal(names.get("soulPower"), "Soul power");
});
