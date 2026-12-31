// What a search finds by name (src/extensions/search/state/things.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  readNames,
  readyForSearch,
  type Thing,
  thingsFor,
  withFaces,
} from "../../src/extensions/search/state/things.ts";

const champion = (key: string, name: string, more: Partial<Thing> = {}): Thing => ({
  kind: "champion",
  key,
  name,
  ...more,
});
const ability = (key: string, slot: string, name: string, about: string): Thing => ({
  kind: "ability",
  key,
  slot,
  name,
  about,
});
const item = (key: string, name: string, english?: string): Thing => ({
  kind: "item",
  key,
  name,
  english,
});

const names = readNames([
  champion("ahri", "Ahri"),
  ability("ahri", "Q", "Orb of Deception", "Ahri"),
  ability("ahri", "E", "Charm", "Ahri"),
  champion("kaisa", "Kai'Sa"),
  champion("monkeyking", "Wukong"),
  champion("nunu", "Nunu & Willump"),
  ability("quinn", "Q", "Blinding Assault", "Quinn"),
  item("3078", "Trinity Force"),
  item("3089", "Rabadon's Deathcap"),
  item("1028", "Épée d'Infini", "Infinity Edge"),
  item("3031", "无尽之刃", "Infinity Edge"),
  { kind: "rune", key: "1", name: "Force of Nature" },
]);

const set = readNames([
  champion("elise", "Elise", { about: "Ionic Spark, Frontman" }),
  { kind: "ability", key: "elise", name: "Cocoon", about: "Elise" },
  { kind: "trait", key: "kda", name: "K/DA" },
  item("kda", "K/DA Emblem"),
  { kind: "augment", key: "kdacrown", name: "K/DA Crown", tier: "prismatic" },
]);

const found = (query: string) =>
  thingsFor(names, query).map(({ thing }) => `${thing.key}${thing.slot ?? ""}`);

/** the marked parts of the first name found */
function marked(query: string) {
  const { text, ranges } = thingsFor(names, query)[0].name;
  return ranges.flatMap((from, at) => (at % 2 === 0 ? [text.slice(from, ranges[at + 1])] : []));
}

test("a name is found by its start, however it is written", () => {
  assert.deepEqual(found("ahri"), ["ahri"]);
  assert.deepEqual(found("KAISA"), ["kaisa"]);
  assert.deepEqual(found("kai'sa"), ["kaisa"]);
  assert.deepEqual(found("kai sa"), ["kaisa"]);
  assert.deepEqual(found("rabadons death"), ["3089"]);
  assert.deepEqual(found("epee"), ["1028"]);
});

test("a name is found by any of its words, those that start with the text come first", () => {
  assert.deepEqual(found("force"), ["1", "3078"]);
  assert.deepEqual(found("willump"), ["nunu"]);
  assert.deepEqual(found("force trin"), ["3078"]);
  assert.deepEqual(found("orce"), []);
});

test("an ability is found by its name, and by its champion with its key or name", () => {
  assert.deepEqual(found("charm"), ["ahriE"]);
  assert.deepEqual(found("ahri q"), ["ahriQ"]);
  assert.deepEqual(found("q ahri"), ["ahriQ"]);
  assert.deepEqual(found("ahri orb"), ["ahriQ"]);
  assert.deepEqual(found("ahri w"), []);
});

test("the name in the files and the English one lead there too", () => {
  assert.deepEqual(found("monkeyking"), ["monkeyking"]);
  assert.deepEqual(found("infinity"), ["3031", "1028"]);
  assert.deepEqual(thingsFor(names, "infinity")[0].name.ranges, []);
});

test("a script without spaces is found from anywhere in a name", () => {
  assert.deepEqual(found("之刃"), ["3031"]);
  assert.deepEqual(found("刃"), ["3031"]);
});

test("paths and single letters are for files", () => {
  for (const query of ["", " ", "a", "ahri.bin", "ahri/skins", "ahri_base", "*ahri"]) {
    assert.deepEqual(found(query), [], query);
  }
});

test("the part that fits is marked in the name as it is written", () => {
  assert.deepEqual(marked("kaisa"), ["Kai'Sa"]);
  assert.deepEqual(marked("rabadons"), ["Rabadon's"]);
  assert.deepEqual(marked("force trin"), ["Force", "Trin"]);
  assert.deepEqual(marked("ahri orb"), ["Orb"]);
  assert.deepEqual(marked("epe"), ["Épé"]);
});

