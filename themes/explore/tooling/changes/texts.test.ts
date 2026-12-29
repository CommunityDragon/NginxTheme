// The texts of a patch: reading, searching, filtering and laying them out
// (src/extensions/changes/state/texts.ts, text-sections.ts, text-markup.ts, text-sides.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createKeyReader } from "../../src/extensions/changes/state/text-keys.ts";
import { plainText, sidesOf } from "../../src/extensions/changes/state/text-markup.ts";
import { firstRows, sectionsOf } from "../../src/extensions/changes/state/text-sections.ts";
import { textSides } from "../../src/extensions/changes/state/text-sides.ts";
import {
  createTextSearch,
  narrowed,
  readTexts,
  type TextFilters,
  type Title,
  withOwnTitles,
} from "../../src/extensions/changes/state/texts.ts";

const subjectOf = createKeyReader({
  champions: [
    { key: "ahri", id: 103 },
    { key: "zoe", id: 142 },
  ],
  runes: new Set(),
  augments: new Set(),
});

const entries = readTexts(
  {
    added: {
      item_9001_name: "Boots of Tests",
      item_9001_tooltip: "Gives <speed>@Speed@ Move Speed</speed>",
      item_9001_description: "",
      item_9002_tooltip: "No name",
      spell_zoeq_name: "Paddle Star!",
      summoner_icon_title_1: "Café Icon",
      summoner_icon_title_2: "Café Icon",
      "{09c5ebc449}": "Nobody knows",
      generatedtip_item_9001_tooltip: "Boots of Tests Gives Move Speed",
    },
    changed: { spell_ahriw_tooltip: { from: "Old words", to: "New words" } },
    removed: { spell_ahriq_name: "Orb" },
  },
  subjectOf,
);

const titles = withOwnTitles(
  entries,
  new Map<string, Title>([
    ["champions/ahri", { name: "Ahri" }],
    ["champions/zoe", { name: "Zoé" }],
    ["champions/ahri/Q", { name: "Orb of Deception" }],
  ]),
);
const EVERY: TextFilters = { group: "", fate: "", hasGenerated: false };
const byName = (one: string, other: string) => one.localeCompare(other, "en");
const sections = (filters = EVERY) => sectionsOf(narrowed(entries, filters).shown, titles, byName);

test("the numbers beside a filter say what picking it leaves", () => {
  const all = narrowed(entries, EVERY);
  assert.equal(all.shown.length, 10);
  assert.equal(all.generated, 1);
  assert.deepEqual(
    [...all.fates],
    [
      ["added", 8],
      ["changed", 1],
      ["removed", 1],
    ],
  );

  const champions = narrowed(entries, { ...EVERY, group: "champions", fate: "added" });
  assert.equal(champions.shown.length, 1);
  // the other groups keep the numbers of this fate, the other fates those of this group
  assert.equal(champions.groups.get("items"), 4);
  assert.equal(champions.fates.get("changed"), 1);
  assert.equal(champions.generated, 0);
});

test("combined tooltips only when asked for", () => {
  assert.equal(narrowed(entries, { ...EVERY, hasGenerated: true }).shown.length, 11);
});

test("a search finds keys, words and names, without accents or tags", () => {
  const found = createTextSearch(entries, titles);
  const keys = (word: string) => found(word).map(({ key }) => key);

  assert.equal(found("  ").length, entries.length);
  assert.deepEqual(keys("cafe"), ["summoner_icon_title_1", "summoner_icon_title_2"]);
  assert.deepEqual(keys("zoe"), ["spell_zoeq_name"]);
  assert.deepEqual(keys("orb of dec"), ["spell_ahriq_name"]);
  assert.deepEqual(keys("old words"), ["spell_ahriw_tooltip"]);
  assert.deepEqual(keys("9002"), ["item_9002_tooltip"]);
  assert.deepEqual(keys("<speed>"), []);
});

test("groups in the page's order, champions by name and abilities by key", () => {
  const all = sections();
  assert.deepEqual(
    all.map(({ group, count, rowCount }) => [group, count, rowCount]),
    [
      ["champions", 3, 3],
      ["items", 4, 4],
      ["collection", 2, 1],
      ["unnamed", 1, 1],
    ],
  );
  const [ahri, zoe] = all[0].cards;
  assert.equal(ahri.title?.name, "Ahri");
  assert.deepEqual(
    ahri.parts.map(({ slot }) => slot),
    ["Q", "W"],
  );
  assert.equal(zoe.title?.name, "Zoé");
});

test("an item takes its name from its own texts, or shows its number", () => {
  const [{ parts }] = sections()[1].cards;
  assert.deepEqual(
    parts.map(({ title }) => title),
    [{ name: "Boots of Tests" }, { name: "9002", isNumber: true }],
  );
  // an empty text is the last of its item
  assert.equal(parts[0].rows.at(-1)?.keys[0], "item_9001_description");
});

test("the same text is one row with every key", () => {
  const [{ parts }] = sections()[2].cards;
  assert.deepEqual(parts[0].rows[0].keys, ["summoner_icon_title_1", "summoner_icon_title_2"]);
});

test("the first rows, with no empty cards around them", () => {
  const { cards } = sections()[0];
  const shown = firstRows(cards, 2);
  assert.equal(shown.length, 1);
  assert.equal(shown[0].parts.length, 2);
  assert.equal(firstRows(cards, 100).length, cards.length);
});

test("markup as words", () => {
  assert.equal(
    plainText(
      "<mainText><b>Q</b> hits<br><br><br><br>%i:scaleAP% {{ Item_Keyword_OnHit }}</mainText>",
    ),
    "Q hits\n\n@Item_Keyword_OnHit@",
  );
});

test("the markup itself when only that changed", () => {
  assert.deepEqual(sidesOf("<b>Hit</b>", "<i>Hit</i>"), { from: "<b>Hit</b>", to: "<i>Hit</i>" });
  assert.deepEqual(sidesOf("<b>Hit</b>", "Hits"), { from: "Hit", to: "Hits" });
});

test("both sides of a change, with what is far from it apart", () => {
  const long = Array.from({ length: 40 }, (_, index) => `w${index}`).join(" ");
  const { old, now } = textSides(`${long} old`, `${long} new`);

  assert.deepEqual(
    old.map(({ kind }) => kind),
    ["far", "same", "only"],
  );
  assert.equal(old.map(({ text }) => text).join(""), `${long} old`);
  assert.equal(now.map(({ text }) => text).join(""), `${long} new`);
  assert.equal(now.at(-1)?.kind, "only");
});
