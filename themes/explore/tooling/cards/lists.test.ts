// What the filters and the typed text leave of the lists of the Runeterra cards page, in which order and
// under which headings.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Filters, ThingKind } from "../../src/extensions/cards/state/address.ts";
import type { Card } from "../../src/extensions/cards/state/files.ts";
import { libraryOf } from "./fixture.ts";

const lists = await import("../../src/extensions/cards/state/lists.ts");
const names = await import("../../src/extensions/cards/state/names.ts");
const { readable } = await import("../../src/lib/runeterra.ts");

const card = (id: string, name: string, more = {}) => ({
  id,
  name,
  type: "unit",
  rarity: "common",
  isCollectible: true,
  cost: 1,
  regions: ["Demacia"],
  set: "Set1",
  keywords: [],
  subtypes: [],
  description: "",
  levelUp: null,
  picture: "art.png",
  ...more,
});

const library = libraryOf({
  cards: [
    card("A", "Élite Guard", { cost: 4, keywords: ["SpellOverwhelm"] }),
    card("B", "Dragon", { cost: 9, set: "npe", subtypes: ["Dragon"] }),
    card("C", "Barrier Mage", { cost: 2, regions: ["Ionia", "Demacia"], description: "An elite" }),
    card("D", "Token", { isCollectible: false, rarity: null, type: null }),
    card("E", ""),
    card("F", "Not drawn", { cost: 0, picture: null, regions: [], set: "Labs" }),
  ],
  powers: [
    { id: "P1", name: "Rare one", kind: "champion", rarity: "rare", isListed: true },
    { id: "P2", name: "Common one", kind: "champion", rarity: "common", isListed: true },
    { id: "P3", name: "Hidden", kind: "champion", rarity: "common", isListed: false },
    { id: "P4", name: "Of a foe", kind: "foe", rarity: "epic", isListed: false },
  ],
  adventures: [
    { id: "a1", name: "TEN", kind: "adventure", stars: 10, region: "Ionia", description: "" },
    { id: "a2", name: "HALF", kind: "adventure", stars: 2.5, region: null, description: "" },
    { id: "a3", name: "CHALLENGE 1", kind: "monthly", stars: null, region: null, description: "" },
  ],
  keywords: [
    { id: "Overwhelm", name: "Overwhelm" },
    { id: "SpellOverwhelm", name: "Overwhelm" },
  ],
  sets: [
    { id: "Set1", name: "Foundations" },
    { id: "npe", name: "Foundations" },
    { id: "Labs", name: "" },
  ],
  regions: [
    { id: "Demacia", name: "Demacia" },
    { id: "Ionia", name: "Ionia" },
    { id: "Noxus", name: "Noxus" },
  ],
  words: [{ id: "Dragon", name: "DRAGON", kind: "subtypes" }],
});

const found = (kind: ThingKind, filters: Filters = {}, text = "") =>
  lists
    .foundIn(library, lists.entriesOf(library, kind), { kind, filters, text })
    .map(({ id }) => id);

test("cards go by their cost, those without a picture last, those without a name not at all", () => {
  assert.deepEqual(found("cards"), ["D", "C", "A", "B", "F"]);
});

test("a filter takes any of its ids, and every filter has to fit", () => {
  assert.deepEqual(found("cards", { region: ["Ionia", "Noxus"] }), ["C"]);
  assert.deepEqual(found("cards", { region: ["Demacia"], cost: ["4", "8"] }), ["A", "B"]);
  assert.deepEqual(found("cards", { type: ["spell"] }), []);
});

test("sets and keywords with the same name are one", () => {
  assert.deepEqual(found("cards", { set: ["Set1"] }), ["D", "C", "A", "B"]);
  assert.deepEqual(found("cards", { keyword: ["Overwhelm"] }), ["A"]);
});

test("the text finds names first, then texts and tribes, without accents", () => {
  assert.deepEqual(found("cards", {}, " elite"), ["A", "C"]);
  assert.deepEqual(found("cards", {}, "drag"), ["B"]);
});

test("powers that the game does not list come last", () => {
  assert.deepEqual(found("powers", { source: ["champion"] }), ["P2", "P1", "P3"]);
});

test("adventures go by their stars", () => {
  assert.deepEqual(found("adventures"), ["a2", "a1", "a3"]);
  assert.deepEqual(found("adventures", { stars: ["2"] }), ["a2"]);
});

