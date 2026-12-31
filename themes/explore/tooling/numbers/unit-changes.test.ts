// What patches changed about a monster (src/extensions/numbers/state/unit-changes.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { UnitChange } from "../../src/extensions/numbers/state/unit-changes.ts";

Object.assign(globalThis, { window: { CD: { lang: "en" } } });
const { linesOf } = await import("../../src/extensions/numbers/state/unit-changes.ts");

const TEXTS: Record<string, string> = { stat_health: "Health", stat_attackDamage: "Attack damage" };
const t = (key: string, values?: { stat: string }) =>
  key === "perLevel" ? `${values?.stat} per level` : (TEXTS[key] ?? key);

const read = (slot: string | undefined, changes: UnitChange[], name?: string) =>
  linesOf({ patch: "16.1", parts: [{ slot, name: { en: name }, changes }] }, t as never).map(
    (line) => [line.part, line.name, line.from, line.to].join("|"),
  );

test("base stats have their names and no part", () => {
  assert.deepEqual(
    read("base", [
      { what: "stat.health", from: [11800], to: [16300] },
      { what: "stat.healthPerLevel", from: [100], to: [95] },
      { what: "stat.shinyThing", from: null, to: [3] },
    ]),
    ["|Health|11,800|16,300", "|Health per level|100|95", "|Shiny thing||3"],
  );
});

test("values of abilities are written as a reader says them", () => {
  assert.deepEqual(
    read("Q", [
      { what: "value.HealBase", from: [50], to: [81] },
      { what: "value.PercentCurrentHealthRatio", from: [0.05], to: [0.04] },
      { what: "effect.1", from: [175], to: [125] },
      { what: "range", from: [900], to: [2000] },
      { what: "ratio.{30e00b53}.number", from: null, to: [3000] },
    ]),
    [
      "Q|Heal base|50|81",
      "Q|Percent current health ratio|5%|4%",
      "Q|Effect 1|175|125",
      "Q|Range|900|2,000",
    ],
  );
});

test("an ability without a letter has the name of the files", () => {
  assert.deepEqual(
    read(undefined, [{ what: "ratio.TotalDamage.ad", from: null, to: [1] }], "BaronPullSpell"),
    ["Baron pull spell|Total damage, Attack damage||100%"],
  );
});
