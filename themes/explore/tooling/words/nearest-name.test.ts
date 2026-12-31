// The name that is offered to who mistyped one.
import assert from "node:assert/strict";
import { test } from "node:test";
import { folded } from "../../src/lib/fold.ts";
import { nearestName, spelled } from "../../src/lib/nearest-name.ts";

const NAMES = [
  "Teemo",
  "Lee Sin",
  "Kai'Sa",
  "Dr. Mundo",
  "Nunu & Willump",
  "Ahri",
  "Infinity Edge",
  "Item Shop Footer Gold Icon",
  "Séraphine",
  "Xin Zhao",
].map(spelled);

test("a name with a letter wrong, missing, too many or in the other's place", () => {
  assert.equal(nearestName("Temoo", NAMES), "Teemo");
  assert.equal(nearestName("Teemoo", NAMES), "Teemo");
  assert.equal(nearestName("mudno", NAMES), "Mundo");
  assert.equal(nearestName("arhi", NAMES), "Ahri");
  assert.equal(nearestName("Infinty Edge", NAMES), "Infinity Edge");
  assert.equal(nearestName("serafine", NAMES), "Séraphine");
});

test("spaces and signs do not count", () => {
  assert.equal(nearestName("leesin", NAMES), "Lee Sin");
  assert.equal(nearestName("kai sa", NAMES), "Kai'Sa");
  assert.equal(nearestName("nunu willump", NAMES), "Nunu & Willump");
  assert.equal(nearestName("xinzaho", NAMES), "Xin Zhao");
});

test("a part of a long name", () => {
  assert.equal(nearestName("gold coin", NAMES), "Gold Icon");
});

test("a Chinese name with a word wrong", () => {
  const chinese = ["阿狸", "金克丝", "暗裔剑魔 亚托克斯", "诺克萨斯之手"].map(spelled);
  assert.equal(nearestName("金克斯", chinese), "金克丝");
  assert.equal(nearestName("亚托克思", chinese), "亚托克斯");
  assert.equal(nearestName("盖伦", chinese), "");
});

test("nothing for what is like no name, or too short to say", () => {
  assert.equal(nearestName("qwertz", NAMES), "");
  assert.equal(nearestName("a", NAMES), "");
  assert.equal(nearestName("", NAMES), "");
  assert.equal(nearestName("x".repeat(400), NAMES), "");
  assert.equal(nearestName("Temoo", []), "");
});

test("nothing for a name that only a filter hides", () => {
  assert.equal(nearestName("teemo", NAMES), "");
  assert.equal(nearestName("Kai’Sa", NAMES), "");
});

test("a filter finds a name without its apostrophe, and with the one of a phone", () => {
  assert.equal(folded("Kai'Sa"), "kaisa");
  assert.equal(folded("kai’sa"), "kaisa");
  assert.equal(folded("Séraphine"), "seraphine");
});
