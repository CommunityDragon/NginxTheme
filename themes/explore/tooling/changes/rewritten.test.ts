// When a changed text shows both its versions (src/extensions/changes/state/rewritten.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { isRewritten } from "../../src/extensions/changes/state/rewritten.ts";

test("a few other words are marked in the sentence", () => {
  assert.ok(!isRewritten("Deal 3 damage to a unit.", "Deal 4 damage to a unit."));
  assert.ok(!isRewritten("造成3点伤害。", "造成4点伤害。"));
});

test("a sentence written anew is a new one", () => {
  assert.ok(
    isRewritten(
      "EQUIP a Blinding charge. FIRE the charge to set a fast-acting burst through the wall.",
      "EQUIP Flashpoint. FIRE to send it through a wall, exploding to flash all players.",
    ),
  );
});

test("a text that is new or gone has no two versions", () => {
  assert.ok(!isRewritten("", "Low-launching slice."));
  assert.ok(!isRewritten("Low-launching slice.", ""));
});
