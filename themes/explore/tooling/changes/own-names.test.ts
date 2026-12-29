// The games' own names in the page's language (src/extensions/changes/state/own-names.ts), and what the
// filter finds with them (state/fitting.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { PatchChanges } from "../../src/extensions/changes/state/files.ts";

Object.assign(globalThis, { window: { CD: { lang: "de", disabledExtensions: {} } } });
const { historyWithOwnNames, localeOfNames, readNames, withOwnNames } = await import(
  "../../src/extensions/changes/state/own-names.ts"
);
const { goneThings, isAnythingFitting } = await import(
  "../../src/extensions/changes/state/fitting.ts"
);

const thing = (key: string, en: string) => ({ id: 0, key, name: { en } });

const patch = {
  patch: "7.11.16",
  previous: "7.10.15",
  new: [
    {
      kind: "relics",
      list: [{ ...thing("crown", "Crown"), about: { en: "Epic" } }, thing("disc", "Disc")],
      removed: [thing("old", "Old Relic")],
    },
  ],
  numbers: [
    {
      kind: "champions",
      entries: [
        {
          key: "ahri",
          name: { en: "Ahri" },
          parts: [
            {
              slot: "star 2",
              key: "charm",
              name: { en: "Charm" },
              changes: [{ what: "deck", from: null, to: [thing("fox", "Fox")] }],
            },
          ],
        },
      ],
    },
  ],
} as unknown as PatchChanges;

const now = readNames([
  { kind: "relic", key: "crown", name: "Krone", english: "Crown", about: "Episch" },
  // the game has no German name for it
  { kind: "relic", key: "disc", name: "Disc" },
  { kind: "power", key: "charm", name: "Bezaubern", english: "Charm" },
  { kind: "card", key: "fox", name: "Fuchs", english: "Fox" },
]);
const before = readNames([
  { kind: "relic", key: "old", name: "Altes Relikt", english: "Old Relic" },
]);
const named = withOwnNames(patch, now, before);

test("names come in the page's language where the game has them", () => {
  const [crown, disc] = named.new[0].list;
  assert.deepEqual(crown.name, { en: "Crown", own: "Krone" });
  assert.deepEqual(crown.about, { en: "Epic", own: "Episch" });
  assert.deepEqual(disc.name, { en: "Disc" });
});

test("what is gone has its name of the version before", () => {
  assert.deepEqual(goneThings(named)[0].thing.name, { en: "Old Relic", own: "Altes Relikt" });
});

test("powers and the cards of a deck have theirs", () => {
  const [part] = named.numbers[0].entries[0].parts;
  assert.equal(part.name?.own, "Bezaubern");
  assert.deepEqual(part.changes[0].to, [
    { ...thing("fox", "Fox"), name: { en: "Fox", own: "Fuchs" } },
  ]);
});

test("a history has the names of its newest patch", () => {
  const moments = [
    { patch: "1.2", parts: [{ slot: "C", key: "Updraft", name: { en: "Updraft" }, changes: [] }] },
  ];
  const names = readNames([
    { kind: "agent", key: "Wind", name: "Jett", english: "Jett" },
    { kind: "ability", key: "Wind/Updraft", name: "Aufwind", english: "Updraft" },
  ]);
  const [{ parts }] = historyWithOwnNames("agents/wind", moments, names);
  assert.deepEqual(parts[0].name, { en: "Updraft", own: "Aufwind" });
});

test("the filter finds both names, and what is gone", () => {
  for (const word of ["krone", "CROWN", "episch", "relikt", "ahri", ""]) {
    assert.ok(isAnythingFitting(named, word), word);
  }
  assert.ok(!isAnythingFitting(named, "zzzz"));
  assert.equal(goneThings(named, "krone").length, 0);
});

test("only languages the game has are asked for", () => {
  assert.equal(localeOfNames("val"), "de_de");
  assert.equal(localeOfNames("lol"), "de_de");
  assert.equal(localeOfNames("tft"), "de_de");
  assert.equal(localeOfNames("lor"), "de_de");
});
