// The numbers in the game's texts, followed from one version of a text to the next
// (src/extensions/numbers/state/text-numbers.ts).
import assert from "node:assert/strict";
import { test } from "node:test";

Object.assign(globalThis, { window: { CD: { lang: "en" } } });
const { follow, numbersIn, wordsAround } = await import(
  "../../src/extensions/numbers/state/text-numbers.ts"
);

/** "was -> is" of every number that is known in both */
const followed = (from: string, to: string) =>
  [...follow({ from, to }).before].map(([today, was]) => `${was.text} -> ${today.text}`);

const wordsOf = (text: string) => numbersIn(text).map((number) => wordsAround(text, number));

test("numbers per rank, shares, ranges and thousands", () => {
  const all = numbersIn("Deals 40/65.5/90 (+50% AP), up to 1,200, and heals 35–95 (level 1–18).");
  assert.deepEqual(
    all.map(({ text, values, unit, isRange }) => [text, values, unit, isRange]),
    [
      ["40/65.5/90", [40, 65.5, 90], "", false],
      ["50", [50], "%", false],
      ["1,200", [1200], "", false],
      ["35–95", [95], "", true],
      ["1–18", [18], "", true],
    ],
  );
});

test("a number is the one with the same words next to it", () => {
  assert.deepEqual(
    followed(
      "Deals 40/65 (+45% AP) magic damage and slows by 20% for 2 seconds.",
      "Deals 35/60 (+50% AP) magic damage and slows by 25% for 2 seconds.",
    ),
    ["40/65 -> 35/60", "45 -> 50", "20 -> 25", "2 -> 2"],
  );
  assert.deepEqual(
    followed("Heals for 50 Health.", "Grants 30 Move Speed and then heals for 60 Health."),
    ["50 -> 60"],
  );
});

test("a share is no amount, and ten times as much is another number", () => {
  assert.deepEqual(followed("Deals 80 magic damage.", "Deals 80% magic damage."), []);
  assert.deepEqual(followed("Gains 5 gold per hit.", "Gains 50 gold per hit."), []);
});

test("only other words are a new wording", () => {
  assert.equal(follow({ from: "Deals 40 damage.", to: "Deals 50 damage." }).isReworded, false);
  assert.equal(follow({ from: "Deals 40 damage.", to: "Causes 40 damage." }).isReworded, true);
});

test("the words around a number say what it is", () => {
  assert.deepEqual(
    wordsOf("Throws an orb. It deals 40/65 (+50% AP) magic damage and slows by 20% for 2 seconds."),
    [
      "It deals … magic damage and slows",
      "(+… AP) magic damage and slows",
      "and slows by … for",
      "for … seconds",
    ],
  );
  assert.deepEqual(wordsOf("Fires, dealing 80 (maximum 120 (+150% bonus AD)) physical damage."), [
    "Fires, dealing … physical damage",
    "(maximum …) physical damage",
    "(+… bonus AD) physical damage",
  ]);
});
