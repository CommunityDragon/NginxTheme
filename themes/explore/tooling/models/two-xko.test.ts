// 2XKO's costumes as units: the things that belong to them, their colours and their moves.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { ListedModel } from "../../src/extensions/models/state/files.ts";
import type { FighterNames } from "../../src/extensions/models/state/two-xko.ts";
import { known } from "../list-library.ts";

const { contentsOf, twoXkoGame } = await import("../../src/extensions/models/state/two-xko.ts");

const costume = (id: string, name: string, isBase = false) => ({
  id,
  name,
  fighter: "akali",
  isBase,
  picture: `${id}.png`,
  colours: [
    { id: `${id}_c000`, name: "Default", isDefault: true, picture: null },
    { id: `${id}_c001`, name: "Ochre", isDefault: false, picture: null },
  ],
});

const NAMES: FighterNames = {
  version: "2xko/latest",
  fighters: [
    {
      id: "akali",
      name: "Akali",
      portraits: { small: "akali.png" },
      moves: [{ id: "akali_s1", name: "Shuriken Flip" }],
    },
  ],
  costumes: [costume("akaliarcade", "Arcade Akali"), costume("akalibase", "Akali", true)],
  langOf: () => undefined,
};

const model = (kind: string, key: string, more: Partial<ListedModel> = {}): ListedModel => ({
  key,
  kind,
  fighter: "akali",
  package: "",
  file: `${key}.glb`,
  ...more,
});

const MODELS = [
  model("skin", "akaliarcade", { id: "akaliarcade" }),
  model("prop", "akalibase_smokebomb", { id: "akalibase" }),
  model("prop", "akalibase_kunai", { id: "akalibase" }),
  model("fighter", "akalibase", {
    id: "akalibase",
    variants: ["akalibase_c000", "akalibase_c001", "akalibase_c044"],
    animations: [
      { name: "Akali_Idle", seconds: 1, role: "idle" },
      { name: "Akali_S1", seconds: 1, role: "s1", move: "akali_s1" },
      { name: "Akali_5L", seconds: 1, role: "light" },
      { name: "Akali_Block", seconds: 1, role: "parry" },
      { name: "Akali_Taunt", seconds: 1 },
    ],
  }),
];

test("a costume has its things beside it, and the fighter's own comes first", () => {
  const { units, headings } = contentsOf(MODELS, NAMES);
  const fighters = units.filter(({ list }) => list === "fighters");
  assert.deepEqual(
    fighters.map(({ name }) => name),
    ["Akali", "Arcade Akali"],
  );
  assert.deepEqual(
    fighters[0].forms.map(({ name }) => name),
    ["Akali", "Kunai", "Smoke bomb"],
  );
  assert.deepEqual(
    headings.map(({ id, name }) => [id, name]),
    [["akali", "Akali"]],
  );
});

test("the costumes with things have a tile that leads to the first of them", () => {
  const { units } = contentsOf(MODELS, NAMES);
  const props = units.filter(({ list }) => list === "props");
  assert.deepEqual(
    props.map(({ id, name, about, forms }) => [id, name, about, forms.length]),
    [["akalibase_kunai", "Akali", "Kunai, Smoke bomb", 0]],
  );
});

test("the colour it comes in is called by the page, and the others by the game", () => {
  const [{ forms }] = contentsOf(MODELS, NAMES).units;
  assert.deepEqual(
    forms[0].colours?.map(({ name }) => name),
    ["", "Ochre", "akalibase_c044"],
  );
});

test("a move has its name in the game and its button", () => {
  const [unit] = contentsOf(MODELS, NAMES).units;
  const { clips, idle } = twoXkoGame.clipsOf(unit.forms[0].model, unit, known("clip_parry"));
  assert.equal(idle?.name, "Akali_Idle");
  assert.deepEqual(
    clips.map(({ label, hint }) => [label, hint]),
    [
      ["text: clip_idle", undefined],
      ["Shuriken Flip", "S1"],
      ["text: clip_light", "L"],
      ["Parry", undefined],
      ["Akali_Taunt", undefined],
    ],
  );
});
