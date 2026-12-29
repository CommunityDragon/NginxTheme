// The game's texts as pieces, and what a formula comes to (src/lib/game-text.ts,
// src/extensions/numbers/state/work-out.ts, names.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Numbers } from "../../src/extensions/numbers/state/files.ts";

Object.assign(globalThis, { window: { CD: { lang: "en" } } });
const { readMarkup, ranksIn, textOf } = await import("../../src/lib/game-text.ts");
const { written } = await import("../../src/lib/amounts.ts");
const { hastened, highestRank, resultOf } = await import(
  "../../src/extensions/numbers/state/work-out.ts"
);
const { amountOf } = await import("../../src/extensions/numbers/state/names.ts");

test("a text with tags in tags", () => {
  const pieces = readMarkup(
    'Deals <magicDamage><number of="Total" times="100" unit="%">50%</number> magic damage</magicDamage>.<br>And&nbsp;more',
  );
  assert.equal(textOf(pieces), "Deals 50% magic damage.And\u00a0more");
  assert.equal(typeof pieces[1] === "object" && pieces[1].tag, "magicdamage");
  const [number] = typeof pieces[1] === "object" ? pieces[1].children : [];
  assert.deepEqual(typeof number === "object" && number.number, {
    of: "Total",
    times: 100,
    unit: "%",
  });
});

test("a tag that is never closed ends with the one around it", () => {
  const pieces = readMarkup("<passive>One<keyword>two</passive> three</b>");
  assert.equal(textOf(pieces), "Onetwo three");
  assert.deepEqual(pieces.at(-1), " three");
});

test("a word that says what it is about keeps that", () => {
  const [, word] = readMarkup('Grant <card of="01DE012">Garen</card> <b>it</b>');
  assert.deepEqual(typeof word === "object" && [word.tag, word.of], ["card", "01DE012"]);
  const [plain] = readMarkup("<b>it</b>");
  assert.equal(typeof plain === "object" && plain.of, undefined);
});

const wearer = { rank: 2, ranks: 3, level: 11, has: (stat: string) => (stat === "ap" ? 100 : 2) };

test("what a formula comes to", () => {
  const numbers: Numbers = {
    values: { Base: [10, 20, 30] },
    formulas: {
      Total: { text: "", parts: [{ values: [10, 20, 30] }, { by: "ap", values: [0.5] }] },
      ByRank: { text: "", parts: [{ values: [10, 20, 30] }] },
      ByLevel: {
        text: "",
        parts: [{ levels: Array.from({ length: 18 }, (_, index) => index + 1) }],
      },
      Both: { text: "", parts: [{ by: "ap*stacks", values: [0.1] }] },
    },
  };
  assert.equal(resultOf("Total", numbers, wearer), 70);
  assert.equal(resultOf("ByLevel", numbers, wearer), 11);
  assert.equal(resultOf("Both", numbers, wearer), 20);
  assert.equal(resultOf("ByRank", numbers, wearer), undefined, "its text already says so");
  assert.equal(resultOf("Base", numbers, wearer), undefined, "a value is no formula");
});

test("numbers are as short as in the game", () => {
  assert.deepEqual([185.4, 62.55, 1.755, 7, 0].map(written), ["185", "62.5", "1.75", "7", "0"]);
  assert.equal(hastened(10, 100), 5);
  assert.deepEqual(
    [amountOf("critChance", 0.25), amountOf("health", 300), amountOf("healthRegen", 0.5)],
    ["25%", "300", "2.5"],
  );
});

test("the highest rank at a level", () => {
  assert.deepEqual(
    [1, 2, 3, 9, 18].map((level) => highestRank("Q", 5, level)),
    [1, 1, 2, 5, 5],
  );
  assert.deepEqual(
    [1, 6, 11, 16].map((level) => highestRank("R", 3, level)),
    [1, 1, 2, 3],
  );
});

test("a list with a number per rank in a text", () => {
  assert.deepEqual(ranksIn("for 1/1.5/2 seconds", 3), {
    before: "for ",
    numbers: ["1", "1.5", "2"],
    after: " seconds",
  });
  assert.equal(ranksIn("for 1/1.5/2 seconds", 5), undefined);
  assert.equal(ranksIn("for 2 seconds", 5), undefined);
});
