// The table of all champions of a set (src/extensions/tftset/state/champion-table.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Champion, ChampionStats } from "../../src/extensions/tftset/state/files.ts";
import { bestOf, telling } from "../../src/lib/number-table.ts";
import { known } from "../list-library.ts";

Object.assign(globalThis, {
  window: { CD: { lang: "en" } },
  location: { search: "" },
});
const { championColumns, championRows } = await import(
  "../../src/extensions/tftset/state/champion-table.ts"
);

const t = known("stat_soulPower");

const ELISE = {
  health: [700, 1260, 2268],
  attackDamage: [50, 75, 112.5],
  attackSpeed: 0.6,
  armor: 40,
  magicResist: 40,
  mana: 120,
  startingMana: 60,
  range: 1,
  critChance: 0.25,
  critDamage: 1.4,
} as ChampionStats;

const champion = (name: string, cost: number, stats: Partial<ChampionStats> = {}) =>
  ({ key: name, name, cost, icon: "", stats: { ...ELISE, ...stats } }) as Champion;

const rowsWith = (stars: number, ...champions: Champion[]) =>
  championRows(champions, { stars, pictureOf: (icon) => icon });

test("the numbers go by the stars", () => {
  const [one] = rowsWith(1, champion("elise", 1));
  const [three] = rowsWith(3, champion("elise", 1));
  assert.deepEqual([one.values.health, three.values.health], [700, 2268]);
  assert.deepEqual([one.values.damagePerSecond, three.values.damagePerSecond], [30, 68]);
  assert.equal(three.values.effectiveHealth, Math.round(2268 * 1.4));
});

test("one that the game leaves without health has none, with armor neither", () => {
  const [tibbers] = rowsWith(1, champion("tibbers", 3, { health: null }));
  assert.deepEqual([tibbers.values.health, tibbers.values.effectiveHealth], [null, null]);
});

test("the effective health is one column as long as armor and magic resist are the same", () => {
  const idsOf = (...champions: Champion[]) =>
    championColumns(rowsWith(1, ...champions), t)
      .map(({ id, name }) => `${id} ${name}`)
      .filter((column) => column.startsWith("effective"));
  assert.deepEqual(idsOf(champion("elise", 1)), ["effectiveHealth text: stat_effectiveHealth"]);
  assert.deepEqual(idsOf(champion("elise", 1), champion("diana", 1, { magicResist: 20 })), [
    "effectiveHealth text: stat_effectiveHealth: text: stat_armor",
    "effectiveHealthMagic text: stat_effectiveHealth: text: stat_magicResist",
  ]);
});

test("more mana is neither better nor worse, and what costs less is better", () => {
  const rows = rowsWith(1, champion("elise", 1), champion("vi", 5, { mana: 50 }));
  const best = championColumns(rows, t).map((column) => [column.id, bestOf(column, rows)]);
  assert.deepEqual(
    best.filter(([, value]) => value !== undefined),
    [["cost", 1]],
  );
});

test("a stat that came later is a column of its own, one that is the same for all is none", () => {
  const rows = rowsWith(
    2,
    ...[1, 2, 3, 4].map((soul) =>
      champion(`c${soul}`, 1, { soulPower: [soul, soul * 2] } as Partial<ChampionStats>),
    ),
  );
  const { columns } = telling(championColumns(rows, t), rows);
  assert.deepEqual(
    columns.map(({ id, name }) => [id, name, rows.map(({ values }) => values[id])]),
    [["soulPower", "Soul power", [2, 4, 6, 8]]],
  );
});
