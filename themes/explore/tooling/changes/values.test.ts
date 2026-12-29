// What a change is called and how it is written (src/extensions/changes/state/values.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Change } from "../../src/extensions/changes/state/files.ts";

Object.assign(globalThis, { window: { CD: { lang: "en" } } });
const { basisOf, labelOf, written } = await import("../../src/extensions/changes/state/values.ts");

const t = (key: string, values?: Record<string, unknown>) =>
  values ? `${key} ${JSON.stringify(values)}` : key;

const change = (what: string, to: number[], more: Partial<Change> = {}): Change => ({
  what,
  from: null,
  to,
  ...more,
});

const lines = (...changes: Change[]) =>
  changes.map((one) =>
    [labelOf(one, t as never), basisOf(one, t as never), written(one, one.to)].join("|"),
  );

test("numbers of League", () => {
  assert.deepEqual(
    lines(
      change("cooldown", [8, 7, 6]),
      change("ratio.TotalDamage.bonus ad", [0.6]),
      change("value.BaseDamagePerTick", [10, 20]),
    ),
    [
      "Cooldown||8 / 7 / 6 s",
      'Total damage|by_bonus {"stat":"ad"}|60%',
      "Base damage per tick||10 / 20",
    ],
  );
});

test("numbers of Teamfight Tactics", () => {
  assert.deepEqual(
    lines(
      change("value.DamageAP", [74, 110, 165], { per: "star" }),
      change("value.AttackSpeedMinusOne", [0.1, 0.15], {
        percent: true,
        per: "units",
        units: [2, 4],
      }),
      change("stat.attackDamage", [0.2], { percent: true }),
    ),
    [
      "Damage AP|perStar|74 / 110 / 165",
      'Attack speed|withUnits {"n":"2 / 4"}|10 / 15%',
      "Attack damage||20%",
    ],
  );
});
