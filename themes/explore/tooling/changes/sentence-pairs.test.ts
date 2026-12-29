// Which lines of a changed text are shown beside each other (src/extensions/changes/state/sentence-pairs.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { withRawApart } from "../../src/extensions/changes/state/raw-values.ts";
import { sentencePairs } from "../../src/extensions/changes/state/sentence-pairs.ts";

test("a line is beside the one that took its place, also when it was written anew", () => {
  const before = [
    "Fires at the nearest enemy for 8 physical damage per shot.",
    "On-hits while swinging are 25% effective.",
    "Attacks can critically strike for 12 physical damage.",
  ];
  const after = [
    "Fires at the nearest enemy for 12 physical damage per shot.",
    "Attacks apply On-Hit and On-Attack effects at 30% efficacy.",
    "Attacks can critically strike for 18 physical damage.",
  ];
  assert.deepEqual(
    sentencePairs(before.join("\n"), after.join("\n")),
    before.map((from, index) => ({ from, to: after[index] })),
  );
});

test("a line that is only new or only gone is alone", () => {
  assert.deepEqual(sentencePairs("Deals 3 damage.", "Deals 4 damage.\nSlows enemies."), [
    { from: "Deals 3 damage.", to: "Deals 4 damage." },
    { from: "", to: "Slows enemies." },
  ]);
  assert.deepEqual(sentencePairs("Slows enemies.", ""), [{ from: "Slows enemies.", to: "" }]);
  assert.deepEqual(sentencePairs("", ""), []);
});

test("values with a name from the files come after the sentences", () => {
  const change = (what: string) => ({ what, from: [1], to: [2] });
  const [text, cooldown, value] = ["text", "cooldown", "value.OnHitRatio"].map(change);
  assert.deepEqual(withRawApart([text, value, cooldown]), { told: [text, cooldown], raw: [value] });
  assert.deepEqual(withRawApart([value, cooldown]), { told: [value, cooldown], raw: [] });
});