test("a heading without things is left out", () => {
  const groups = lists.groupsOf("cards", library.lists.cards.value.slice(0, 2));
  assert.deepEqual(
    groups.map(({ id }) => id),
    ["collectible"],
  );
  const all = lists.groupsOf("adventures", library.lists.adventures.value);
  assert.deepEqual(
    all.map(({ id, things }) => [id, things.length]),
    [
      ["adventures", 2],
      ["monthly", 1],
    ],
  );
});

test("a filter offers what the version has", () => {
  assert.deepEqual(lists.choicesOf(library, "cards", "region"), ["Demacia", "Ionia"]);
  assert.deepEqual(lists.choicesOf(library, "powers", "rarity"), ["common", "rare", "epic"]);
  assert.deepEqual(lists.choicesOf(library, "adventures", "stars"), ["2", "10"]);
});

test("what came later has its own heading and its place in the filters, after the others", () => {
  const later = libraryOf({
    cards: [
      card("H", "Hero", { type: "hero", rarity: "mythic", regions: ["Camavor"], set: "Set9" }),
      card("S", "Spell", { type: "spell", set: "Labs" }),
    ],
    powers: [
      { id: "P1", name: "One", kind: "blessing", rarity: "mythic", isListed: true },
      { id: "P2", name: "Two", kind: "foe", rarity: null, isListed: true },
      { id: "P3", name: "Three", kind: "foe", rarity: "special", isListed: true },
    ],
    sets: [{ id: "Labs", name: "" }],
    words: [
      { id: "unit", name: "Unit", kind: "types" },
      { id: "spell", name: "Spell", kind: "types" },
      { id: "blessing", name: "BLESSINGS", kind: "source" },
    ],
  });
  // the Nexus is in the file as a card
  later.lists.cards.value.push(card("N", "Nexus", { type: null, set: null }) as unknown as Card);
  const choices = (kind: ThingKind, name: "type" | "rarity" | "region" | "set" | "source") =>
    lists.choicesOf(later, kind, name);
  assert.deepEqual(choices("cards", "type"), ["spell", "hero"]);
  assert.deepEqual(choices("cards", "rarity"), ["common", "mythic"]);
  assert.deepEqual(choices("cards", "region"), ["Camavor", "Demacia"]);
  assert.deepEqual(choices("cards", "set"), ["Set9"]);
  assert.deepEqual(choices("powers", "source"), ["blessing", "foe"]);

  const powers = lists.entriesOf(later, "powers").map(({ thing }) => thing);
  assert.deepEqual(
    powers.map(({ id }) => id),
    ["P3", "P1", "P2"],
  );
  assert.deepEqual(
    lists.groupsOf("powers", powers).map(({ id }) => id),
    ["source_foe", "source_blessing"],
  );
  const t = (key: string) => (key === "source_foe" ? "From foes" : key);
  assert.equal(names.kindText(t, later, "source", "foe"), "From foes");
  assert.equal(names.kindText(t, later, "source", "blessing"), "Blessings");
  assert.equal(names.kindText(t, later, "price", "moonShard"), "Moon shard");
});

test("a rarity that older files have no name for is called by the page until they do", () => {
  const named = libraryOf({ words: [{ id: "legendary", name: "LEGENDARY", kind: "rarities" }] });
  const t = (key: string) => `text: ${key}`;
  assert.equal(names.rarityText(t, named, "legendary"), "Legendary");
  assert.equal(names.rarityText(t, libraryOf({}), "legendary"), "text: rarity_legendary");
  assert.equal(names.rarityText(t, libraryOf({}), "special"), "text: encounter_special");
  assert.equal(names.rarityText(t, libraryOf({}), "mythic"), "Mythic");
});

test("words in capitals are written as other words are", () => {
  assert.equal(readable("SEA MONSTER", "en"), "Sea monster");
  assert.equal(readable("Champion", "en"), "Champion");
  assert.equal(readable("普通", "zh-CN"), "普通");
  assert.equal(names.wordFor(library, "subtypes", "Dragon"), "Dragon");
  assert.equal(names.wordFor(library, "subtypes", "Gone"), "Gone");
});

test("a text that is not translated says so", () => {
  window.CD.lang = "zh-CN";
  assert.equal(names.langOf(library, "THE LETTER"), "en");
  assert.equal(names.langOf(library, "+1|+1"), undefined);
  assert.equal(names.langOf(library, "给一个友军 +1"), undefined);
  window.CD.lang = "nl";
  assert.equal(names.langOf(libraryOf({}, "en"), "THE LETTER"), "en");
  window.CD.lang = "en";
});
