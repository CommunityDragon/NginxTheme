// What the units of Teamfight Tactics are called, which models are of the same one, and the names of their
// animations.
import assert from "node:assert/strict";
import { test } from "node:test";
import "../list-library.ts";
import type {
  ListedAnimation,
  ListedModel,
  Unit,
} from "../../src/extensions/models/state/files.ts";
import type { GameNames } from "../../src/extensions/models/state/units.ts";

const { wordsIn } = await import("../../src/extensions/models/state/names.ts");
const { unitsOf } = await import("../../src/extensions/models/state/units.ts");
const { entriesOf, groupsOf } = await import("../../src/extensions/models/state/lists.ts");

const { clipsOf } = await import("../../src/extensions/models/state/clips.ts");

const legend = (itemId: number, name: string, picture: string) => ({
  itemId,
  name,
  speciesName: "Pengu",
  loadoutsIcon: `/lol-game-data/assets/ASSETS/Characters/PetPenguKnight/${picture}`,
});

const arena = (itemId: number, name: string, picture: string) => ({
  itemId,
  name,
  groupName: "Fates",
  loadoutsIcon: `/lol-game-data/assets/ASSETS/Loadouts/TFTMapSkins/${picture}`,
});

const champion = (id: string, name: string, cost: number) => ({
  key: name.toLowerCase(),
  id,
  name,
  cost,
  icon: `${name}.png`,
});

const byNumber = <T extends { itemId: number }>(things: T[]) =>
  new Map(things.map((thing) => [thing.itemId, thing]));

const NAMES: GameNames = {
  champions: [
    champion("DA_Elise19", "Elise", 1),
    { ...champion("DA_AkaliKDA19", "Акали", 5), key: "akalikda" },
    { ...champion("DA_AkaliTrueDamage19", "Акали", 5), key: "akalitruedamage" },
  ],
  legends: byNumber([legend(1001, "Classic Pengu ", "Tooltip_PenguKnight_Base_Classic_Tier1.png")]),
  arenas: byNumber([
    arena(21, "Akana Arena", "Square_Battlefield_LG_Akana.png"),
    arena(22, "Elise's Den", "Square_Battlefield_LG_Elise.png"),
  ]),
  langs: { champions: undefined, legends: "en", arenas: "en" },
  pictureOf: (path) => `/files/${path}`,
  clientPictureOf: (path) => `/client/${path.split("/").at(-1)}`,
};

const model = (
  kind: ListedModel["kind"],
  key: string,
  place: string,
  more: Partial<ListedModel> = {},
): ListedModel => ({ key, kind, package: place, file: `${key}.glb`, ...more });

const unitCalled = (units: Unit[], name: string) => {
  const unit = units.find((one) => one.name === name);
  assert.ok(unit, `no ${name} in ${units.map((one) => one.name).join(", ")}`);
  return unit;
};

test("a champion has its name, its cost and what it turns into", () => {
  const woman = { mesh: "/Character_Elise/SK_Elise", champion: "elise" };
  const [elise, ...others] = unitsOf(
    [
      model("character", "elisespider19", "/Set_19/Champions/Elise/DA_EliseSpider19", {
        mesh: "/Character_Elise/SK_Spider",
        champion: "elise",
      }),
      model("champion", "elise19", "/Set_19/Champions/Elise/DA_Elise19", woman),
      // the same one with other numbers
      model("champion", "elise19_override", "/Set_19/Champions/Elise/DA_Elise19_Override", woman),
    ],
    NAMES,
  );
  assert.equal(others.length, 0);
  assert.equal(elise.id, "elise19");
  assert.equal(elise.name, "Elise");
  assert.equal(elise.cost, 1);
  assert.equal(elise.page, "elise");
  assert.equal(elise.picture, "/files/Elise.png");
  assert.deepEqual(
    elise.forms.map(({ name, keys }) => [name, ...keys]),
    [
      ["", "elise19", "elise19_override"],
      ["Spider", "elisespider19"],
    ],
  );
});

