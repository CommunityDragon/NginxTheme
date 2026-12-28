// How a changed number is written and called (src/extensions/changes/state/values.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import english from "../../src/extensions/changes/i18n/en.json" with { type: "json" };
import type { Change } from "../../src/extensions/changes/state/files.ts";

Object.assign(globalThis, { window: { CD: { lang: "en" } } });
const { basisOf, everyLevel, labelOf, spelledOut, written } = await import(
  "../../src/extensions/changes/state/values.ts"
);

const words = english as Record<string, unknown>;
const t = (key: string, values: Record<string, string | number> = {}) =>
  typeof words[key] === "string"
    ? words[key].replace(/\{(\w+)\}/g, (_, name: string) => String(values[name]))
    : key;
const change = (what: string, to: number[], more: Partial<Change> = {}): Change => ({
  what,
  from: null,
  to,
  ...more,
});

test("numbers with their unit", () => {
  const cases: [Change, string][] = [
    [change("value.BaseDamage", [12, 21, 30, 39, 48]), "12 / 21 / 30 / 39 / 48"],
    [change("cooldown", [9, 8.5, 8]), "9 / 8.5 / 8 s"],
    [change("value.StunDuration", [1.25]), "1.25 s"],
    [change("ratio.TotalDamage.ap", [0.55]), "55%"],
    [change("ratio.TotalDamage.number", [40]), "40"],
    [change("value.Ratio", [0.3], { by: "bonus ad" }), "30%"],
    [change("value.SlowAmount", [0.4]), "40%"],
    [change("value.SlowAmount", [40]), "40"],
    [change("stat.percentAttackSpeed", [0.25]), "25%"],
    [change("stat.attackSpeedPerLevel", [2.7]), "2.7%"],
    [change("stat.healthRegen", [1.6]), "8"],
    [change("price", [3100]), "3,100"],
  ];
  for (const [one, text] of cases) {
    assert.equal(written(one, one.to), text, one.what);
  }
});

test("both sides have the same unit, whichever of them looks like a share", () => {
  const one = change("value.MoveSpeedMod", [1], { from: [0.5] });
  assert.equal(`${written(one, one.from)} ${written(one, one.to)}`, "50% 100%");
});

test("a number per level is its first and last, all are in its title", () => {
  const levels = Array.from({ length: 18 }, (_, index) => 25 + index * 10);
  const one = change("ratio.Heal.levels", levels);
  assert.equal(written(one, one.to), "25 – 195");
  assert.equal(everyLevel(one, one.to).split(" / ").length, 18);
  assert.equal(basisOf(one, t), "levels 1 to 18");
});

test("what a change is called", () => {
  const cases: [string, string, string][] = [
    ["cooldown", "Cooldown", ""],
    ["stat.flatMagicDamage", "Ability power", ""],
    ["value.WallHitBaseDamage", "Wall hit base damage", ""],
    ["value.{04d092fd}", "No name yet", ""],
    ["effect.3", "Value 3", ""],
    ["ratio.TotalDamage.ap", "Total damage", "ability power"],
    ["ratio.TotalDamage.ap2", "Total damage", "ability power"],
    ["ratio.TotalDamage.bonus ad", "Total damage", "bonus attack damage"],
    ["ratio.TotalDamage.level 18", "Total damage", "at level 18"],
    ["ratio.TotalDamage.number", "Total damage", ""],
    ["ratio.TotalDamage.per stack", "Total damage", "per stack"],
  ];
  for (const [what, label, basis] of cases) {
    assert.equal(labelOf(change(what, [1]), t), label, what);
    assert.equal(basisOf(change(what, [1]), t), basis, what);
  }
});

test("Riot's names as words", () => {
  const cases: [string, string][] = [
    ["APRatio", "AP ratio"],
    ["OnHitDamageReduction", "On hit damage reduction"],
    ["mana_cost2", "Mana cost 2"],
    ["TotalDamageTT", "Total damage TT"],
  ];
  for (const [name, text] of cases) {
    assert.equal(spelledOut(name), text);
  }
});
