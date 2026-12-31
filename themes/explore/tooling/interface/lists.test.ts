// The lists of the interface: their headings, their filters, what is found first, and a game mode that is new.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { ListedScreen, Picture } from "../../src/extensions/interface/state/files.ts";
import { known } from "../list-library.ts";

const { aboutThing, choicesOf, entriesOf, filtersOf, groupsOf, modeName, screenName } =
  await import("../../src/extensions/interface/state/lists.ts");
const { markNews } = await import("../../src/extensions/interface/state/library.ts");
type Question = Parameters<typeof groupsOf>[1];

const picture = (id: string, name: string, more: Partial<Picture> = {}): Picture => ({
  id,
  name,
  sheet: "game/assets/ux/sheet.png",
  width: 10,
  height: 10,
  screens: [],
  ...more,
});

const PICTURES = [
  picture("assets/ux/shop/marigold", "Marigold", { game: "lol", screens: ["shop"] }),
  picture("assets/ux/shop/coin", "Gold Coin", { game: "lol", screens: ["shop", "scores"] }),
  picture("assets/ux/fold/crane", "Paper Crane", { game: "lol", mode: "paperfold" }),
  picture("assets/ux/tft/goldbar", "Bar", { game: "tft", screens: ["shop"] }),
  picture("assets/ux/old/ring", "Ring"),
];

const question = (more: Partial<Question> = {}): Question => ({
  kind: "pictures",
  filters: {},
  text: "",
  game: "lol",
  ...more,
});
const entries = entriesOf("pictures", PICTURES);
const namesOf = (more?: Partial<Question>) =>
  groupsOf(entries, question(more)).map(({ id, things }) => [
    id,
    ...things.map(({ thing }) => thing.name),
  ]);

test("each game mode has its heading, also one that nobody knew of", () => {
  assert.deepEqual(namesOf(), [
    ["", "Marigold", "Gold Coin", "Ring"],
    ["paperfold", "Paper Crane"],
  ]);
  assert.equal(modeName(known("mode_paperfold"), "paperfold"), "Paperfold");
  assert.equal(modeName(known(), "cherry"), "text: mode_cherry");
  assert.equal(modeName(known()), "");
});

test("a page shows its own game, and what the files give no game is League's", () => {
  assert.deepEqual(namesOf({ game: "tft" }), [["", "Bar"]]);
  assert.deepEqual(namesOf({ filters: { game: ["tft"] } }), [["", "Bar"]]);
  assert.deepEqual(filtersOf("pictures", "lol"), ["game", "patch", "mode", "on"]);
  assert.deepEqual(filtersOf("pictures", "tft"), ["patch", "mode", "on"]);
  assert.deepEqual(filtersOf("screens", "tft"), ["patch", "mode"]);
});

test("what a patch did is said on each thing, and is a filter", () => {
  const things = PICTURES.map((thing) => ({ ...thing }));
  const [marigold, coin, crane, bar, ring] = things;
  markNews(things, { new: [crane.id, bar.id], changed: [coin.id], gone: ["assets/ux/old/key"] });
  assert.deepEqual(
    things.map(({ news }) => news),
    [undefined, "changed", "new", "new", undefined],
  );
  const marked = entriesOf("pictures", things);
  assert.deepEqual(choicesOf(marked, "patch", question()), ["changed", "new"]);
  assert.deepEqual(choicesOf(marked, "patch", question({ game: "tft" })), ["new"]);
  const found = groupsOf(marked, question({ filters: { patch: ["new"] } }));
  assert.deepEqual(
    found.map((group) => group.things.map(({ thing }) => thing.name)),
    [["Paper Crane"]],
  );

  const t = known("mode_paperfold");
  assert.equal(aboutThing(t, crane, "16.24"), "text: game_lol · Paperfold · text: patch_new");
  assert.equal(aboutThing(t, marigold, "16.24"), "text: game_lol");
  assert.equal(aboutThing(t, ring, ""), "text: game_lol");
});

test("a screen has pictures of both games", () => {
  assert.deepEqual(namesOf({ filters: { on: ["shop"] } }), [["", "Marigold", "Gold Coin", "Bar"]]);
});

test("a name that starts like the text comes before one with the text in it, and before a file's", () => {
  assert.deepEqual(namesOf({ text: "gold" }), [["", "Gold Coin", "Marigold"]]);
  assert.deepEqual(namesOf({ text: "coin gold" }), [["", "Gold Coin"]]);
  assert.deepEqual(namesOf({ text: "gold", game: "tft" }), [["", "Bar"]]);
  assert.deepEqual(namesOf({ text: "scores" }), [["", "Gold Coin"]]);
  assert.deepEqual(namesOf({ text: "nothing" }), []);
});

test("a filter offers what the others leave", () => {
  assert.deepEqual(choicesOf(entries, "game", question()), ["lol", "tft"]);
  assert.deepEqual(choicesOf(entries, "mode", question()), ["paperfold"]);
  assert.deepEqual(choicesOf(entries, "on", question()), ["shop", "scores"]);
  assert.deepEqual(choicesOf(entries, "on", question({ game: "tft" })), ["shop"]);
});

test("a screen is called by its id until the list of them is there", () => {
  const shop: ListedScreen = { id: "shop", name: "Item Shop", elements: 3, size: [1600, 1200] };
  assert.equal(screenName(new Map(), "shop"), "shop");
  assert.equal(screenName(new Map([["shop", shop]]), "shop"), "Item Shop");
});
