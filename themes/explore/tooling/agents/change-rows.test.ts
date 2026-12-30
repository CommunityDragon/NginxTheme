// What a version changed, as rows with an old and a new value, and whether that is better for the player.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { AnyChange, DamageRange } from "../../src/extensions/agents/state/number-files.ts";

Object.assign(globalThis, { window: { CD: { lang: "en", disabledExtensions: {} } } });
const { abilityGroups, ruleGroups, weaponRows } = await import(
  "../../src/extensions/agents/state/change-rows.ts"
);
const { worthOf, worthOfDamage } = await import("../../src/extensions/agents/state/worth.ts");

/** the texts stay keys, with their values behind them */
const t = (key: string, values?: object) =>
  values ? `${key} ${Object.values(values).join(" ")}` : key;

const change = (key: string, from: AnyChange["from"], to: AnyChange["to"], own: object = {}) =>
  ({ key, name: key, unit: null, from, to, ...own }) as AnyChange;

const damage = (from: number, to: number | null, head: number, body: number, legs: number) =>
  ({ from, to, head, body, legs }) satisfies DamageRange;

test("the damage has a row for each distance at which it is another one", () => {
  const before = [
    damage(0, 15, 156, 39, 33),
    damage(15, 30, 140, 35, 29),
    damage(30, null, 124, 31, 26),
  ];
  const after = [damage(0, 20, 156, 39, 33), damage(20, null, 140, 35, 29)];
  const rows = weaponRows(t, [change("damage", before, after, { mode: "primary" })]);
  assert.deepEqual(
    rows.map(({ about, from, to, worth }) => [about.join(), from, to, worth]),
    [
      ["primary,15–20m", "140 / 35 / 29", "156 / 39 / 33", "better"],
      ["primary,> 30m", "124 / 31 / 26", "140 / 35 / 29", "better"],
    ],
  );
});

test("neighbours that changed in the same way are one row", () => {
  const before = [damage(0, 10, 100, 40, 30), damage(10, null, 100, 40, 30)];
  const after = [damage(0, null, 100, 39, 30)];
  const [row, ...others] = weaponRows(t, [change("damage", before, after, { mode: null })]);
  assert.deepEqual([row.about, row.worth, others.length], [["anyDistance"], "worse", 0]);
});

test("the same change of both mouse buttons is told once, another one says which it is", () => {
  const both = ["primary", "secondary"].map((mode) => change("fireRate", 9, 9.75, { mode }));
  assert.deepEqual(
    weaponRows(t, both).map(({ about }) => about),
    [[]],
  );
  const others = [both[0], change("fireRate", 5, 6, { mode: "secondary" })];
  assert.deepEqual(
    weaponRows(t, others).map(({ about }) => about),
    [["primary"], ["secondary"]],
  );
});

test("a cheaper price and a longer smoke are better, of a zoom nobody knows", () => {
  assert.equal(worthOf(change("price", 1600, 1500)), "better");
  assert.equal(worthOf(change("duration", 15, 14)), "worse");
  assert.equal(worthOf(change("zoom", 1.25, 1.5)), undefined);
  assert.equal(worthOf(change("charges", null, 2)), undefined);
  assert.equal(worthOf(change("wallPenetration", "low", "high")), "better");
  assert.equal(
    worthOfDamage(damage(0, null, 160, 40, 34), damage(0, null, 150, 41, 34)),
    undefined,
  );
});

test("the changes of an agent stand under their abilities, which can be new or gone", () => {
  const groups = abilityGroups(t, [
    change("duration", 15, 14, { ability: "Sky Smoke" }),
    change("ability", null, "Stim", { ability: "Stim" }),
    change("ability", "Beacon", null, { ability: "Beacon" }),
    change("price", 200, 150, { ability: "Sky Smoke" }),
  ]);
  assert.deepEqual(
    groups.map(({ name, fate, rows }) => [name, fate, rows.length]),
    [
      ["Sky Smoke", undefined, 2],
      ["Stim", "new", 0],
      ["Beacon", "gone", 0],
    ],
  );
});

test("a rule is neither better nor worse, and money says that it is money", () => {
  const [normal, mode, unknown] = ruleGroups(
    t,
    [
      change("money.plant", 200, 300, { of: null }),
      change("rounds.timeout", 60, 45, { of: "rush" }),
      change("rounds.timeout", 60, 45, { of: "lost" }),
    ],
    (id) => (id === "rush" ? "Spike Rush" : undefined),
  );
  assert.equal(normal.name, undefined);
  assert.deepEqual([normal.rows[0].about, normal.rows[0].worth], [["money"], undefined]);
  assert.deepEqual([mode.name, mode.rows[0].about], ["Spike Rush", []]);
  assert.equal(unknown.name, "lost");
});
