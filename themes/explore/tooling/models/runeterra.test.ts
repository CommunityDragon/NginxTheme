// Runeterra's guardians and boards as units: their names, order and animations, and which of them have a link.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { ListedModel, Unit } from "../../src/extensions/models/state/files.ts";
import type { Collectible, RuneterraNames } from "../../src/extensions/models/state/runeterra.ts";
import { known } from "../list-library.ts";

const { contentsOf, runeterraGame } = await import(
  "../../src/extensions/models/state/runeterra.ts"
);
const { entriesOf, groupsOf, headingsIn } = await import(
  "../../src/extensions/models/state/lists.ts"
);
const { partNames } = await import("../../src/extensions/models/state/clips.ts");
const { listedModel } = await import("../../src/lib/models-url.ts");

const thing = (id: string, name: string | null, more: Partial<Collectible> = {}): Collectible => ({
  id,
  name,
  collection: "RUINATION COLLECTION",
  rarity: "rare",
  released: "2021-11-23",
  isCollectible: true,
  picture: `${id}.png`,
  background: null,
  pictures: [],
  ...more,
});

const LABS = { collection: null, rarity: null, released: null, isCollectible: false };

const NAMES: RuneterraNames = {
  version: "lor/latest",
  things: [
    thing("id-chip", "Chip", { portrait: "chip-large.png", released: "2021-05-04" }),
    thing("id-urf", "Ruined Urf", { rarity: "legendary" }),
    thing("id-glade", "Vastayan Glade", { pictures: ["match.png"], background: "loading.png" }),
    thing("id-lab-a", "LABS", LABS),
    thing("id-lab-b", "LABS", LABS),
    thing("id-jungle", "Labs_JungleA_Playmat", LABS),
    thing("id-nameless", null, LABS),
  ],
  rarityOf: (id) => (id === "legendary" ? "Legendary" : "Rare"),
  lang: "en",
};

const model = (key: string, more: Partial<ListedModel> = {}): ListedModel => ({
  key,
  kind: key.split("_")[0],
  package: "",
  file: `${key}.glb`,
  ...more,
});

const MODELS = [
  model("board_glade", { id: "id-glade" }),
  model("board_lab", {
    id: "id-lab-a",
    mesh: "Assets/Prefabs/HeimerLabA_SpiritBlossom_Playmat.prefab",
  }),
  model("board_jungle", { id: "id-jungle", mesh: "Assets/Prefabs/Labs_JungleA_Playmat.prefab" }),
  model("board_empty", { id: "id-lab-b", file: undefined }),
  model("guardian_chip", { id: "ID-CHIP" }),
  model("guardian_urf", { id: "id-urf" }),
  model("guardian_teapot", { mesh: "Assets/Prefabs/Pet_TeaPot.prefab" }),
  model("guardian_kettle", { id: "id-nameless", mesh: "Assets/Prefabs/Pet_Kettle.prefab" }),
  model("guardian_veigar", { mesh: "Assets/Prefabs/Pet_Veigar.prefab" }),
];

const { units, headings } = contentsOf(MODELS, NAMES);
const unitOf = (id: string) => units.find((unit) => unit.id === id) as Unit;

test("a guardian and a board have the names and pictures of the game's lists", () => {
  const chip = unitOf("guardian_chip");
  assert.equal(chip.name, "Chip");
  assert.equal(chip.list, "guardians");
  assert.equal(chip.about, "Rare · May 4, 2021");
  assert.equal(chip.picture, "/lor/latest/chip-large.png");
  assert.equal(chip.lang, undefined);
  assert.equal(unitOf("guardian_urf").about, "Legendary · Nov 23, 2021");
  assert.equal(unitOf("board_glade").picture, "/lor/latest/match.png");
});

test("what has no name of its own to read has the makers' words", () => {
  const lab = unitOf("board_lab");
  assert.deepEqual([lab.name, lab.about, lab.lang], ["Heimer Lab A Spirit Blossom", "LABS", "en"]);
  assert.equal(unitOf("board_jungle").name, "Labs Jungle A");
  assert.equal(unitOf("board_jungle").about, "");
  assert.deepEqual(
    [unitOf("guardian_teapot").name, unitOf("guardian_teapot").picture],
    ["Tea Pot", ""],
  );
  assert.deepEqual(
    [unitOf("guardian_kettle").name, unitOf("guardian_kettle").about],
    ["Kettle", ""],
  );
});

