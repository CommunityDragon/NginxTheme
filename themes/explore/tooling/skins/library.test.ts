// What the skins page makes of the server's files, and what each patch has.
import assert from "node:assert/strict";
import { test } from "node:test";
import { smallPatch } from "./fixture.ts";

const { prepare, skinsIn, skinWith } = await import("../../src/extensions/skins/state/library.ts");
const { filtersIn, hasGems, hasKind, modelFile, oldestList, placeOf, yearOf } = await import(
  "../../src/extensions/skins/state/patches.ts"
);
const { hasSkinModels } = await import("../../src/lib/skins.ts");

/** the words as their keys, with what they are filled with */
const say = (key: string, values?: Record<string, unknown>) =>
  [key, ...Object.values(values ?? {})].join(" ");

const prepared = (kind: string, thing: object) => {
  prepare(say as never, { kind, thing } as never);
  return thing;
};

test("the numbers in the files become texts", () => {
  const skin = {
    id: 103015,
    name: "A",
    lines: [91],
    chromas: [{ id: 103016 }],
    tiers: [{ id: 1 }],
  };
  assert.deepEqual(prepared("skins", skin), {
    id: "103015",
    name: "A",
    lines: ["91"],
    chromas: [{ id: "103016" }],
    tiers: [{ id: "1" }],
  });
  assert.deepEqual(prepared("lines", { id: 7, name: "B", skins: [1, 2] }), {
    id: "7",
    name: "B",
    skins: ["1", "2"],
  });
});

test("what has no name is called by what it is", () => {
  const nameOf = (kind: string, thing: object) => (prepared(kind, thing) as { name: string }).name;
  assert.equal(nameOf("icons", { id: 5, name: "" }), "one_icons 5");
  assert.equal(nameOf("banners", { id: "a", name: "", rank: "gold" }), "Gold");
  assert.equal(
    nameOf("trophies", { id: "b", name: "", theme: "Ionia", teams: 8, level: 2 }),
    "Ionia · teams 8 · level 2",
  );
  assert.equal(nameOf("banners", { id: "c", name: "Mine", rank: "gold" }), "Mine");
});

test("a chroma and a later form lead to their skin", () => {
  const patch = smallPatch();
  assert.equal(skinWith(patch, "103016")?.id, "103015");
  assert.equal(skinWith(patch, "103087")?.id, "103086");
  assert.equal(skinWith(patch, "5"), undefined);
});

test("a line has the skins that the patch has", () => {
  const patch = smallPatch();
  const [, arcade] = patch.lists.lines.value;
  assert.deepEqual(
    skinsIn(patch, arcade).map(({ id }) => id),
    ["62011"],
  );
});

test("a patch does not have what came later", () => {
  assert.equal(hasKind("lol/7.1", "skins"), true);
  assert.equal(hasKind("lol/7.19", "lines"), false);
  assert.equal(hasKind("lol/7.20", "lines"), true);
  assert.equal(hasKind("lol/14.23", "finishers"), false);
  assert.equal(hasKind("lol/pbe", "finishers"), true);
  assert.equal(oldestList("lines"), "7.23");
  assert.equal(oldestList("skins"), "7.1");
  assert.equal(hasGems("lol/7.8"), false);
  assert.equal(hasGems("lol/latest"), true);
  assert.equal(hasSkinModels("lol/10.11"), false);
  assert.equal(hasSkinModels("lol/10.12"), true);
  assert.equal(modelFile("lol/9.6", "103015"), undefined);
  assert.equal(modelFile("lol/9.7", "103015"), "cdragon/models/103015.glb");
});

test("a filter is only there when the patch has something for it", () => {
  assert.deepEqual(filtersIn("lol/7.1", "skins"), ["of", "patch"]);
  assert.deepEqual(filtersIn("lol/7.10", "skins"), ["of", "rarity", "patch"]);
  assert.deepEqual(filtersIn("lol/latest", "skins"), ["of", "theme", "rarity", "patch"]);
  assert.deepEqual(filtersIn("lol/7.1", "wards"), ["patch"]);
});

test("patches are in the order they came, whatever their numbers are as texts", () => {
  const patches = ["9.18", "pbe", "16.1", "older", "15.24", "9.2"];
  assert.deepEqual(
    patches.sort((one, other) => placeOf(other) - placeOf(one)),
    ["pbe", "16.1", "15.24", "9.18", "9.2", "older"],
  );
  assert.equal(yearOf("16.24"), "2026");
  assert.equal(yearOf("7.1"), "2017");
});
