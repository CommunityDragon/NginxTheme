// Which ranked tiers show, in which order and with which name (src/extensions/emblem/state/tiers.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tierName, tiersIn } from "../../src/extensions/emblem/state/tiers.ts";
import { known } from "../list-library.ts";

test("the tiers of a folder are in the order of the ladder, one that is new comes last", () => {
  assert.deepEqual(tiersIn(["mythic", "gold", "iron"]), ["iron", "gold", "mythic"]);
});

test("a tier that is new has the word of its file", () => {
  const translate = known("emblem.tier.mythic");
  assert.equal(tierName(translate, "gold"), "text: emblem.tier.gold");
  assert.equal(tierName(translate, "mythic"), "Mythic");
});
