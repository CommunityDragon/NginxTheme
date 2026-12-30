// The things that have links: how they are read from the site's files, and found by their names.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  findIn,
  fromClient,
  fromNames,
  fromWords,
  pathOf,
} from "../../src/extensions/cdn/state/things.ts";
import { AHRI, KAISA, thing } from "./fixture.ts";

const found = (things: Parameters<typeof findIn>[0], text: string) =>
  findIn(things, text).map(({ thing: { id } }) => id);

test("names have their English ones beside them, and an ability the champion it is of", () => {
  const names = [
    { kind: "agent", key: "wushu", name: "ジェット", english: "Jett", icon: "a.png" },
    { kind: "ability", key: "wushu", slot: "Q", name: "Updraft", about: "Jett" },
  ];
  assert.deepEqual(fromNames(names, "agent"), [
    thing("wushu", "ジェット", { english: "Jett", icon: "a.png" }),
  ]);
  assert.deepEqual(fromNames(names, "ability"), [thing("wushu/Q", "Updraft", { about: "Jett" })]);

  const level = { kind: "legend", key: "fox_red_tier2", name: "Fox", stars: 2 };
  assert.deepEqual(fromNames([level], "legend"), [thing("fox_red_tier2", "Fox", { about: "★★" })]);
});

test("a list of the client has each id once, with a path that the site has", () => {
  const file = [
    { id: 1, name: "Schuhe", iconPath: "/lol-game-data/assets/ASSETS/Items/Boots.PNG" },
    { id: 1, name: "Schuhe" },
    { id: 2, name: "" },
  ];
  const english = [{ id: 1, name: "Boots" }];
  assert.deepEqual(fromClient({ client: "items", icon: "iconPath" }, file, english), [
    thing("1", "Schuhe", {
      otherId: undefined,
      english: "Boots",
      icon: "plugins/rcp-be-lol-game-data/global/default/assets/items/boots.png",
    }),
    thing("2", "2", { otherId: undefined }),
  ]);
  assert.equal(pathOf("/game/a.png"), "game/a.png");
});

test("an object by id is a list too, and its ids are the names of its fields", () => {
  const file = { challenges: { 101: { name: "First" } } };
  assert.deepEqual(fromClient({ client: "challenges", at: "challenges" }, file, file), [
    thing("101", "First", { otherId: undefined }),
  ]);
});

test("words are names that one can read", () => {
  assert.deepEqual(fromWords(["rift-herald"]), [thing("rift-herald", "Rift herald")]);
});

test("a thing is found by its name in both languages and by its id", () => {
  const jett = thing("wushu", "ジェット", { english: "Jett" });
  const things = [AHRI, KAISA, jett];
  for (const text of ["jett", "JE", "ジェ", "wushu"]) {
    assert.deepEqual(found(things, text), ["wushu"], text);
  }
  assert.deepEqual(found(things, "kaisa"), ["Kaisa"]);
  assert.deepEqual(found(things, "103"), ["Ahri"]);
  assert.deepEqual(found(things, "nobody"), []);
  assert.equal(found(things, " ").length, things.length);
});

test("the name that starts with the text comes before one that has it inside", () => {
  const things = [thing("1", "Dynasty Ahri"), thing("2", "Ahri")];
  assert.deepEqual(found(things, "ahri"), ["2", "1"]);
});

test("a name and what it belongs to find it together", () => {
  const things = [
    thing("a", "Charm", { about: "Ahri" }),
    thing("b", "Charm", { about: "Evelynn" }),
  ];
  assert.deepEqual(found(things, "ahri charm"), ["a"]);
});
