// What a patch can change that nobody has seen yet (src/extensions/changes/state/value-shapes.ts, names.ts, values.ts,
// match-rules.ts): it shows by the shape of its value, under the makers' name.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Change, Value } from "../../src/extensions/changes/state/files.ts";
import { known } from "../list-library.ts";

const { isSentence, isText, isThings } = await import(
  "../../src/extensions/changes/state/value-shapes.ts"
);
const { modeName } = await import("../../src/extensions/changes/state/names.ts");
const { labelOf } = await import("../../src/extensions/changes/state/values.ts");
const { roundsOf } = await import("../../src/extensions/changes/state/match-rules.ts");

const t = known("what_battleCry", "stat_echoArmor", "mode_snow_fight", "round_duel");
const change = (what: string, to: Value, from: Value = null): Change => ({ what, from, to });

test("a value says by its shape how it shows", () => {
  const long = { en: "Grants a shield to the nearest ally for as long as nobody attacks." };
  assert.ok(isSentence(change("battleCry", long)));
  assert.ok(!isSentence(change("battleCry", { en: "Onwards" })));
  assert.ok(isSentence(change("text", { en: "Short" })));
  assert.ok(isText({ en: "Gold" }));
  assert.ok(isThings([{ id: 1, name: { en: "Rod" } }]));
  assert.ok(![[1, 2], [], null].some((side) => isThings(side) || isText(side)));
});

test("a change, a stat, a mode and a round have a name", () => {
  assert.equal(labelOf(change("battleCry", [1]), t), "Battle cry");
  assert.equal(labelOf(change("stat.echoArmor", [1]), t), "Echo armor");
  assert.equal(labelOf(change("cooldown", [1]), t), "text: what_cooldown");
  assert.equal(modeName("SNOW_FIGHT", t), "Snow fight");
  assert.equal(modeName("{aecea60c}", known("mode_{aecea60c}")), "text: unnamed");
  assert.equal(roundsOf({ en: "Stage 9: players, duel" }, t), "text: round_players, Duel");
});
