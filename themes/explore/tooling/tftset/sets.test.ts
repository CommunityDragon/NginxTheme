// The choice of a Teamfight Tactics set and its patch (src/extensions/tftset/state/sets.ts), and the list
// of the sets that were a part of League's client (src/lib/tft-old-sets.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { byVersion } from "../../src/lib/versions.ts";

Object.assign(globalThis, {
  window: { CD: { lang: "en", base: "" } },
  location: { search: "" },
});
const { OLD_SETS, oldSetOf, tftFolder } = await import("../../src/lib/tft-old-sets.ts");
const { kindsOf, nameOfSet, setsWith } = await import("../../src/extensions/tftset/state/sets.ts");
const manifest = (await import("../../src/extensions/tftset/manifest.ts")).default;

test("the old sets follow each other without a gap or a patch in two of them", () => {
  const patches = OLD_SETS.flatMap((one) => one.patches);
  assert.deepEqual(
    patches,
    [...new Set(patches)].sort((a, b) => byVersion(b, a)),
  );
  assert.equal(patches.at(-1), "10.19");
  assert.equal(patches[0], "16.16");
  assert.deepEqual(
    OLD_SETS.map(({ set }) => Number(set)),
    OLD_SETS.map(({ set }) => Number(set)).sort((a, b) => b - a),
  );
});

test("a patch of League has the set of its day", () => {
  assert.equal(oldSetOf("lol/12.3"), "6");
  assert.equal(oldSetOf("lol/12.4"), "6.5");
  for (const other of ["lol/10.18", "lol/16.17", "lol/latest", "tft/12.4", "tft/19.1", ""]) {
    assert.equal(oldSetOf(other), "", other);
  }
});

test("a version is found below League up to 16.16, and in its own client after that", () => {
  assert.equal(tftFolder("16.16"), "lol/16.16");
  assert.deepEqual(["18.7", "19.1", "pbe", "latest"].map(tftFolder), [
    "tft/18.7",
    "tft/19.1",
    "tft/pbe",
    "tft/latest",
  ]);
});

test("every version that has a set has it among its tools, and no other", () => {
  const [newSets, oldSets] = manifest.contributes.library.map(({ match }) => new RegExp(match));
  for (const patch of OLD_SETS.flatMap((one) => one.patches)) {
    assert.match(`lol/${patch}/`, oldSets);
  }
  for (const other of ["lol/10.18/", "lol/16.17/", "lol/latest/", "tft/16.16/", "lol/12.4/game/"]) {
    assert.doesNotMatch(other, newSets);
    assert.doesNotMatch(other, oldSets);
  }
});

test("the versions of its own client stand by set, before the old ones", () => {
  const [newest, before, old] = setsWith(["pbe", "19.2", "19.1", "18.7"]);
  assert.deepEqual(newest, { set: "19", versions: ["tft/pbe", "tft/19.2", "tft/19.1"] });
  assert.deepEqual(before, { set: "18", versions: ["tft/18.7"] });
  assert.equal(old.set, "17");
  assert.equal(old.versions[0], "lol/16.16");
});

test("a test server that is a set ahead has a group of its own", () => {
  const [ahead, newest] = setsWith(["pbe", "19.2"], "20");
  assert.deepEqual(ahead, { set: "20", versions: ["tft/pbe"] });
  assert.deepEqual(newest, { set: "19", versions: ["tft/19.2"] });
});

test("the old sets are there before the server has said its versions", () => {
  assert.deepEqual(
    setsWith([]).map(({ set }) => set),
    OLD_SETS.map(({ set }) => set),
  );
});

test("the first sets have no augments, and the first patches no odds", () => {
  assert.deepEqual(kindsOf("lol/10.19"), ["champions", "traits", "items"]);
  assert.deepEqual(kindsOf("lol/11.21"), ["champions", "traits", "items", "shop"]);
  assert.deepEqual(kindsOf("lol/12.4"), kindsOf("tft/latest"));
});

test("a set without a name in the dictionaries has the one of the game's files, or its number only", () => {
  const names: Record<string, string> = { set: "Set {n}", set_6_5: "Neon Nights" };
  const t = (key: string, values?: Record<string, string | number>) =>
    (names[key] ?? key).replace("{n}", String(values?.n));
  assert.equal(nameOfSet("6.5", t), "Set 6.5 · Neon Nights");
  assert.equal(nameOfSet("20", t), "Set 20");
  assert.equal(nameOfSet("20", t, { "20": "Invented Heroes" }), "Set 20 · Invented Heroes");
});
