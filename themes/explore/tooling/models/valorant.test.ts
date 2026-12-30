// VALORANT's skins, gun buddies and agents as units: what they are called, their levels and their colours.
import assert from "node:assert/strict";
import { test } from "node:test";
import "../list-library.ts";
import type { ListedModel, Unit } from "../../src/extensions/models/state/files.ts";
import type { ValorantNames } from "../../src/extensions/models/state/valorant.ts";
import type { Translate } from "../../src/lib/dict.ts";

const { contentsOf, valorantGame } = await import("../../src/extensions/models/state/valorant.ts");
const { entriesOf, groupsOf, headingsIn } = await import(
  "../../src/extensions/models/state/lists.ts"
);
const { partNames } = await import("../../src/extensions/models/state/clips.ts");

const NAMES: ValorantNames = {
  version: "val/latest",
  weapons: [{ id: "ak", name: "Vandal" }],
  skins: [
    {
      id: "AK_Oni",
      name: "Oni Vandal",
      weapon: "ak",
      isStandard: false,
      picture: "ak_oni.png",
      levels: [1, 2, 3].map((level) => ({ id: `ak_oni_lv${level}`, name: `Level ${level}` })),
      colours: [
        { id: "ak_oni", colour: "Standard", swatch: null },
        { id: "ak_oni_v1", colour: "Green", swatch: "green.png" },
      ],
    },
  ],
  buddies: [{ id: "gunbuddy_pig", name: "Pig Buddy", picture: "pig.png" }],
  agents: [
    {
      id: "wushu",
      name: "Jett",
      role: { id: "duelist", name: "Duelist" },
      portraits: { icon: "jett.png" },
    },
  ],
  langOf: () => undefined,
};

const model = (kind: string, key: string, more: Partial<ListedModel> = {}): ListedModel => ({
  key,
  kind,
  package: "",
  file: `${key}.glb`,
  ...more,
});

const onlyUnit = (models: ListedModel[]): Unit => {
  const { units } = contentsOf(models, NAMES);
  assert.equal(units.length, 1);
  return units[0];
};

/** a text by its key */
const t = ((key: string) => key) as Translate;

test("the levels of a skin are one unit, the last one first", () => {
  const more = { id: "ak_oni", weapon: "ak" };
  const unit = onlyUnit([
    model("skin", "ak_oni_lv1", more),
    model("skin", "ak_oni", { ...more, variants: ["ak_oni", "ak_oni_v1", "ak_oni_v9"] }),
  ]);
  assert.equal(unit.name, "Oni Vandal");
  assert.equal(unit.id, "ak_oni");
  assert.equal(unit.list, "weapons");
  assert.equal(unit.group, "ak");
  assert.deepEqual(
    unit.forms.map(({ level }) => level),
    [3, 1],
  );

  const [{ colours = [] }] = unit.forms;
  assert.deepEqual(
    colours.map(({ name }) => name),
    // the file may have one that the game's list does not
    ["Standard", "Green", "ak_oni_v9"],
  );
  assert.ok(colours[1].swatch?.includes("green"));
  assert.ok(!colours[0].swatch);
});

test("buddies and agents are in lists of their own, under the names in the game", () => {
  const buddy = onlyUnit([model("buddy", "gunbuddy_pig")]);
  assert.deepEqual([buddy.list, buddy.group, buddy.name], ["buddies", "buddies", "Pig Buddy"]);
  const agent = onlyUnit([model("agent", "wushu")]);
  assert.deepEqual([agent.list, agent.group, agent.name], ["agents", "role_duelist", "Jett"]);
  // without its file an agent has the makers' name, and is still there
  const stranger = onlyUnit([model("agent", "nobody", { name: "Nobody" })]);
  assert.deepEqual([stranger.group, stranger.name], ["agents", "Nobody"]);
  assert.equal(stranger.page, undefined);
});

test("an agent of a role that came later is under its name, after the others", () => {
  const [jett] = NAMES.agents;
  const warden = {
    ...jett,
    id: "bulwark",
    name: "Bulwark",
    role: { id: "warden", name: "Warden" },
  };
  const { units, headings } = contentsOf([model("agent", "bulwark"), model("agent", "wushu")], {
    ...NAMES,
    agents: [warden, jett],
  });
  const entries = entriesOf(units, "agents");
  const place = { text: "", filters: {} };
  assert.deepEqual(
    groupsOf(entries, { id: "agents" }, headings, place).map(({ id }) => id),
    ["role_duelist", "role_warden"],
  );
  assert.equal(headingsIn(headings, entries)[1].name, "Warden");
});

test("what is neither a weapon, a buddy nor an agent is still in a list, under its own name", () => {
  const { units, headings } = contentsOf([model("vehicle", "ballcam")], NAMES);
  const entries = entriesOf(units, "weapons");
  assert.deepEqual(
    headingsIn(headings, entries).map(({ name }) => name),
    ["Vehicle"],
  );
});

test("what has no file is left out, and a new gun has a heading", () => {
  const { units, headings } = contentsOf(
    [
      { ...model("melee", "melee_gone"), file: undefined },
      model("skin", "bow_oni", { weapon: "bow" }),
    ],
    NAMES,
  );
  assert.deepEqual(
    units.map(({ id }) => id),
    ["bow_oni"],
  );
  assert.deepEqual(
    headings.slice(0, 2).map(({ name }) => name),
    ["Vandal", "Bow"],
  );
});

test("a model leads to the page of its thing", () => {
  const more = { id: "ak_oni", weapon: "ak" };
  const linksTo = (one: ListedModel) => {
    const unit = onlyUnit([one]);
    return valorantGame.linksOf("val/latest", unit, unit.forms[0]).map(({ text }) => text);
  };
  assert.deepEqual(linksTo(model("skin", "ak_oni", more)), ["skin_val"]);
  assert.deepEqual(linksTo(model("agent", "wushu")), ["agent", "sounds"]);
  // the game's lists do not have it, and so there is no page of it
  assert.deepEqual(linksTo(model("buddy", "gunbuddy_none")), []);
});

test("an agent stands about first, and the plain animations have a text", () => {
  const animations = ["run_loop", "idle_fidget", "cs_intro_cosmetic", "idle_loop", "walk_anim"];
  const agent = model("agent", "wushu", {
    animations: animations.map((name) => ({ name, seconds: 1 })),
  });
  const { clips, idle } = valorantGame.clipsOf(agent, onlyUnit([agent]), t);
  assert.equal(idle?.name, "idle_loop");
  assert.deepEqual(
    clips.map(({ label }) => label),
    ["clip_idle", "Idle fidget", "clip_intro", "clip_run", "clip_walk"],
  );
});

test("the parts do not say the name of the model again", () => {
  assert.deepEqual(
    partNames(["Carbine_Oni_Glow_MI", "Carbine_Oni_MI", "RedDot_Oni_MI"], "carbine_oni_lv1"),
    ["Glow", "Carbine oni", "Red dot oni"],
  );
  assert.deepEqual(partNames(["TP_Wushu_S0_Head_MI", "Carbine_SOL1"], "wushu"), [
    "Head",
    "Carbine sol 1",
  ]);
  assert.deepEqual(partNames(["Carbine_SOL1"], "carbine_sol"), ["Carbine sol 1"]);
});
