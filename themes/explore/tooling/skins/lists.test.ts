// The lists of the skins page: order, filters, headings and choices.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Library } from "../../src/extensions/skins/state/library.ts";
import { libraryOf } from "../list-library.ts";
import { smallPatch } from "./fixture.ts";

const {
  choicesOf,
  emotesOf,
  entriesOf,
  foundIn,
  groupsOf,
  ownAmong,
  skinsOf,
  skinsOfLine,
  thingsOfSet,
} = await import("../../src/extensions/skins/state/lists.ts");

const patch = smallPatch();
type Kind = Parameters<typeof entriesOf>[1];
type Question = Parameters<typeof foundIn>[1];

const ask = (kind: Kind, rest: Partial<Question> = {}): Question => ({
  kind,
  filters: {},
  text: "",
  ...rest,
});
const idsOf = (things: ReturnType<typeof foundIn>) => things.map(({ thing }) => thing.id);
const found = (kind: Kind, rest?: Partial<Question>) =>
  idsOf(foundIn(entriesOf(patch, kind), ask(kind, rest)));
const headings = (kind: Kind, rest?: Partial<Question>, library = patch) =>
  groupsOf(library, entriesOf(library, kind), ask(kind, rest)).map(({ id }) => id);

test("the newest skins come first, in a patch the rarest", () => {
  assert.deepEqual(found("skins"), [
    "62011",
    "62012",
    "62010",
    "103086",
    "103015",
    "103001",
    "62001",
  ]);
});

test("this year's patches each have a heading, older ones share that of their year", () => {
  assert.deepEqual(headings("skins"), ["16.24", "16.1", "2019", "older"]);
  assert.deepEqual(headings("icons"), ["16.24", "16.2", "2025", "older"]);
});

test("what comes with the next patch is before everything else", () => {
  const next = smallPatch("lol/pbe");
  const [, , , risen] = next.lists.skins.value;
  risen.since = "pbe";
  assert.deepEqual(headings("skins", {}, next), ["pbe", "16.24", "2019", "older"]);
});

test("a skin line that got a skin is on top, the others are by name", () => {
  assert.deepEqual(found("lines"), ["7", "12", "91"]);
  assert.deepEqual(headings("lines"), ["16.24", "all_lines"]);
});

test("what comes seldom has a heading for a year, but for what is new", () => {
  assert.deepEqual(headings("wards"), ["16.24", "2026", "2025"]);
});

test("banners are under what they are, the newest first", () => {
  assert.deepEqual(found("banners"), ["b2", "b1", "f1"]);
  assert.deepEqual(headings("banners"), ["type_banner", "type_flag"]);
});

test("a champion without a skin only shows to who looks for the champion, and then first", () => {
  assert.ok(!found("skins").includes("103000"));
  const ofAhri = ["103000", "103086", "103015", "103001"];
  assert.deepEqual(found("skins", { filters: { of: ["ahri"] } }), ofAhri);
  assert.deepEqual(headings("skins", { filters: { of: ["ahri"] } }), ["skins"]);
  assert.ok(found("skins", { text: "ahri" }).includes("103000"));
});

test("the text is looked for in the champion, the line, the set and the event too", () => {
  assert.deepEqual(found("skins", { text: "monkeyking zoo" }), []);
  assert.deepEqual(found("skins", { text: "star guardian" }), ["103015"]);
  assert.deepEqual(found("icons", { text: "hive" }), ["5000", "3000"]);
  assert.deepEqual(found("icons", { text: "worlds" }), ["5001"]);
  assert.deepEqual(found("emotes", { text: "ahri" }), ["1"]);
});

test("a filter offers what the others leave, and none for skins without a rarity", () => {
  const entries = entriesOf(patch, "skins");
  const ids = (name: Parameters<typeof choicesOf>[2], filters: Question["filters"] = {}) =>
    choicesOf(patch, entries, name, { kind: "skins", filters }).map(({ id }) => id);
  assert.deepEqual(ids("of"), ["ahri", "monkeyking"]);
  assert.deepEqual(ids("theme"), ["7", "91"]);
  assert.deepEqual(ids("rarity"), ["transcendent", "legendary", "epic", "none"]);
  assert.deepEqual(ids("patch"), ["16.24", "16.1", "9.18", "older"]);
  assert.deepEqual(ids("patch", { of: ["monkeyking"] }), ["16.24", "older"]);
  assert.deepEqual(found("skins", { filters: { rarity: ["none"], patch: ["16.24"] } }), ["62010"]);
});

test("skins are found by what they have of their own, those that do not say it are not", () => {
  assert.deepEqual(found("skins", { filters: { own: ["recall"] } }), ["103015"]);
  assert.deepEqual(found("skins", { filters: { own: ["sounds"] } }), ["62010", "103015"]);
  assert.deepEqual(found("skins", { filters: { own: ["sounds"], of: ["ahri"] } }), ["103015"]);
  assert.deepEqual(headings("skins", { filters: { own: ["sounds"] } }), ["16.24", "2019"]);
});

test("only what some skin of the patch has of its own is offered", () => {
  const kinds = ["voice", "recall", "effects"];
  assert.deepEqual(ownAmong(entriesOf(patch, "skins"), kinds), ["voice", "recall"]);
  assert.deepEqual(ownAmong(entriesOf(patch, "icons"), kinds), []);
});

test("a rarity and a prize that came later are after the others, and before what has none", () => {
  const later = libraryOf<Library>("lol/latest", {
    skins: ["mythical", "epic", null].map((rarity, i) => ({
      id: `${i}`,
      name: `Skin ${i}`,
      rarity,
      since: "17.2",
      lines: [],
    })),
    banners: ["scroll", "banner"].map((type) => ({ id: type, name: type, type, since: "17.2" })),
  });
  const skins = entriesOf(later, "skins");
  assert.deepEqual(
    skins.map(({ thing }) => thing.thing.id),
    ["1", "0", "2"],
  );
  const question = { kind: "skins", filters: {}, text: "" } as const;
  assert.deepEqual(
    choicesOf(later, skins, "rarity", question).map(({ id }) => id),
    ["epic", "mythical", "none"],
  );
  assert.deepEqual(
    groupsOf(later, entriesOf(later, "banners"), { ...question, kind: "banners" }).map(
      ({ id }) => id,
    ),
    ["type_banner", "type_scroll"],
  );
});

test("the files' pictures of rarities say nothing about the order", () => {
  const skins = ["epic", "legendary"].map((rarity) => ({
    id: rarity,
    name: rarity,
    rarity,
    since: "17.2",
    lines: [],
  }));
  const words = skins.map(({ id }) => ({ kind: "rarity", id, name: "", icon: `${id}.png` }));
  const library = libraryOf<Library>("lol/latest", { skins }, "17.2", words);
  assert.deepEqual(
    entriesOf(library, "skins").map(({ thing }) => thing.thing.id),
    ["legendary", "epic"],
  );
});

test("pages have what is theirs", () => {
  assert.deepEqual(idsOf(skinsOf(patch, "ahri")), ["103000", "103086", "103015", "103001"]);
  assert.deepEqual(idsOf(skinsOfLine(patch, "7")), ["62011"]);
  assert.deepEqual(idsOf(thingsOfSet(patch, "icons", "Hive")), ["5000", "3000"]);
  assert.deepEqual(idsOf(emotesOf(patch, "ahri")), ["1"]);
});
