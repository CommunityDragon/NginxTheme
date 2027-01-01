// What the planner takes out of a version's files: the right set of several, its units with their
// pictures, and the groups that get a trait in a match.
import assert from "node:assert/strict";
import { test } from "node:test";
import { type Finished, type RawTftJson, trimForPlanner } from "../../src/workers/tftplan/trim.ts";

const raw = (apiName: string | undefined, name: string, more = {}) => ({
  apiName,
  name,
  cost: 1,
  traits: ["Mage"],
  icon: `ASSETS/Splashes/TFT_${name}.TFT_Set6.dds`,
  ...more,
});
const finished = (id: string, more = {}) => ({
  key: id.toLowerCase(),
  id,
  icon: `game/assets/${id.toLowerCase()}_mobile.png`,
  ...more,
});
const only = (...champions: Finished["champions"]): Finished => ({ champions, traits: [] });
const NONE = only();
const keysOf = (json: RawTftJson, files: Finished) =>
  trimForPlanner(json, files).u.map(([key]) => key);

test("the set is the one with the most of the version's champions", () => {
  const first = { champions: [raw("TFT6_Ahri", "Ahri"), raw("TFT6_Zed", "Zed")], traits: [] };
  const half = { champions: [raw("TFT6_Ahri", "Ahri"), raw("TFT6_Brand", "Brand")], traits: [] };
  const next = { champions: [raw("TFT7_Sona", "Sona")], traits: [] };
  const files = only(finished("TFT6_Ahri"), finished("TFT6_Brand"));

  // a half set is only in the second list
  const json = { sets: { 6: first }, setData: [{ ...half, number: 6 }] };
  assert.deepEqual(keysOf(json, files), ["Ahri", "Brand"]);
  // one or two units of the next set are in the file already
  assert.deepEqual(keysOf({ sets: { 6: half, 7: next } }, files), ["Ahri", "Brand"]);
  assert.equal(trimForPlanner({ sets: { 6: half, 7: next } }, files).set, "6");
  // the first list can be empty
  assert.deepEqual(keysOf({ sets: {}, setData: [{ ...half, number: 6 }] }, files), [
    "Ahri",
    "Brand",
  ]);
});

test("the finished file says what is a champion, whatever it costs", () => {
  const champions = [
    raw("TFT13_Viktor", "Viktor", { cost: 6 }),
    raw("TFT13_Dummy", "Dummy"),
    raw("TFT13_Chest", "Chest", { cost: 8 }),
  ];
  const json = { sets: { 13: { champions, traits: [] } } };
  assert.deepEqual(keysOf(json, only(finished("TFT13_Viktor"))), ["Viktor"]);
  assert.deepEqual(keysOf(json, NONE), ["Dummy"]);
});

test("without finished files it is the newest set that has champions", () => {
  const old = { champions: [raw(undefined, "Ashe"), raw(undefined, "Braum")], traits: [] };
  const json = { sets: { 1: old, 2: { champions: [], traits: [] } } };
  assert.equal(trimForPlanner(json, NONE).set, "1");
  // the first patches name a champion only in its picture
  assert.deepEqual(keysOf(json, NONE), ["Ashe", "Braum"]);
});

test("a file without champions is an error, not an empty planner", () => {
  assert.throws(() => trimForPlanner({ sets: {} }, NONE));
  assert.throws(() => trimForPlanner({ sets: { 6: { champions: [], traits: [] } } }, NONE));
});

test("a unit has the portrait of the set's page, or else what the file names", () => {
  const champions = [raw("TFT6_Ahri", "Ahri"), raw("TFT6_Zed", "Zed", { squareIcon: "zed.tex" })];
  const pictures = (files: Finished) =>
    trimForPlanner({ sets: { 6: { champions, traits: [] } } }, files).u.map((unit) => unit[4]);
  assert.deepEqual(pictures(only(finished("TFT6_Ahri"))), ["assets/tft6_ahri_mobile.png"]);
  assert.deepEqual(pictures(NONE), ["ASSETS/Splashes/TFT_Ahri.TFT_Set6.dds", "zed.tex"]);
});

test("the groups of a trait are kept by the keys of the planner", () => {
  const json = {
    sets: {
      19: {
        champions: [raw("DA_Sona19", "Sona"), raw("DA_DrMundo19", "Dr. Mundo")],
        traits: [{ apiName: "DA_Collab19", name: "Kollab", icon: "", effects: [] }],
      },
    },
  };
  const { champions } = only(
    finished("DA_Sona19", { key: "sona" }),
    finished("DA_DrMundo19", { key: "drmundo" }),
  );
  const traits = [{ id: "DA_Collab19", lineUps: [["drmundo", "nobody"]] }, { id: "DA_Other19" }];
  assert.deepEqual(trimForPlanner(json, { champions, traits }).groups, {
    Collab: ["Kollab", [["DrMundo"]]],
  });
});
