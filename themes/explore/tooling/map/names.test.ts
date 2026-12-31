// Which maps the page lists, and which one a folder opens with (src/extensions/map/state/names.ts). A map that a
// patch brings has to be there without a change of the code.
import assert from "node:assert/strict";
import { test } from "node:test";
import "../list-library.ts";

const { firstMapIn, groupMaps, loadMaps } = await import("../../src/extensions/map/state/names.ts");

const MEGA = 1_000_000;

/** as the client has them, and a map that nobody has seen yet */
const MODES = [
  { id: 11, name: "Summoner's Rift", mapStringId: "SR" },
  { id: 12, name: "Random Map", mapStringId: "HA" },
  { id: 22, name: "Teamfight Tactics", mapStringId: "TFT" },
  { id: 30, name: "Arena", mapStringId: "TGR" },
  { id: 77, name: "Brand New Mode", mapStringId: "BN" },
];
const ARENAS = [
  {
    name: "Backstage at Dusk",
    loadoutsIcon:
      "/lol-game-data/assets/ASSETS/Loadouts/TFTMapSkins/Square_Battlefield_Lg_Backstage_Dusk.png",
  },
];
const STARTS = [
  { key: "map11", version: "base_srx" },
  { key: "map12", version: "base" },
  { key: "map30", version: "mainmap" },
  { key: "map77", version: "island_v3" },
];
const SIZES: Record<string, number> = {
  "map11/base": 27 * MEGA,
  "map11/base_srx": 92 * MEGA,
  "map12/base": 22 * MEGA,
  "map12/bloom": 42 * MEGA,
  "map22/anniversary": 3 * MEGA,
  "map22/backstage_dusk": MEGA,
  "map22/base": 2 * MEGA,
  "map30/arenaa": 5 * MEGA,
  "map30/arenab": 8 * MEGA,
  "map30/mainmap": 900,
  "map77/blockout": 60 * MEGA,
  "map77/island_v3": 50 * MEGA,
  "map78/something_else": 10 * MEGA,
  "sr/ultbook": 20 * MEGA,
};
const files = Object.entries(SIZES).map(([id, size]) => ({ id, size }));
const facts = { modes: MODES, arenas: ARENAS, starts: STARTS, howlingAbyss: "Howling Abyss" };

test("every folder is listed, with the map that a match starts with first", () => {
  const groups = groupMaps(files, facts).map(({ map, name, maps }) => [map, name, maps[0].id]);
  assert.deepEqual(groups, [
    [11, "Summoner's Rift", "map11/base_srx"],
    [12, "Howling Abyss", "map12/base"],
    [30, "Arena", "map30/arenaa"],
    [77, "Brand New Mode", "map77/island_v3"],
    [78, "Map 78", "map78/something_else"],
    [22, "Teamfight Tactics", "map22/base"],
  ]);
});

test("the main one has the name of its mode, and the others theirs", () => {
  const names = groupMaps(files, facts).flatMap(({ maps }) =>
    maps.map(({ id, name }) => [id, name]),
  );
  const nameOf = Object.fromEntries(names);
  assert.equal(names.length, files.length);
  assert.equal(nameOf["map77/island_v3"], "Brand New Mode");
  assert.equal(nameOf["map77/blockout"], "Blockout");
  assert.equal(nameOf["map30/arenab"], "Arena B");
  assert.equal(nameOf["map22/backstage_dusk"], "Backstage at Dusk");
  assert.equal(nameOf["sr/ultbook"], "Ultbook");
});

test("an arena finds its picture by the words that the two share", () => {
  const picture = (name: string, file: string) => ({
    name,
    loadoutsIcon: `/lol-game-data/assets/ASSETS/Loadouts/TFTMapSkins/Square_Battlefield_Lg_${file}.png`,
  });
  const arenas = [
    picture("Lunar Harbour", "Glow_LunarHarbour"),
    picture("Moon Garden", "Moon_Garden_Dusk"),
    picture("Moon Garden at Night", "Moon_Garden_Night"),
    picture("Jinx's Odyssey", "Odyssey_Jinx"),
    picture("Jinx's Fun Land", "Glow_JinxFunLand"),
    picture("Golden Bakery", "DawnofHeroes_GoldenBakery"),
  ];
  const names = [
    "lunarharbour",
    "set42_jinx",
    "set42_5_moon",
    "odyssey_jinx",
    "set5_5_kitchen",
    "gwen",
  ];
  const arenaFiles = [...names, "base"].map((name) => ({ id: `map22/${name}`, size: MEGA }));
  const [{ maps }] = groupMaps(arenaFiles, { ...facts, arenas });
  const nameOf = Object.fromEntries(maps.map(({ id, name }) => [id.split("/")[1], name]));
  assert.equal(nameOf.lunarharbour, "Lunar Harbour");
  assert.equal(nameOf.odyssey_jinx, "Jinx's Odyssey");
  assert.equal(nameOf.set42_jinx, "Jinx's Fun Land", "the other one is another file's");
  assert.equal(nameOf.set42_5_moon, "Set 42 5 moon", "two have that word");
  assert.equal(nameOf.set5_5_kitchen, "Golden Bakery");
  assert.equal(nameOf.gwen, "Gwen");
});

test("without the finished list a map still opens", () => {
  const groups = groupMaps(files, { ...facts, modes: [], starts: [] });
  const first = Object.fromEntries(groups.map(({ map, maps }) => [map, maps[0].id]));
  assert.deepEqual(first, {
    11: "map11/base",
    12: "map12/base",
    22: "map22/base",
    30: "map30/arenaa",
    77: "map77/blockout",
    78: "map78/something_else",
    sr: "sr/ultbook",
  });
});

/** a server that has these files, and says no to anything else */
function serve(answers: Record<string, unknown>) {
  const { fetch: before } = globalThis;
  globalThis.fetch = (async (url: string) =>
    url in answers
      ? Response.json(answers[url])
      : new Response("", { status: 404 })) as typeof fetch;
  return () => {
    globalThis.fetch = before;
  };
}

test("a new folder on the server is all that a new map needs", async () => {
  const root = "/json/lol/latest/game/data/maps/mapgeometry/";
  const folder = (name: string) => ({ name, type: "directory" });
  const file = (name: string, size: number) => ({ name, type: "file", size });
  const stop = serve({
    [root]: [folder("map11"), folder("map77"), file("readme.txt", 3)],
    [`${root}map11/`]: [file("base_srx.mapgeo", 92 * MEGA), file("base_srx.materials.bin", MEGA)],
    [`${root}map77/`]: [file("blockout.mapgeo", 60 * MEGA), file("island_v3.mapgeo", 50 * MEGA)],
    "/lol/latest/cdragon/maps/en_us.json": { maps: STARTS },
  });
  try {
    const list = await loadMaps("lol/latest", "Howling Abyss");
    assert.equal(firstMapIn(list, ""), "map11/base_srx");
    assert.equal(firstMapIn(list, "map77"), "map77/island_v3");
    assert.equal(firstMapIn(list, "map99"), undefined);
    assert.deepEqual(
      list.groups.map(({ name }) => name),
      ["Map 11", "Map 77"],
    );
  } finally {
    stop();
  }
});
