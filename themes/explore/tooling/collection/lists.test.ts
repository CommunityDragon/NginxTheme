// The lists of the collection: levels, order, headings, filters, and what is new in the files.
import assert from "node:assert/strict";
import { test } from "node:test";
import { computed, signal } from "@preact/signals";
import type { Collectible } from "../../src/lib/tft-collection.ts";
import "../list-library.ts";

const { levelWith, looksOf } = await import("../../src/extensions/collection/state/library.ts");
const { alikeOf, choicesOf, entriesOf, filtersOf, groupsOf } = await import(
  "../../src/extensions/collection/state/lists.ts"
);
const { createEnglish } = await import("../../src/extensions/collection/state/english.ts");
const { soundsIn } = await import("../../src/extensions/collection/state/sounds.ts");
type Kind = Parameters<typeof entriesOf>[0];

/** a thing as the files have it */
const thing = (key: string, itemId: number, more: Partial<Collectible> = {}): Collectible => ({
  key,
  id: `id-${key}`,
  itemId,
  name: `The ${key}`,
  description: null,
  rarity: "standard",
  stars: null,
  picture: `tft/plugins/gamefeatures/x_${key}/content/t_${key}.png`,
  icon: null,
  tags: [],
  ...more,
});
const family = (id: number, key: string, name = key) => ({ id, key, name });

const looks = (kind: Kind, things: Collectible[]) => looksOf((key) => `(${key})`, kind, things);
const entries = (kind: Kind, things: Collectible[], english = "") =>
  entriesOf(kind, looks(kind, things), () => ({ english }));
const headings = (kind: Kind, things: Collectible[], text = "") =>
  groupsOf(entries(kind, things), { kind, filters: {}, text }).map((group) => [
    group.name || group.id,
    group.things.map((listed) => listed.thing.id),
  ]);

const FOX = { species: family(3, "fox", "Fox") };
const LEGENDS = [
  thing("fox_red_tier3", 7003, { ...FOX, stars: 3 }),
  thing("fox_red_tier1", 7001, { ...FOX, stars: 1 }),
  thing("fox_red_tier2", 7002, { ...FOX, stars: 2 }),
  thing("chibiahri_base_classic", 9001, { species: family(5, "ahri", "Ahri"), rarity: "mythic" }),
  thing("styletwolux_a", 9900, { species: family(4, "lux", "Lux"), rarity: "legendary" }),
];

test("the levels of a legend are one thing, the lowest first", () => {
  const [fox] = looks("legends", LEGENDS);
  assert.deepEqual(
    [fox.id, fox.number, fox.levels.map(({ stars }) => stars)],
    ["fox_red", 7001, [1, 2, 3]],
  );
});

test("a level is found by its key and by its number", () => {
  const all = looks("legends", LEGENDS);
  for (const key of ["fox_red_tier2", "FOX_RED_TIER2", "7002"]) {
    const found = levelWith(all, key);
    assert.deepEqual([found?.look.id, found?.level.stars], ["fox_red", 2], key);
  }
  assert.equal(levelWith(all, "7009"), undefined);
});

test("what has no name is called by its kind and number, or as its other levels", () => {
  const [emote] = looks("emotes", [thing("10096", 10096, { name: null })]);
  assert.equal(emote.name, "(emote) 10096");
  const nameless = thing("star_tier1", 1, { name: null, stars: 1 });
  const [boom] = looks("booms", [nameless, thing("star_tier3", 3, { name: "Star", stars: 3 })]);
  assert.equal(boom.name, "Star");
});

test("legends stand under how they are drawn, and a new way stands with the animals", () => {
  const next = thing("stylethreejinx_a", 9999, { species: family(80, "jinx", "Jinx") });
  assert.deepEqual(headings("legends", [...LEGENDS, next]), [
    ["legends", ["stylethreejinx_a", "fox_red"]],
    ["chibis", ["chibiahri_base_classic"]],
    ["unbound", ["styletwolux_a"]],
  ]);
});

const ARENAS = [
  thing("den", 22, { group: family(1, "fates", "Fates") }),
  thing("stage", 30, { group: family(9, "remix", "Remix Rumble") }),
  thing("lost", 90, { group: null }),
];

