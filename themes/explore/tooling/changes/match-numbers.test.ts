// The numbers of a VALORANT match in the list of changes (src/lib/changes/match-numbers.ts), of a weapon
// and with a number that nobody has heard of.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import type { Change, Part } from "../../src/lib/changes/files.ts";

const CD = { lang: "en" };
Object.assign(globalThis, { window: { CD } });
const { buttonsTogether, isMatchNumber, labelLang, matchValue } = await import(
  "../../src/lib/changes/match-numbers.ts"
);
const { basisOf, labelOf } = await import("../../src/lib/changes/values.ts");
const { isRounds } = await import("../../src/lib/changes/match-rules.ts");

const wordsOf = (place: string, file: string): Record<string, string> =>
  JSON.parse(readFileSync(new URL(`../../src/${place}/i18n/${file}`, import.meta.url), "utf8"));
const english = wordsOf("lib/changes", "en.json");
const t = ((key: string, values: Record<string, string> = {}) =>
  (english[key] ?? key).replace(/\{(\w+)\}/g, (_, name) => values[name])) as never;

const change = (what: string, unit: string | undefined, sides: unknown[], more = {}): Change =>
  ({ what, name: { en: `File: ${what}` }, unit, from: sides[0], to: sides[1], ...more }) as Change;

const line = (one: Change) =>
  [labelOf(one, t), basisOf(one, t), matchValue(one, one.from, t), matchValue(one, one.to, t)].join(
    "|",
  );

test("a number has the page's word, and its unit", () => {
  assert.deepEqual(
    [
      change("fireRate", "shotsPerSecond", [[6.5], [7]]),
      change("zoom", "times", [[1.25], [1.5]]),
      change("price", "credits", [[2900], [3000]]),
      change("equip", "seconds", [[1], [0.75]]),
    ].map(line),
    ["Fire rate||6.5/s|7/s", "Zoom||1.25×|1.5×", "Price||2,900|3,000", "Equip time||1s|0.75s"],
  );
});

test("damage says where it hits and how far away", () => {
  const damage = (distance: unknown, ...sides: number[][]) =>
    line(change("damage", "damage", sides, { per: "hit", distance }));
  assert.equal(
    damage([0, 8], [40, 20, 17], [34, 17, 14]),
    "Damage|Head / Body / Legs · 0–8m|40 / 20 / 17|34 / 17 / 14",
  );
  assert.equal(
    damage([12, null], [9, 6, 5], [10, 6, 5]),
    "Damage|Head / Body / Legs · > 12m|9 / 6 / 5|10 / 6 / 5",
  );
  // a knife, at any distance
  assert.equal(damage([0, null], [50], [75]), "Damage||50|75");
});

test("what says little alone stands under its word", () => {
  assert.equal(
    line(change("spread.running", "degrees", [[2], [3]])),
    "Spread|Added by running|2°|3°",
  );
  assert.equal(line(change("spread.standing", "degrees", [[2], [3]])), "First shot spread||2°|3°");
  assert.equal(
    line(change("money.plant", "credits", [[200], [300]])),
    "Money|For planting the spike|200|300",
  );
});

test("words instead of numbers", () => {
  const word = (what: string, en: string) => matchValue(change(what, undefined, []), { en }, t);
  assert.deepEqual(
    [
      word("wallPenetration", "High"),
      word("type", "Air burst"),
      word("automatic", "Yes"),
      word("type", "Sideways"),
    ],
    ["High", "Air burst", "Yes", "Sideways"],
  );
});

test("a number nobody has heard of has the name in the file, and its language", () => {
  const heat = change("heat", "parsecs", [[2], [3]]);
  assert.equal(line(heat), "File: heat||2|3");
  CD.lang = "de";
  assert.equal(labelLang(heat, t), "en");
  assert.equal(labelLang(change("price", "credits", []), t), undefined);
  CD.lang = "en";
});

test("a number of a champion that brings its name is none of a match", () => {
  const range = change("stat.gazeRadius", undefined, [[100], [120]]);
  assert.ok(!isMatchNumber(range, t));
  assert.equal(labelOf(range, t), "File: stat.gazeRadius");
  assert.equal(basisOf(range, t), "");
  assert.equal(labelLang(range, t), undefined);
});

test("the rounds of VALORANT are no list of TFT's rounds", () => {
  assert.ok(isRounds({ what: "rounds.3", from: null, to: null }));
  const rounds = change("rounds.levelsToWin", "count", [[12], [13]]);
  assert.ok(!isRounds(rounds));
  assert.equal(line(rounds), "Levels to win||12|13");
});

test("what is the same for both mouse buttons is told once", () => {
  const rate = change("fireRate", "shotsPerSecond", [[6.5], [7]]);
  const zoom = change("zoom", "times", [[1], [2]]);
  const wall = change("wallPenetration", undefined, [{ en: "Low" }, { en: "High" }]);
  const parts: Part[] = [
    { changes: [wall] },
    { slot: "primary", changes: [rate] },
    { slot: "secondary", changes: [{ ...rate }, zoom] },
  ];
  assert.deepEqual(buttonsTogether(parts), [
    { changes: [wall, rate] },
    { slot: "secondary", changes: [zoom] },
  ]);
  const other = [
    { slot: "primary", changes: [rate] },
    { slot: "Q", changes: [rate] },
  ];
  assert.equal(buttonsTogether(other), other);
});

test("the words are those of the weapon's own page, in every language", () => {
  const RENAMED: Record<string, string> = { value_yes: "yes", value_no: "no" };
  const SHARED =
    /^(?:n_|type_|wallPenetration_|value_|(?:primary|secondary|perSecond|head|body|legs|money)$)/;
  for (const file of readdirSync(new URL("../../src/lib/changes/i18n/", import.meta.url))) {
    const [here, there] = ["lib/changes", "extensions/agents"].map((place) => wordsOf(place, file));
    const names = [...new Set([...Object.keys(here), ...Object.keys(there)])].filter((key) =>
      SHARED.test(key),
    );
    assert.deepEqual(
      names.map((key) => [key, here[key]]),
      names.map((key) => [key, there[RENAMED[key] ?? key]]),
      file,
    );
  }
});