test("a trait of Teamfight Tactics stands before what has its name in its own", () => {
  assert.deepEqual(
    thingsFor(set, "kda").map(({ thing }) => thing.kind),
    ["trait", "item", "augment"],
  );
});

test("an ability without a key is found with its champion's name too", () => {
  assert.deepEqual(
    thingsFor(set, "elise coc").map(({ thing }) => thing.name),
    ["Cocoon"],
  );
});

const runeterra = readNames([
  { kind: "card", key: "01DE012", name: "Garen", about: "Demacia" },
  { kind: "power", key: "P0001", name: "Garen's Might" },
  { kind: "relic", key: "R0082", name: "Starforged Gauntlets" },
  champion("Garen", "Garen", { about: "THE MIGHT OF DEMACIA" }),
]);

test("a champion of Legends of Runeterra stands before its card, and that before a power", () => {
  assert.deepEqual(
    thingsFor(runeterra, "garen").map(({ thing }) => thing.kind),
    ["champion", "card", "power"],
  );
});

test("a card stands before a guardian, an emote and an icon with its name", () => {
  const poro = (kind: Thing["kind"]): Thing => ({ kind, key: `a-${kind}`, name: "Plucky Poro" });
  const all = readNames([poro("icon"), poro("emote"), poro("guardian"), poro("card")]);
  assert.deepEqual(
    thingsFor(all, "plucky poro").map(({ thing }) => thing.kind),
    ["card", "guardian", "icon", "emote"],
  );
});

test("a card is found by its whole code", () => {
  const keys = (query: string) => thingsFor(runeterra, query).map(({ thing }) => thing.key);
  assert.deepEqual(keys("01de012"), ["01DE012"]);
  assert.deepEqual(keys("01de"), []);
});

const move = (key: string, name: string, about: string): Thing => ({
  kind: "move",
  key,
  name,
  about,
});

const fighters = readNames([
  { kind: "clothes", key: "hat_ahri_arcade", name: "Ahri Headset", about: "Ahri" },
  { kind: "sticker", key: "acacia_ahri", name: "Heart", about: "Ahri" },
  { kind: "skin", key: "ahriarcade", name: "Arcade Ahri", about: "Ahri", tier: "mythic" },
  move("ahri/foxfire_blast", "Foxfire Blast", "Ahri"),
  move("lux/sparkle_hop", "SPARKLE HOP", "Lux"),
  { kind: "fighter", key: "ahri", name: "Ahri", about: "The Nine-Tailed Fox" },
]);

const foundInTwoXko = (query: string) =>
  thingsFor(fighters, query).map(({ thing }) => `${thing.kind} ${thing.key}`);

test("a fighter of 2XKO stands before what has its name in its own", () => {
  assert.deepEqual(foundInTwoXko("ahri"), [
    "fighter ahri",
    "clothes hat_ahri_arcade",
    "skin ahriarcade",
  ]);
});

test("a move is found by its name, and with that of its fighter in front", () => {
  assert.deepEqual(foundInTwoXko("sparkle"), ["move lux/sparkle_hop"]);
  assert.deepEqual(foundInTwoXko("ahri foxfire"), ["move ahri/foxfire_blast"]);
  assert.deepEqual(foundInTwoXko("lux foxfire"), []);
});

test("what has no picture of its own shows the fighter it is of", () => {
  const things = withFaces([
    { kind: "fighter", key: "ahri", name: "Ahri", icon: "ahri.png" },
    move("ahri/foxfire_blast", "Foxfire Blast", "Ahri"),
    { kind: "title", key: "loaded", name: "Loaded" },
    { kind: "skin", key: "ahriarcade", name: "Arcade Ahri", about: "Ahri", icon: "arcade.png" },
  ]);
  assert.deepEqual(
    things.map(({ icon }) => icon),
    ["ahri.png", "ahri.png", undefined, "arcade.png"],
  );
});