test("arenas are in the game's groups, the newest first, and one without a group is with the others", () => {
  assert.deepEqual(headings("arenas", ARENAS), [
    ["Remix Rumble", ["stage"]],
    ["Fates", ["den"]],
    ["others", ["lost"]],
  ]);
  assert.deepEqual(headings("arenas", ARENAS, "the"), [["arenas", ["stage", "den", "lost"]]]);
});

test("a list whose things are all in one group has one heading and no filter for it", () => {
  const all = { group: family(1, "all", "All") };
  const booms = [thing("a", 1, all), thing("b", 2, { ...all, rarity: "mythic" })];
  assert.deepEqual(headings("booms", booms), [["booms", ["b", "a"]]]);
  assert.deepEqual(filtersOf("booms", entries("booms", booms)), ["rarity"]);
  assert.deepEqual(alikeOf(entries("booms", booms), looks("booms", booms)[0]), []);
});

test("a rarity that is new can be picked, after those that are known", () => {
  const things = [...LEGENDS, thing("comet", 9999, { rarity: "celestial" })];
  const ask = { kind: "legends" as const, filters: {} };
  assert.deepEqual(
    choicesOf(entries("legends", things), "rarity", ask).map(({ id }) => id),
    ["mythic", "legendary", "standard", "celestial"],
  );
});

test("a filter offers what the other filters leave", () => {
  const list = entries("legends", LEGENDS);
  const ask = { kind: "legends" as const, filters: { rarity: ["mythic"] } };
  assert.deepEqual(choicesOf(list, "of", ask), [{ id: "ahri", name: "Ahri" }]);
  assert.deepEqual(choicesOf(list, "feature", ask), []);
  assert.deepEqual(filtersOf("legends", list), ["of", "rarity"]);
});

test("the filters keep their place while a list is on its way", () => {
  assert.deepEqual(filtersOf("legends", []), ["of", "rarity", "feature"]);
  assert.deepEqual(filtersOf("icons", []), []);
});

test("the text is looked for in the species, the features, the keys and the English name", () => {
  const tagged = thing("den", 22, { tags: [{ key: "soundtrack", name: "Eigene Musik" }] });
  const found = (kind: Kind, things: Collectible[], text: string, english = "") =>
    groupsOf(entries(kind, things, english), { kind, filters: {}, text }).flatMap((group) =>
      group.things.map((listed) => listed.thing.id),
    );
  assert.deepEqual(found("legends", LEGENDS, "ahri"), ["chibiahri_base_classic"]);
  assert.deepEqual(found("legends", LEGENDS, "7003"), ["fox_red"]);
  assert.deepEqual(found("arenas", [tagged], "musik"), ["den"]);
  assert.deepEqual(found("arenas", [tagged], "spider"), []);
  assert.deepEqual(found("arenas", [tagged], "spider", "Spider's Den"), ["den"]);
});

test("the English names are loaded once somebody types on a page in another language", async (t) => {
  const names = [
    { kind: "arena", key: "den", name: "Bau", english: "Spider's Den", search: ["spinnenbau"] },
  ];
  const fetched = t.mock.method(globalThis, "fetch", async () => Response.json({ names }));
  const [den] = looks("arenas", [thing("den", 22)]);
  const text = signal("");
  const options = { version: "tft/latest", locale: signal("de_de"), text };
  const englishOf = createEnglish(options, new AbortController().signal);
  const shown = computed(() => englishOf("arenas", den));

  assert.deepEqual([shown.value.english ?? "", fetched.mock.callCount()], ["", 0]);
  text.value = "s";
  text.value = "sp";
  await new Promise((done) => setTimeout(done, 20));
  assert.deepEqual([shown.value.english ?? "", fetched.mock.callCount()], ["Spider's Den", 1]);
  assert.deepEqual(shown.value.search, ["spinnenbau"]);
});

test("sounds are found by the number, and of a boom by the folder of its picture", () => {
  const lists = [
    { id: "tactician_fox", kind: "tactician", itemIds: [7001, 7002] },
    { id: "arena_fox", kind: "arena", itemIds: [7001] },
    { id: "x_donuts", kind: "boom" },
    { id: "robot", kind: "robot", itemIds: [7001] },
  ];
  assert.equal(soundsIn(lists, "legends", thing("fox_tier1", 7001)), "tactician_fox");
  assert.equal(soundsIn(lists, "booms", thing("donuts", 7001)), "x_donuts");
  assert.equal(soundsIn(lists, "portals", thing("donuts", 7001)), undefined);
});
