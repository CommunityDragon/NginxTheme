// What League got after the view was written: a mode, a rune tree, a rarity, a stat, by the words of the files or the
// makers' own (src/extensions/numbers/state/groups.ts, modes.ts, names.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Augment, Item, Rune } from "../../src/extensions/numbers/state/files.ts";
import { known } from "../list-library.ts";

Object.assign(globalThis, { window: { CD: { lang: "en" } } });
const { rarities, trees } = await import("../../src/extensions/numbers/state/groups.ts");
const { differentIn, modeName, modesForChampion, modesOf, modesWith, toldModes } = await import(
  "../../src/extensions/numbers/state/modes.ts"
);
const { amountOf, laterStats, measureOf, rarityName, statName } = await import(
  "../../src/extensions/numbers/state/names.ts"
);

const word = (kind: string, id: string, name: string) => ({ kind, id, name });
const ids = (groups: { id: string }[]) => groups.map(({ id }) => id);

test("a new mode is offered after the others, one that says nothing is not", () => {
  const items = [
    { playedIn: ["SNOW_FIGHT", "WIPMODEWIP5", "{3dcdf41b}", "CHERRY", "RUBY_TRIAL_1", "CLASSIC"] },
    { playedIn: ["NOBODY_BUYS_IT"], inStore: false },
  ];
  assert.deepEqual(modesWith(items), ["CLASSIC", "CHERRY", "SNOW_FIGHT"]);
  assert.deepEqual(toldModes(items[0]), ["CLASSIC", "CHERRY", "SNOW_FIGHT"]);

  const thing = { name: "", description: "", modes: { SNOW_FIGHT: {}, ARAM: {} } } as never;
  assert.deepEqual(differentIn(thing), ["ARAM", "SNOW_FIGHT"]);
  assert.deepEqual(modesOf([thing]), ["CLASSIC", "ARAM", "SNOW_FIGHT"]);
  assert.deepEqual(modesForChampion([thing]), ["CLASSIC", "ARAM", "CHERRY", "SNOW_FIGHT"]);
});

test("the files can name a mode, and say where it stands", () => {
  const t = known("mode_snow_fight", "mode_ruby");
  const words = [word("mode", "RUBY", "Doom Bots"), word("mode", "CLASSIC", "Summoner's Rift")];
  assert.equal(modeName("CHERRY", t, words), "text: mode_cherry");
  assert.equal(modeName("SNOW_FIGHT", t), "Snow fight");
  assert.equal(modeName("RUBY", t, words), "Doom Bots");
  assert.deepEqual(modesWith([{ playedIn: ["CLASSIC", "ARAM", "RUBY"] }], words), [
    "RUBY",
    "CLASSIC",
    "ARAM",
  ]);
});

test("a mode that the files know without a name stays what it was", () => {
  const words = [word("mode", "CLASSIC", "Summoner's Rift"), word("mode", "STRAWBERRY", "")];
  const modes = [{ playedIn: ["STRAWBERRY", "SNOW_FIGHT", "CLASSIC"] }];
  assert.deepEqual(modesWith(modes, words), ["CLASSIC", "SNOW_FIGHT"]);
  const t = known("mode_snow_fight");
  assert.equal(modeName("SNOW_FIGHT", t, [word("mode", "SNOW_FIGHT", "")]), "Snow fight");
});

test("a new tree and a new row are there, before the shards", () => {
  const rune = (id: number, row?: string, tree?: number) =>
    ({ id, name: "", description: "", row, tree, treeName: tree && `Tree ${tree}` }) as Rune;
  const groups = trees([rune(1, "shard"), rune(2, "4", 8000), rune(3, "1", 9000), rune(4)]);
  assert.deepEqual(
    groups.map(({ id, title, rows }) => [id, title, rows.flat().map((one) => one.id)]),
    [
      ["8000", "Tree 8000", [2]],
      ["9000", "Tree 9000", [3]],
      ["shards", undefined, [1]],
    ],
  );
});

test("a new rarity of augments is a group of its own", () => {
  const augment = (name: string, rarity: string) => ({ name, rarity }) as Augment;
  const augments = [augment("a", "mythical"), augment("b", "eventchoice"), augment("c", "gold")];
  assert.deepEqual(ids(rarities(augments)), ["gold", "eventchoice", "mythical"]);

  const words = [word("rarity", "mythical", "Of legends"), word("rarity", "gold", "Gold")];
  assert.deepEqual(ids(rarities(augments, words)), ["mythical", "gold", "eventchoice"]);
  const t = known("group_mythical");
  assert.equal(rarityName("eventchoice", t), "text: group_event");
  assert.equal(rarityName("mythical", t), "Mythical");
  assert.equal(rarityName("mythical", t, words), "Of legends");
});

test("a new stat has a name, a unit, and a chip when more than a few items give it", () => {
  const t = known("stat_spellVamp", "stat_spellVampPercent", "stat_echoRange");
  assert.equal(statName("spellVampPercent", t), "Spell vamp");
  assert.equal(statName("moveSpeedPercent", t), "text: stat_moveSpeed");
  assert.equal(amountOf("spellVamp", 0.15), "15%");
  assert.equal(amountOf("echoRange", 50), "50");
  assert.equal(amountOf("manaRegen", 0.1), "0.5", "per second in the files, per five in the game");
  assert.deepEqual(measureOf("spellVamp", 0.15), { unit: "%", times: 100 });

  const giving = (stats: Record<string, number>) => ({ stats }) as unknown as Item;
  const items = Array.from({ length: 5 }, () => giving({ health: 1, spellVamp: 0.1 }));
  assert.deepEqual(laterStats([...items, giving({ echoRange: 5 })], t), ["spellVamp"]);
});
