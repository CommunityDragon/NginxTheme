// What Runeterra's lists say on the sound page (src/extensions/sounds), and how the page of a card finds its own
// (src/extensions/cards): the champion here is invented, as every new one is new to the page.
import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { namesFrom } from "./names-from.ts";

const { eachPartner, levelOf } = await import("../../src/extensions/sounds/state/runeterra.ts");
const { hasSounds, soundsOf } = await import("../../src/extensions/cards/state/sounds.ts");
type Line = import("../../src/extensions/sounds/state/files.ts").Line;

afterEach(() => mock.restoreAll());

const card = (id: string, name: string, more: object = {}) => ({
  id,
  name,
  isChampion: false,
  levelUp: null,
  picture: `cards/${id}.png`,
  ...more,
});
const champion = (id: string, levelUp: string | null) =>
  card(id, "Vexora", { isChampion: true, levelUp: levelUp && { description: levelUp } });

const CARDS = [
  champion("19PL002", "I have seen 3 lanterns."),
  champion("19PL002T1", null),
  card("19PL002T2", "Vexora's Lantern"),
  card("19PL002T3", "The Lit Vexora"),
  card("19PL007", "Paper Golem"),
  card("19PL008", "Fold"),
];
const LISTS = [
  {
    id: "19PL002",
    kind: "champion",
    cards: ["19PL002", "19PL002T1", "19PL002T2", "19PL002T3"],
    forms: ["19PL002", "19PL002T3", "19PL002T1"],
    skins: ["19PL002_Night"],
    voice: 9,
  },
  { id: "19PL007", kind: "unit", cards: ["19PL007"], voice: 2, effects: 4 },
  { id: "19PL008", kind: "ritual", cards: ["19PL008"], effects: 1 },
  { id: "guardian_paper", kind: "guardian", guardians: ["golden", "plain"], effects: 3 },
  { id: "board_papercity", kind: "board", boards: ["unknown"], music: 2 },
  { id: "uisoundbank", kind: "interface", effects: 5 },
  { id: "lanternsbank", kind: "lanterns", effects: 5 },
  { id: "unnamed", kind: "unnamed", voice: 1 },
];
const guardian = (id: string, name: string, released: string) => ({
  id,
  name,
  released,
  isCollectible: true,
  picture: `${id}.png`,
});
const FILES = {
  "/champions/": { version: "8.1", champions: [{ id: "Vexora", card: "19PL002" }] },
  "/cards/": { version: "8.1", cards: CARDS },
  "/guardians/": {
    version: "8.1",
    guardians: [
      guardian("golden", "Golden Paper Poro", "2026-05-01"),
      guardian("plain", "Paper Poro", "2026-01-01"),
    ],
  },
  "sounds/names.json": {
    version: "8.1",
    names: { "19PL007": { en_us: ["Paper Golem"], de_de: ["Papiergolem"] } },
  },
};
const LATER = ["lor_lanternlit", "detail_dusk", "detail_vexora"];

test("a list is called as its card, its first look or what it is", async () => {
  const { names } = await namesFrom("lor/latest", LISTS, FILES);
  assert.deepEqual(
    names.entries.map(({ group, name }) => [group, name]),
    [
      ["champions", "Vexora"],
      ["followers", "Paper Golem"],
      ["cards", "Fold"],
      ["guardians", "Paper Poro"],
      ["boards", "Papercity"],
      ["others", "{list_interface}"],
      ["others", "Lanternsbank"],
      ["others", "{list_unnamed}"],
    ],
  );
  const [vexora, , , poro, city] = names.entries;
  assert.equal(vexora.page, "/lor/latest/?view=cards&card=19PL002");
  assert.equal(poro.page, "/lor/latest/?view=cards&guardian=plain");
  assert.equal(city.page, undefined);
  // the address can have any of its cards, or the champion of The Path of Champions
  assert.ok(vexora.aliases?.includes("19PL002T3"));
  assert.ok(vexora.aliases?.includes("Vexora"));
  assert.ok(vexora.search?.includes("The Lit Vexora"));

  const inAll = await names.everyName?.();
  assert.deepEqual(inAll?.get("19PL007"), ["Paper Golem", "Papiergolem"]);
});

test("a champion's levels come in their order, then other forms and the skins with their names", async () => {
  const { names } = await namesFrom("lor/latest", LISTS, FILES);
  names.opened?.({
    id: "19PL002",
    skins: [{ id: "19PL002_Night", name: { en_us: "Night Vexora" }, picture: "night.png" }],
  });
  assert.deepEqual(
    names.skinsOf?.("19PL002").map(({ id, name }) => [id, name]),
    [
      ["19PL002", "Vexora · {levelN}"],
      ["19PL002T1", "Vexora · {levelN}"],
      ["19PL002T3", "The Lit Vexora"],
      ["19PL002_Night", "Night Vexora"],
    ],
  );
  assert.deepEqual(names.skinsOf?.("19PL007"), []);
});