test("a list starts with the newest, and what nobody can get is under the last heading", () => {
  const groupsIn = (list: string, text = "") => {
    const entries = entriesOf(units, list);
    return groupsOf(entries, { id: list }, headingsIn(headings, entries), {
      text,
      filters: {},
    }).map(({ id, things }) => [id, things.map((listed) => listed.thing.id)]);
  };
  assert.deepEqual(groupsIn("guardians"), [
    ["guardians", ["guardian_urf", "guardian_chip"]],
    ["unowned", ["guardian_kettle", "guardian_teapot"]],
  ]);
  // a board without a file is left out, and so is the guardian whose parts fly apart
  assert.equal(unitOf("guardian_veigar"), undefined);
  assert.deepEqual(groupsIn("boards"), [
    ["boards", ["board_glade"]],
    ["unowned", ["board_lab", "board_jungle"]],
  ]);
  assert.deepEqual(groupsIn("guardians", "ruination"), [
    ["guardians", ["guardian_urf", "guardian_chip"]],
  ]);
});

/** the labels of a guardian's animations, in order, and the one it starts with */
function clipsOf(animations: [name: string, role: string][]) {
  const guardian = model("guardian_chip", {
    animations: animations.map(([name, role]) => ({ name, role, seconds: 1 })),
  });
  const { clips, idle } = runeterraGame.clipsOf(
    guardian,
    unitOf("guardian_chip"),
    known("clip_dance"),
  );
  return { labels: clips.map(({ label }) => label), start: idle?.name };
}

test("the animations are named after what the game plays them for", () => {
  const { labels, start } = clipsOf([
    ["Dance Max", "dance"],
    ["Alarm Max", "lose"],
    ["Celebration Max", "win"],
    ["Default TransitionTo Interact", "transition"],
    ["Interact TransitionTo Default", "transition"],
    ["Headtrack Up", "headtrack"],
    ["Default Idle Happy", "board_idle"],
    ["Default Idle Neutral", "board_idle"],
    ["PayOff", "payoff"],
    ["PayOff2", "payoff"],
    ["Store Idle", "idle"],
  ]);
  assert.equal(start, "Store Idle");
  assert.deepEqual(labels, [
    "text: clip_idle",
    "text: clip_win",
    "text: clip_lose",
    "text: clip_payoff (1)",
    "text: clip_payoff (2)",
    "text: clip_board_idle (Happy)",
    "text: clip_board_idle (Neutral)",
    "text: clip_transition (Default to interact)",
    "text: clip_transition (Interact to default)",
    "Dance",
  ]);
});

test("the parts are named without the makers' endings", () => {
  assert.deepEqual(
    partNames(["Poro_Birthday_Body_MD", "Poro_Birthday_EyesL_MD"], "guardian_poro_birthday"),
    ["Body", "Eyes l"],
  );
  assert.deepEqual(partNames(["Head_Mesh", "Flying_target_MD1"], ""), ["Head", "Flying target"]);
});

test("a board is seen from its front, and both lead back to the page about them", () => {
  assert.equal(runeterraGame.poseOf?.(model("board_glade"))?.start.isFlat, true);
  assert.equal(runeterraGame.poseOf?.(model("guardian_chip")), undefined);

  const linksOf = (id: string) => {
    const unit = unitOf(id);
    return runeterraGame.linksOf("lor/latest", unit, unit.forms[0]);
  };
  assert.deepEqual(linksOf("board_glade"), [
    { href: "/lor/latest/?view=cards&board=id-glade", text: "board" },
  ]);
  assert.deepEqual(linksOf("guardian_teapot"), []);
});

test("only what has a file in the list has a link to its model", async () => {
  const { fetch: browserFetch } = globalThis;
  const asked: string[] = [];
  globalThis.fetch = (async (url: string) => {
    asked.push(url);
    // a version from before the light lists
    return url.includes("/light-lists/")
      ? new Response("", { status: 404 })
      : Response.json({ models: MODELS });
  }) as typeof fetch;
  assert.equal(await listedModel("lor/latest", "id-glade"), "board_glade");
  assert.equal(await listedModel("lor/latest", "id-lab-b"), undefined);
  assert.equal(await listedModel("lor/latest", "id-none"), undefined);
  assert.deepEqual(asked, [
    "/lor/latest/cdragon/light-lists/models.json",
    "/lor/latest/cdragon/models/models.json",
  ]);
  globalThis.fetch = browserFetch;
});