test("two champions with one name are told apart, in every alphabet", () => {
  const units = unitsOf(
    [
      model("champion", "akalikda19", "/Set_19/Champions/AkaliKDA/DA_AkaliKDA19", {
        champion: "akalikda",
      }),
      model(
        "champion",
        "akalitruedamage19",
        "/Set_19/Champions/AkaliTrueDamage/DA_AkaliTrueDamage19",
        { champion: "akalitruedamage" },
      ),
    ],
    NAMES,
  );
  assert.deepEqual(
    units.map(({ name, about }) => `${name}: ${about}`),
    ["Акали: KDA", "Акали: True Damage"],
  );
});

test("a champion that the list of the set does not have keeps the name in its files", () => {
  const [template] = unitsOf(
    [model("champion", "18_templatemelee", "/Set_Shared/Champions/TemplateMeleeChampion/DA_18")],
    NAMES,
  );
  assert.equal(template.name, "Template Melee Champion");
  assert.equal(template.picture, "");
  assert.equal(template.cost, undefined);
});

test("the stars of a little legend are one unit", () => {
  const tiers = [3, 1, 2].map((tier) =>
    model(
      "tactician",
      `penguknight_base_classic_tier${tier}`,
      `/Tactician_PenguKnight_Base/Base/DA_PenguKnight_Base_Classic_Tier${tier}`,
      { itemId: 1001 },
    ),
  );
  const [pengu, ...others] = unitsOf(tiers, NAMES);
  assert.equal(others.length, 0);
  assert.equal(pengu.name, "Classic Pengu");
  assert.deepEqual(
    pengu.forms.map(({ name }) => name),
    ["★", "★★", "★★★"],
  );
});

test("an arena has its name and its picture, and is not the champion it is named after", () => {
  const units = unitsOf(
    [
      model("champion", "elise19", "/Set_19/Champions/Elise/DA_Elise19", { champion: "elise" }),
      model("arena", "elise", "/Arena_Elise/DA_Elise", { itemId: 22 }),
    ],
    NAMES,
  );
  const den = unitCalled(units, "Elise's Den");
  assert.equal(den.picture, "/client/Square_Battlefield_LG_Elise.png");
  assert.equal(den.page, undefined);
  assert.equal(unitCalled(units, "Elise").page, "elise");
});

test("a legend and an arena that the client's lists do not have say their own name", () => {
  const units = unitsOf(
    [
      model("arena", "akana", "/Arena_Akana/DA_Arena_Akana", { itemId: 21 }),
      model("arena", "battleacademia", "/Arena_BattleAcademia/DA_Arena_BattleAcademia"),
      model(
        "tactician",
        "riversprite_bee_tier1",
        "/Tactician_RiverSprite_Bee/Base/DA_RiverSprite_Bee",
      ),
    ],
    NAMES,
  );
  assert.equal(unitCalled(units, "Akana Arena").about, "Fates");
  assert.equal(unitCalled(units, "Battleacademia").picture, "");
  assert.equal(unitCalled(units, "River Sprite Bee").about, "");
});

test("a monster has the name in its files", () => {
  const units = unitsOf(
    [
      model(
        "minion",
        "minion_elderdragon19",
        "/Set_19/Minions/Minion_ElderDragon19/DA_Minion_ElderDragon19",
      ),
      model("minion", "minion_melee", "/Set_Shared/Minions/Minion_Melee/DA_Minion_Melee"),
    ],
    NAMES,
  );
  unitCalled(units, "Elder Dragon");
  unitCalled(units, "Melee Minion");
});

test("a kind that came later is with the monsters, under its own heading and without a picture", () => {
  const [unit] = unitsOf([model("portal", "portal_sun", "/Set20/Portals/DA_PortalSun20")], NAMES);
  assert.deepEqual(
    [unit.list, unit.group, unit.name, unit.picture],
    ["monsters", "portal", "Portal Sun", ""],
  );
});

