// Which languages the changes of a game are asked in (src/extensions/changes/state/own-names.ts), and what the
// filter finds in them (state/fitting.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { PatchChanges } from "../../src/extensions/changes/state/files.ts";

Object.assign(globalThis, { window: { CD: { lang: "de", disabledExtensions: {} } } });
const { localeOfNames } = await import("../../src/extensions/changes/state/own-names.ts");
const { goneThings, isAnythingFitting } = await import(
  "../../src/extensions/changes/state/fitting.ts"
);

const patch: PatchChanges = {
  patch: "7.11.16",
  previous: "7.10.15",
  new: [
    {
      kind: "relics",
      list: [
        {
          id: 0,
          key: "crown",
          name: { en: "Crown", own: "Krone" },
          about: { en: "Epic", own: "Episch" },
        },
      ],
      removed: [{ id: 0, key: "old", name: { en: "Old Relic", own: "Altes Relikt" } }],
    },
  ],
  numbers: [{ kind: "champions", entries: [{ key: "ahri", name: { en: "Ahri" }, parts: [] }] }],
};

test("the filter finds both names, and what is gone", () => {
  for (const word of ["krone", "CROWN", "episch", "relikt", "ahri", ""]) {
    assert.ok(isAnythingFitting(patch, word), word);
  }
  assert.ok(!isAnythingFitting(patch, "zzzz"));
  assert.equal(goneThings(patch, "krone").length, 0);
});

test("only languages the game has are asked for", () => {
  for (const game of ["lol", "tft", "val", "2xko", "lor"]) {
    assert.equal(localeOfNames(game), "de_de");
  }
});

test("the lists have English and Simplified Chinese already", () => {
  const { CD } = window;
  for (const [lang, locale] of [
    ["en", ""],
    ["zh-CN", ""],
    ["zh-TW", "zh_tw"],
  ]) {
    CD.lang = lang;
    for (const game of ["lol", "val", "2xko", "lor"]) {
      assert.equal(localeOfNames(game), locale, `${game} ${lang}`);
    }
  }
  CD.lang = "de";
});
