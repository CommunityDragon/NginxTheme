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
import type { OwnedThing } from "../../src/lib/tft-owned.ts";

const { wordsIn } = await import("../../src/extensions/models/state/names.ts");
const { unitsOf } = await import("../../src/extensions/models/state/units.ts");
const { entriesOf, groupsOf } = await import("../../src/extensions/models/state/lists.ts");

const { clipsByName, clipsOf, startIn } = await import(
  "../../src/extensions/models/state/clips.ts"
);

/** of one of the game's lists; League's client has no key, no rarity and no stars for it */
const owned = (key: string, itemId: number, name: string, more = {}): OwnedThing => ({
  key,
  itemId,
  name,
  family: "",
  rarity: "",
  stars: 0,
  picture: `/pictures/${name}.png`,
  ...more,
});

const champion = (id: string, name: string, cost: number) => ({
  key: name.toLowerCase(),
  id,
  name,
  cost,
  icon: `${name}.png`,
});

const NAMES: GameNames = {
  champions: [
    champion("DA_Elise19", "Elise", 1),
    { ...champion("DA_AkaliKDA19", "Акали", 5), key: "akalikda" },
    { ...champion("DA_AkaliTrueDamage19", "Акали", 5), key: "akalitruedamage" },
  ],
  lang: undefined,
  legends: {
    things: [
      owned("", 1001, "Classic Pengu", { family: "Pengu" }),
      owned("dragon_tier1", 7001, "Choncc", { stars: 3, rarity: "mythic" }),
      owned("fox_a_tier1", 7002, "Fox", { stars: 1 }),
      owned("fox_b_tier1", 7003, "Fox", { stars: 2 }),
    ],
    lang: "en",
  },
  arenas: {
    things: [owned("akana", 21, "Akana Arena", { family: "Fates" }), owned("", 22, "Elise's Den")],
    lang: "en",
  },
  pictureOf: (path) => `/files/${path}`,
  monsters: new Map([
    ["tft/plugins/gamefeatures/set_19/content/minions/minion_raptormini19/", "/files/raptor.png"],
    ["tft/plugins/gamefeatures/set20/content/portals/", "/files/portal.png"],
  ]),
  rarityOf: (rarity) => rarity,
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

test("the light list says itself which models look the same", () => {
  const light = (key: string, look: string) =>
    model("champion", key, `/Set_19/Champions/Elise/DA_${key}`, { champion: "elise", look });
  const [elise, ...others] = unitsOf(
    [
      light("elise19", "elise19"),
      light("elise19_override", "elise19"),
      light("elisespider19", "elisespider19"),
    ],
    NAMES,
  );
  assert.equal(others.length, 0);
  assert.deepEqual(
    elise.forms.map(({ keys }) => keys),
    [["elise19", "elise19_override"], ["elisespider19"]],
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

test("a legend has the stars that its list says, whatever its key ends in", () => {
  const legend = (key: string, itemId: number) =>
    model("tactician", key, `/Tactician_${key.split("_")[0]}_Base/Base/DA_${key}`, { itemId });
  const units = unitsOf(
    [legend("fox_b_tier1", 7003), legend("fox_a_tier1", 7002), legend("dragon_tier1", 7001)],
    NAMES,
  );
  const formsCalled = (name: string) =>
    unitCalled(units, name).forms.map((form) => [form.name, form.model.key]);
  assert.deepEqual(formsCalled("Fox"), [
    ["★", "fox_a_tier1"],
    ["★★", "fox_b_tier1"],
  ]);
  assert.deepEqual(formsCalled("Choncc"), [["", "dragon_tier1"]]);
  assert.equal(unitCalled(units, "Choncc").rarity, "mythic");
});

test("a legend of a species nobody told of stands with the legends, under its own name", () => {
  const [unit] = unitsOf(
    [model("tactician", "stylethreelux_a", "/Tactician_StyleThreeLux_Base/DA_A", { itemId: 99 })],
    { ...NAMES, legends: { things: [owned("stylethreelux_a", 99, "Lux", { family: "Lux" })] } },
  );
  assert.deepEqual([unit.group, unit.name, unit.about], ["legends", "Lux", "Lux"]);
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
  assert.equal(den.picture, "/pictures/Elise's Den.png");
  assert.equal(den.page, undefined);
  assert.equal(unitCalled(units, "Elise").page, "elise");
});

test("a legend and an arena that no list has say their own name", () => {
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

test("a monster has the name and the picture in its files, or the picture of its namesake", () => {
  const monster = (key: string, file: string, name?: string) =>
    model("minion", key, `/Set_19/Minions/${file}/DA_${file}`, { name });
  const units = unitsOf(
    [
      monster("minion_elderdragon19", "Minion_ElderDragon19"),
      monster("minion_raptor19", "Minion_Raptor19", "Razorbeak"),
      monster("minion_raptormini19", "Minion_RaptorMini19", "Razorbeak"),
    ],
    NAMES,
  );
  assert.deepEqual(
    units.map(({ name, about, picture }) => [name, about, picture]),
    [
      ["Elder Dragon", "", ""],
      ["Razorbeak", "", "/files/raptor.png"],
      ["Razorbeak", "Mini", "/files/raptor.png"],
    ],
  );
});

test("a kind that came later is with the monsters, under its own heading", () => {
  const [unit] = unitsOf([model("portal", "portal_sun", "/Set20/Portals/DA_PortalSun20")], NAMES);
  assert.deepEqual(
    [unit.list, unit.group, unit.name, unit.picture],
    ["monsters", "portal", "Portal Sun", "/files/portal.png"],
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

test("a model begins to play before more than the names in its file is known", () => {
  const light = model("champion", "elise19", "/x/DA_Elise19", { idle: "AS_EliseWait" });
  const names = ["AS_EliseIdle", "AS_EliseRun", "AS_EliseWait"];
  const early = clipsByName(light, names, clipsOf);
  assert.equal(startIn(early, undefined)?.name, "AS_EliseWait");
  assert.equal(startIn(early, "AS_EliseRun")?.name, "AS_EliseRun");
  assert.equal(startIn(early, "AS_AhriRun")?.name, "AS_EliseWait");

  // a game that shows only what it has a role for can still play what an address asks for
  const byRole = ({ animations = [], ...rest }: ListedModel) =>
    clipsOf({ ...rest, animations: animations.filter(({ role }) => role) });
  const { clips, idle } = clipsByName(light, names, byRole);
  assert.equal(idle?.name, "AS_EliseWait");
  assert.deepEqual(clips.map(({ name }) => name).sort(), names);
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