test("words of a name are said once", () => {
  assert.equal(wordsIn("DA_ElderDragon19"), "Elder Dragon");
  assert.equal(wordsIn("Tactician_Pengu_Base_PenguBase"), "Pengu Base");
});

test("the overview has headings, and finds a unit by any of its keys", () => {
  const units = unitsOf(
    [
      model(
        "tactician",
        "penguknight_base_classic_tier1",
        "/Tactician_PenguKnight_Base/Base/DA_A_Tier1",
      ),
      model(
        "tactician",
        "chibiahri_base_classic_tier1",
        "/Tactician_ChibiAhri_Base/Base/DA_B_Tier1",
      ),
      model("tactician", "styletwoahri_base_tier1", "/Tactician_UnboundAhri_Base/Base/DA_C_Tier1"),
    ],
    NAMES,
  );
  const entries = entriesOf(units, "legends");
  const legends = { id: "legends" };
  const headings = ["champions", "legends", "chibis", "unbound"].map((id) => ({ id }));
  const groupsWith = (text: string) => groupsOf(entries, legends, headings, { text, filters: {} });
  assert.deepEqual(
    groupsWith("").map(({ id, things }) => [id, things.length]),
    [
      ["legends", 1],
      ["chibis", 1],
      ["unbound", 1],
    ],
  );
  assert.deepEqual(
    groupsWith("styletwoahri").map(({ id }) => id),
    ["unbound"],
  );
  assert.deepEqual(entriesOf(units, "arenas"), []);
});

const played = (name: string, role?: ListedAnimation["role"]): ListedAnimation => ({
  name,
  seconds: 1,
  role,
});

const labelsOf = (animations: ListedAnimation[], key: string, mesh: string) => {
  const { clips, idle } = clipsOf(model("tactician", key, `/${key}`, { animations, mesh }));
  return { labels: clips.map(({ label }) => label), idle: idle?.name };
};

test("the animations every unit has come first, and none has the unit's name in it", () => {
  const { labels, idle } = labelsOf(
    [
      played("AS_EliseIonicSparkDance2"),
      played("AS_EliseIonicSparkDeath", "death"),
      played("AS_EliseIonicSparkAttack1", "attack"),
      played("AS_EliseIonicSparkRun1", "run"),
      played("AS_EliseIonicSparkIdle2", "idle"),
      played("AS_EliseIonicSparkIdle2", "idle"),
    ],
    "elise19",
    "/Character_Elise_IonicSpark/SK_Elise_IonicSpark",
  );
  assert.deepEqual(labels, ["Idle 2", "Run 1", "Attack 1", "Death", "Dance 2"]);
  assert.equal(idle, "AS_EliseIonicSparkIdle2");
});

test("a legend starts with an idle animation, whatever it is called", () => {
  const { labels, idle } = labelsOf(
    [played("AS_PetPenguDance"), played("AS_PetPenguIdleIn"), played("AS_PetPengudiveouttoidle")],
    "pengu_base",
    "/Character_PetPengu/SK_PetPengu",
  );
  assert.deepEqual(labels, ["Dance", "Dive out to idle", "Idle in"]);
  assert.equal(idle, "AS_PetPenguIdleIn");

  assert.equal(labelsOf([played("Wave"), played("Bow")], "x", "").idle, "Bow");
  assert.equal(labelsOf([], "x", "").idle, undefined);
});

test("what all animations of a model start with is left out, and no two have the same label", () => {
  const names = ["AS_X_Blue_Idle", "AS_X_Blue_Dance", "AS_X_Blue_dance"];
  const { clips, named } = clipsOf(
    model("tactician", "x", "/x", { animations: names.map((name) => played(name)) }),
  );
  assert.deepEqual(
    clips.map(({ label }) => label),
    ["Dance", "Dance (2)", "Idle"],
  );
  // the name stays the one that the .glb has
  assert.ok(names.every((name) => named(name)?.name === name));
});