const jett = { kind: "agent", key: "wushu", name: "Jett", about: "Duelist" } as const;
const agents = readNames(
  readyForSearch([
    { kind: "card", key: "playercard_jett", name: "Jett Card" },
    { kind: "ability", key: "wushu/Q", name: "Updraft", about: "Jett" },
    { kind: "ability", key: "wushu/passive", name: "Drift", about: "Jett" },
    { kind: "theme", key: "theme_oni", name: "Oni" },
    { kind: "theme", key: "theme_oni2", name: "Oni" },
    { kind: "skin", key: "ak_oni2", name: "Oni Vandal", about: "Vandal" },
    { kind: "bundle", key: "storefrontitem_oni", name: "Oni" },
    { kind: "bundle", key: "storefrontitem_oni2", name: "Oni" },
    { kind: "season", key: "season_v26_act6", name: "V26 // ACT VI" },
    { kind: "pass", key: "contract_v26_act6", name: "Season 2026 // Act VI" },
    jett,
  ]),
);

const foundInValorant = (query: string) => thingsFor(agents, query).map(({ thing }) => thing.key);

test("an agent of VALORANT is found by name, and an ability by the key it is on", () => {
  assert.deepEqual(foundInValorant("jett"), ["wushu", "playercard_jett"]);
  assert.deepEqual(foundInValorant("jett q"), ["wushu/Q"]);
  assert.deepEqual(foundInValorant("jett p"), ["wushu/passive"]);
  assert.deepEqual(foundInValorant("updraft"), ["wushu/Q"]);
});

test("a skin line and a bundle that came back are there once, before the skins", () => {
  assert.deepEqual(foundInValorant("oni"), ["theme_oni", "storefrontitem_oni", "ak_oni2"]);
});

test("an act is found by its name, after its battle pass", () => {
  assert.deepEqual(foundInValorant("act vi"), ["contract_v26_act6", "season_v26_act6"]);
  assert.deepEqual(foundInValorant("v26 // act vi"), ["season_v26_act6"]);
});

test("skins and what else players collect are found, a champion and a skin line stay on top", () => {
  const collected = (kind: Thing["kind"], key: string, name: string, english?: string): Thing => ({
    kind,
    key,
    name,
    english,
    isCollected: true,
  });
  const all = readNames([
    champion("ahri", "Ahri"),
    ability("ahri", "Q", "Orb of Deception", "Ahri"),
    collected("ward", "3", "Star Guardian Ward"),
    collected("icon", "2", "Star Guardian Ahri Icon"),
    collected("skin", "103015", "Star Guardian Ahri"),
    collected("line", "91", "Star Guardian"),
    collected("skin", "62011", "电玩 悟空", "Arcade Wukong"),
    collected("skin", "103014", "K/DA Ahri"),
  ]);
  const kinds = (query: string) => thingsFor(all, query).map(({ thing }) => thing.kind);
  assert.deepEqual(kinds("star guardian"), ["line", "skin", "icon", "ward"]);
  assert.deepEqual(kinds("ahri star"), ["skin", "icon"]);
  assert.equal(kinds("ahri")[0], "champion");
  assert.deepEqual(kinds("arcade"), ["skin"]);
  assert.deepEqual(kinds("悟空"), ["skin"]);
  assert.deepEqual(kinds("k/da ahri"), ["skin"]);
  assert.deepEqual(kinds("kda"), ["skin"]);
  assert.deepEqual(kinds("ahri/skins"), []);
});

test("search words rank between names and starts, with no mark on unrelated letters", () => {
  const names = readNames([
    champion("alistar", "阿利斯塔", { english: "Alistar" }),
    champion("ahri", "阿狸", { search: ["狐狸", "huli", "ali", "al", "阿璃"] }),
    champion("jinx", "金克丝", { search: ["jinkesi"] }),
    item("first", "Ali"),
    { ...item("second", "Short"), search: ["A little"] },
    item("third", "Some Ali"),
  ]);

  const found = thingsFor(names, "ali");
  assert.deepEqual(
    found.map(({ thing }) => thing.name),
    ["Ali", "阿狸", "阿利斯塔", "Short"],
  );
  assert.deepEqual(found[1].name.ranges, []);
  for (const word of ["狐狸", "HuLi", "al", "阿璃"]) {
    assert.equal(thingsFor(names, word)[0].thing.name, "阿狸");
  }
  assert.equal(thingsFor(names, "jin kesi")[0].thing.key, "jinx");
});