test("the level of a card is said only when the files tell it", () => {
  const steps = (...texts: (string | null)[]) => texts.map((text, at) => champion(`x${at}`, text));
  const levels = (cards: ReturnType<typeof steps>) => cards.map((one) => levelOf(one, cards));
  assert.deepEqual(levels(steps("first", null)), [1, 2]);
  assert.deepEqual(levels(steps("first", "second", null)), [1, 2, 3]);
  assert.deepEqual(levels(steps("first", "second", "third", null)), Array(4).fill(undefined));
  assert.deepEqual(levels(steps(null)), [undefined]);
});

test("a line says whom it is about, on which side and when", async () => {
  const { names, say } = await namesFrom("lor/latest", LISTS, FILES, LATER);
  const cases: [object, string][] = [
    [{ moment: "summon" }, "summon: {general}"],
    [{ moment: "meet", with: "19PL007", side: "ally" }, "meet: Paper Golem · {ally} @19PL007"],
    [{ moment: "meet", with: "19ZZ999" }, "meet: 19ZZ999 @19ZZ999"],
    [{ moment: "round", detail: "night" }, "round: {detail_night}"],
    // both came after the page was written
    [{ moment: "lanternlit", detail: "dusk" }, "lanternlit: Dusk"],
    [
      { moment: "meet", with: "19PL007", speaks: "first", reply: "answer" },
      "conversation: Paper Golem @19PL007",
    ],
    [{ moment: "comic", detail: "vexora" }, "comic: Vexora"],
    [{ moment: "comic", detail: "vexora", text: { en_us: "Light it!" } }, "comic: Light it!"],
    [{}, "other: {general}"],
  ];
  for (const [line, expected] of cases) {
    assert.equal(say(1, line), expected);
  }
  assert.equal(names.titleOf?.("summon"), "{lor_summon}");
  assert.equal(names.titleOf?.("lanternlit"), undefined);
  assert.equal(say(1, { id: "sfx_un_s08_papergolem_fold" }, "effects"), "any: Papergolem fold");
  assert.equal(say(1, { moment: "death" }, "effects"), "death: {general}");
  // in a list of nobody's the name is all that tells them apart
  assert.equal(
    say(5, { id: "sfx_ch_s09_vexora_death", moment: "death" }, "effects"),
    "death: Vexora death",
  );
});

test("a line belongs to the forms that say it, or to the skin", async () => {
  const { names } = await namesFrom("lor/latest", LISTS, FILES);
  const voices = (line: object) =>
    names.read({ id: "x", recordings: {}, ...line } as Line, "voice", LISTS[0] as never).skins;
  assert.deepEqual(voices({ cards: ["19PL002", "19PL002T1"] }), ["19PL002", "19PL002T1"]);
  // the spell has the voice of the first one
  assert.deepEqual(voices({ cards: ["19PL002T2"] }), ["19PL002"]);
  assert.deepEqual(voices({ cards: ["19PL002"], skin: "19PL002_Night" }), ["19PL002_Night"]);
  // nobody knows whose it is: it shows with all
  assert.equal(voices({}), undefined);
});

test("a line about several cards is there for each, with the list that has the reply", () => {
  const line = {
    id: "vo_vexora_summon_golem",
    recordings: {},
    moment: "summon",
    with: "19PL007",
    side: "ally",
    speaks: "first",
    reply: "vo_golem_reply",
    more: [{ with: "19PL008" }],
  } as Line;
  const [first, second] = eachPartner(line, (id) => `list of ${id}`);
  assert.equal(first.replyIn, "list of 19PL007");
  assert.equal(first.more, undefined);
  assert.deepEqual(second, {
    id: "vo_vexora_summon_golem",
    recordings: {},
    moment: "summon",
    with: "19PL008",
  });
});

test("the page of a card leads to its sounds", () => {
  const urlOf = (kind: "cards" | "champions" | "guardians" | "relics", thing: object) =>
    soundsOf("lor/latest", LISTS, kind, thing as never);
  const list = "/lor/latest/?view=sounds&list=";
  assert.equal(urlOf("cards", { id: "19PL002" }), `${list}19PL002`);
  assert.equal(urlOf("champions", { id: "Vexora", card: "19PL002" }), `${list}19PL002`);
  assert.equal(urlOf("cards", { id: "19PL002T3" }), `${list}19PL002&skin=19PL002T3`);
  // it says nothing itself
  assert.equal(urlOf("cards", { id: "19PL002T2" }), `${list}19PL002`);
  assert.equal(urlOf("cards", { id: "19PL008" }), `${list}19PL008`);
  assert.equal(urlOf("guardians", { id: "golden" }), `${list}guardian_paper`);
  assert.equal(urlOf("cards", { id: "19PL099" }), undefined);
  assert.equal(urlOf("relics", { id: "19PL002" }), undefined);
  assert.deepEqual([hasSounds("boards"), hasSounds("relics")], [true, false]);
});
