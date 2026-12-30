// The lists of guardians, boards, card backs, emotes and icons of the Runeterra cards page: their order, their
// filters, and what belongs to the same collection.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Filters, ThingKind } from "../../src/extensions/cards/state/address.ts";
import type { Collectible } from "../../src/extensions/cards/state/files.ts";
import { libraryOf } from "./fixture.ts";

const lists = await import("../../src/extensions/cards/state/lists.ts");
const { alongWith, collectionOf } = await import(
  "../../src/extensions/cards/state/collectibles.ts"
);

const thing = (id: string, name: string, more: Partial<Collectible> = {}): Collectible => ({
  id,
  name,
  description: "",
  collection: null,
  rarity: "common",
  price: null,
  released: null,
  isLegacy: false,
  isFree: false,
  isCollectible: true,
  picture: "art.png",
  ...more,
});

const library = libraryOf({
  guardians: [
    thing("g1", "Silverwing", { released: "2020-01-24", isFree: true }),
    thing("g2", "Infernal Poro", { released: "2022-05-25", collection: "INFERNAL", price: 590 }),
    thing("g3", "Without a day", { rarity: "epic" }),
    thing("g4", "None", { released: "2023-01-01", isCollectible: false }),
    thing("g5", "An old one", { released: "2020-01-24", isLegacy: true }),
  ],
  boards: [
    thing("b1", "Magma Chamber", { released: "2022-03-30", collection: "INFERNAL", price: 990 }),
    thing("b2", "Stage", { collection: "K/DA", rarity: "legendary" }),
    thing("b3", "Made for a test", { collection: "INFERNAL", isCollectible: false }),
  ],
  icons: [
    { ...thing("i1", "Ember", { collection: "INFERNAL" }), region: "Noxus" },
    { ...thing("i2", "Poro"), region: null },
  ],
  regions: [
    { id: "Demacia", name: "Demacia" },
    { id: "Noxus", name: "Noxus" },
  ],
});

const found = (kind: ThingKind, filters: Filters = {}, text = "") =>
  lists
    .foundIn(library, lists.entriesOf(library, kind), { kind, filters, text })
    .map(({ id }) => id);

test("the newest come first, then what has no day, and last what nobody can own", () => {
  assert.deepEqual(found("guardians"), ["g2", "g5", "g1", "g3", "g4"]);
});

test("what nobody can own has a heading of its own", () => {
  const groups = lists.groupsOf("guardians", library.lists.guardians.value);
  assert.deepEqual(
    groups.map(({ id, kind, things }) => [id, kind, things.length]),
    [
      ["guardians", "guardians", 4],
      ["unowned", "guardians", 1],
    ],
  );
});

test("the filters look at the rarity, the store, the time and the region", () => {
  assert.deepEqual(found("guardians", { rarity: ["epic"] }), ["g3"]);
  assert.deepEqual(found("guardians", { store: ["1"] }), ["g2"]);
  assert.deepEqual(found("guardians", { legacy: ["1"] }), ["g5"]);
  assert.deepEqual(found("icons", { region: ["Noxus"] }), ["i1"]);
});

test("a collection is picked by the id of anything in it, also of another kind", () => {
  assert.equal(collectionOf(library, "b1"), "INFERNAL");
  assert.equal(collectionOf(library, "g1"), null);
  assert.equal(collectionOf(library, "gone"), undefined);
  assert.deepEqual(found("guardians", { collection: ["b1"] }), ["g2"]);
  assert.deepEqual(found("boards", { collection: ["g2"] }), ["b1", "b3"]);
  assert.deepEqual(found("guardians", { collection: ["gone"] }), []);
});

test("the text finds the name of a collection too", () => {
  assert.deepEqual(found("guardians", {}, "infernal"), ["g2"]);
  assert.deepEqual(found("boards", {}, "k/da"), ["b2"]);
});

test("a filter offers each collection once, and only what the version has", () => {
  assert.deepEqual(lists.choicesOf(library, "guardians", "collection"), ["g2"]);
  assert.deepEqual(lists.choicesOf(library, "collection", "collection"), ["g2", "b2"]);
  assert.deepEqual(lists.choicesOf(library, "boards", "rarity"), ["common", "legendary"]);
  assert.deepEqual(lists.choicesOf(library, "icons", "region"), ["Noxus"]);
  assert.deepEqual(lists.choicesOf(library, "guardians", "store"), ["1"]);
  assert.deepEqual(lists.choicesOf(library, "icons", "store"), []);
});

test("a page has the others of its collection, without itself and what nobody can own", () => {
  const along = (one: Collectible) =>
    alongWith(library, one).map(({ kind, things }) => [kind, things.map(({ id }) => id)]);
  assert.deepEqual(along(library.lists.guardians.value[1]), [
    ["boards", ["b1"]],
    ["icons", ["i1"]],
  ]);
  assert.deepEqual(along(library.lists.guardians.value[0]), []);
});
