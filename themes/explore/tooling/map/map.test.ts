// The map viewer's readers (src/extensions/map/state), on small maps made here and on pieces of the
// game's data as raw has them.
import assert from "node:assert/strict";
import { test } from "node:test";
import { askedIn, picksHash, readPicks } from "../../src/extensions/map/state/address.ts";
import { grassOf } from "../../src/extensions/map/state/grass.ts";
import { boardOf, boxOf, groundOf } from "../../src/extensions/map/state/ground.ts";
import { choicesOf, readRules, whatShows } from "../../src/extensions/map/state/layers.ts";
import { type MapGeometry, parseMapGeometry } from "../../src/extensions/map/state/mapgeo.ts";
import { picturePath, readMaterials } from "../../src/extensions/map/state/materials.ts";
import { type Piece, piecesOf } from "../../src/extensions/map/state/renderer.ts";
import { readSettings } from "../../src/extensions/map/state/settings.ts";
import { valueReader, vertexCount } from "../../src/extensions/map/state/vertices.ts";
import { nameHash } from "../../src/lib/scene/name-hash.ts";
import { mapFile, type Tile } from "./map-file.ts";

const RIFT = "map11/base_srx";
const ARENA = "map22/base";

/** a material of the game's data that wears one picture */
const material = (picture: string, more: object = {}, shader = "DefaultEnv_Flat") => ({
  __type: "StaticMaterialDef",
  samplerValues: [{ TextureName: "DiffuseTexture", texturePath: picture }],
  techniques: [{ passes: [{ shader: `Shaders/StaticMesh/${shader}`, ...more }] }],
});
const GROUND = { Ground: material("ASSETS/Maps/Ground.tex") };

interface TestMap {
  geometry: MapGeometry;
  pieces: Piece[];
}

function mapWith(tiles: Tile[], bin: Record<string, unknown> = GROUND): TestMap {
  const geometry = parseMapGeometry(mapFile(tiles));
  return { geometry, pieces: piecesOf(geometry, readMaterials(bin)) };
}

test("every version of the file reads the same", () => {
  const tiles = [
    { material: "Ground", light: "Lightmaps/0.tex", layers: 5, rule: 7 },
    { material: "Water", at: [100, 0] as [number, number], flags: 1 },
  ];
  for (const version of [13, 14, 15, 16, 17, 18]) {
    const { meshes, vertexBuffers } = parseMapGeometry(mapFile(tiles, version));
    const [ground, water] = meshes;
    assert.equal(vertexBuffers.length, 2, `version ${version}`);
    assert.deepEqual(
      ground.draws,
      [{ material: "Ground", firstIndex: 0, indexCount: 6 }],
      `version ${version}`,
    );
    assert.deepEqual(ground.light?.scale, [0.5, 0.5]);
    assert.equal(ground.light?.file, "Lightmaps/0.tex");
    assert.equal(ground.layers, 5);
    assert.equal(ground.rule, version >= 15 ? 7 : 0);
    assert.equal(water.light, undefined);
    assert.deepEqual(water.low, [100, 10, 0]);
    assert.equal(water.flags, 1);
  }
});

test("a mesh whose end is missing does not take the next one with it", () => {
  const tiles = [
    { material: "Glass", isCutShort: true },
    { material: "Ground", at: [100, 0] as [number, number], light: "ASSETS/Lightmaps/0.tex" },
  ];
  const { meshes } = parseMapGeometry(mapFile(tiles, 17));
  assert.deepEqual(
    meshes.map(({ draws, light }) => [draws[0].material, light?.file]),
    [
      ["Glass", undefined],
      ["Ground", "ASSETS/Lightmaps/0.tex"],
    ],
  );
});

test("a file that is no map says so", () => {
  assert.throws(() => parseMapGeometry(mapFile([], 19)), /version 19/);
  assert.throws(() => parseMapGeometry(new TextEncoder().encode("nothing of it").buffer), /not a/);
});

test("vertices are read from the file's bytes", () => {
  const { geometry } = mapWith([{ material: "Ground", at: [50, 60], times: 3 }]);
  const [mesh] = geometry.meshes;
  const position = valueReader(geometry, mesh, "position");
  const picture = valueReader(geometry, mesh, "uv");
  assert.equal(vertexCount(geometry, mesh), 4);
  assert.deepEqual(
    [0, 1, 2].map((part) => position?.(2, part)),
    [150, 10, 160],
  );
  assert.deepEqual(
    [0, 1].map((part) => picture?.(2, part)),
    [3, 3],
  );
  assert.equal(valueReader(geometry, mesh, "color"), undefined);
});

test("a picture that ends at a tile's edges does not repeat, so no line shows between two tiles", () => {
  const { pieces } = mapWith([{ material: "Ground" }, { material: "Ground", times: 2 }]);
  assert.deepEqual(
    pieces.map(({ repeats }) => repeats),
    [
      [false, false],
      [true, true],
    ],
  );
});

test("meshes that bend the picture or show only with fewer effects are left out", () => {
  const tiles = [0, 1, 2, 8].map((flags) => ({ material: "Ground", flags }));
  assert.deepEqual(
    mapWith(tiles).pieces.map(({ mesh }) => mesh.flags),
    [0, 1],
  );
});

test("the camera flies over the middle of where the game is played", () => {
  const { geometry, pieces } = mapWith([
    { material: "Ground", at: [100, 100], side: 500 },
    { material: "Ground", at: [5000, 5000] },
  ]);
  const { low, high, height } = groundOf(geometry, pieces, { low: [0, 0], high: [1000, 800] });
  // the viewer's x goes the other way
  assert.deepEqual(
    [low, high],
    [
      [-1000, 0],
      [-0, 800],
    ],
  );
  assert.equal(height, 10);
  assert.deepEqual(boxOf(pieces), { low: [100, 100], high: [5100, 5100] });
  // a carousel stands in the middle of a far larger area, and every board at the same height
  const board = boardOf(pieces, { low: [0, 0], high: [15_000, 4000] });
  assert.deepEqual([board.low, board.high, board.height], [[-10_000, 0], [-5000, 4000], 0]);
});

// ---- materials ----

test("a picture's path is raw's", () => {
  assert.equal(picturePath("ASSETS/Maps/Rock_A.tex"), "assets/maps/rock_a.png");
  assert.equal(picturePath("ASSETS/Maps/Rock_A.dds"), "assets/maps/rock_a.png");
  assert.equal(picturePath("{64755455029cfb54}"), "unknown/64755455029cfb54.png");
});

test("materials say how their picture is laid over what is behind", () => {
  const materials = readMaterials({
    Rock: material("rock.tex"),
    Glass: material("glass.tex", { blendEnable: true, dstColorBlendFactor: 7 }),
    Glow: material("glow.tex", { blendEnable: true, dstColorBlendFactor: 1 }),
    Shadow: material("white.tex", { blendEnable: true, srcColorBlendFactor: 4 }),
    Wall: material("wall.tex", { blendEnable: true }),
    Writer: material("noise.tex", { writeMask: 32, stencilEnable: true, stencilReferenceVal: 7 }),
    Leaves: material("leaves.tex", {}, "DefaultEnv_Flat_AlphaTest"),
    Mirror: material("mirror.tex", {}, "PlanarReflection"),
    Sky: material("sky.tex", { shaderMacros: { NO_BAKED_LIGHTING: "1" } }),
    Bush: material("bush.tex", { shaderMacros: { FEATURE_MASKED: "1" } }),
    "{0000002a}": { __type: "VfxSystemDefinitionData" },
  });
  const named = (name: string) => materials.get(nameHash(name));
  assert.equal(named("Rock")?.blend, "solid");
  assert.equal(named("Glass")?.blend, "alpha");
  assert.equal(named("Glow")?.blend, "add");
  assert.equal(named("Shadow")?.blend, "multiply");
  assert.equal(named("Wall")?.blend, "solid");
  assert.ok(named("Bush")?.cut);
  assert.equal(named("Rock")?.cut, 0);
  assert.deepEqual([named("Writer")?.blend, named("Writer")?.marks], ["none", 7]);
  assert.equal(named("Leaves")?.cut, 0.3);
  assert.equal(named("Rock")?.isLit, true);
  assert.equal(named("Sky")?.isLit, false);
  assert.equal(named("Mirror"), undefined);
  assert.equal(materials.size, 9);
});

test("a sky's colour lies over its picture when the switch for it is on", () => {
  const sky = (on?: boolean) => ({
    ...material("sky.tex", {}, "TFT_Skybox"),
    paramValues: [{ name: "Color_Blend", value: [0.1, 0.2, 0.3, 1] }],
    switches: [{ name: "USE_COLOR_BLEND", on }],
  });
  const materials = readMaterials({ Blue: sky(), Plain: sky(false) });
  assert.deepEqual(materials.get(nameHash("Blue"))?.overlay, [0.1, 0.2, 0.3]);
  assert.deepEqual(materials.get(nameHash("Plain"))?.overlay, [0.5, 0.5, 0.5]);
});

test("bushes take their colour from the map's picture of it, unless the switch is off", () => {
  const bush = (switches: object[]) => ({ ...material("bush.tex", {}, "VertexDeform"), switches });
  const materials = readMaterials({
    Bush: bush([{ name: "USE_GRASS_TINT_MAP" }]),
    Lily: bush([{ name: "USE_GRASS_TINT_MAP", on: false }]),
  });
  assert.equal(materials.get(nameHash("Bush"))?.isGrass, true);
  assert.equal(materials.get(nameHash("Lily"))?.isGrass, false);
});

test("the grass's pictures are found by the map they are for", () => {
  const skins = [
    { __type: "MapSkin", mMapContainerLink: "Maps/MapGeometry/Map11/Arcade" },
    {
      __type: "MapSkin",
      mMapContainerLink: "Maps/MapGeometry/Map11/Base_SRX",
      mGrassTintTexture: "assets/grass.tex",
      mAlternateAssets: {
        mAlternateAssets: [
          { mVisibilityFlagName: "Ocean", mGrassTintTextureName: "assets/grass_ocean.tex" },
          { mVisibilityFlagName: "Unheard of", mGrassTintTextureName: "assets/other.tex" },
        ],
      },
    },
  ];
  assert.deepEqual(
    [...grassOf(skins, RIFT)],
    [
      [0, "assets/grass.png"],
      [8, "assets/grass_ocean.png"],
    ],
  );
  assert.equal(grassOf(skins, "map11/nothing").size, 0);
});

// ---- what the map says about itself ----

const container = (...components: object[]) => ({
  __type: "MapContainer",
  boundsMax: [4000, 4000],
  components,
});

test("a lighting volume goes before the map's sun", () => {
  const sun = { __type: "MapSunProperties", lightMapColorScale: 0.6 };
  const volume = {
    __type: "MapLightingVolume",
    lightMapColorScale: 2,
    sunColor: [0.5, 0.25, 1, 1],
    sunDirection: [0, 3, 4],
    SunIntensityScale: 2,
  };
  const alone = readSettings({ Map: container(sun) });
  assert.equal(alone.light.scale, 0.6);
  assert.deepEqual(alone.bounds, { low: [0, 0], high: [4000, 4000] });

  const both = readSettings({
    Map: container(sun),
    Chunk: { __type: "MapPlaceableContainer", items: { "{1}": null, "{2}": volume } },
  });
  assert.deepEqual(both.light, { scale: 2, sun: [1, 0.5, 2], direction: [0, 0.6, 0.8] });
  assert.equal(readSettings({}).bounds, undefined);
});

// ---- versions of a map ----

/** a rule for the base and the ocean, one for the walled pit, and what is made of them */
const RULES = {
  Ocean: { __type: "{c406a533}", "{27639032}": 8 },
  Walled: { __type: "{ec733fe2}", "{8bff8cdf}": 2 },
  Event: { __type: "MutatorMapVisibilityController" },
  NotOcean: { __type: "ChildMapVisibilityController", Parents: ["Ocean"], ParentMode: 3 },
  Both: { __type: "ChildMapVisibilityController", Parents: ["Ocean", "Walled"] },
};

/** which pieces show, a digit each */
function shownIn({ geometry, pieces }: TestMap, path: string, layer: number, pit = 1) {
  const rules = readRules(RULES);
  const isShown = whatShows(choicesOf(geometry, pieces, rules, path), rules, { layer, pit });
  return pieces.map((piece) => Number(isShown(piece))).join("");
}

test("a mesh shows by its layers and its rule", () => {
  const map = mapWith(
    ["", "Ocean", "Walled", "Event", "NotOcean", "Both"].map((rule) => ({
      material: "Ground",
      rule: rule ? nameHash(rule) : 0,
    })),
  );
  assert.equal(shownIn(map, RIFT, 1), "100010");
  assert.equal(shownIn(map, RIFT, 8), "110000");
  assert.equal(shownIn(map, RIFT, 8, 2), "111001");
});

test("the first layer's ground stays under a dragon's version, its bushes leave", () => {
  const map = mapWith([
    { material: "Ground", layers: 1 },
    { material: "Ground", layers: 1, change: 1 },
    { material: "Ground", layers: 1, rule: nameHash("NotOcean") },
    { material: "Ground", layers: 8 },
  ]);
  assert.equal(shownIn(map, RIFT, 1), "1110");
  assert.equal(shownIn(map, RIFT, 2), "1010");
  assert.equal(shownIn(map, RIFT, 8), "1001");
});

test("only the versions a map has can be picked", () => {
  const map = mapWith([
    { material: "Ground" },
    { material: "Ground", layers: 8 },
    { material: "Ground", layers: 16, change: 1 },
    { material: "Ground", rule: nameHash("Walled") },
  ]);
  const choices = choicesOf(map.geometry, map.pieces, readRules(RULES), RIFT);
  assert.deepEqual(
    choices.layers.map(({ text }) => text),
    ["base", "ocean"],
  );
  assert.deepEqual(
    choices.pits.map(({ text }) => text),
    ["pit_base", "pit_walled"],
  );
  assert.deepEqual(choices.start, { layer: 1, pit: 1 });

  const { geometry, pieces } = mapWith([{ material: "Ground" }]);
  const plain = choicesOf(geometry, pieces, new Map(), RIFT);
  assert.deepEqual(plain, { layers: [], pits: [], start: { layer: 1, pit: 1 } });
});

/** an arena's materials: before and after the number 7 is written, and what writes it */
const ARENA_BIN = {
  Board_A: material("a.tex"),
  Board_Level7_A: material("b.tex"),
  Before: material("c.tex", { stencilEnable: true, stencilCompareFunc: 6 }),
  After: material("d.tex", { stencilEnable: true, stencilCompareFunc: 7 }),
  Writer: material("e.tex", { stencilEnable: true, stencilReferenceVal: 7, writeMask: 32 }),
  Shadow: material("white.tex", { blendEnable: true, srcColorBlendFactor: 4 }),
};
const times = (count: number, material: string, layers = 255): Tile[] =>
  Array.from({ length: count }, () => ({ material, layers }));

test("an arena starts small and grows with the player's level", () => {
  const map = mapWith(
    [...times(1, "Board_A", 62), ...times(3, "Board_A", 64), ...times(3, "Board_Level7_A", 4)],
    ARENA_BIN,
  );
  const { layers, start } = choicesOf(map.geometry, map.pieces, new Map(), ARENA);
  assert.deepEqual(layers, [
    { bit: 64, text: "arenaStart" },
    { bit: 4, text: "arenaLater" },
  ]);
  assert.equal(start.layer, 64);
  // scenery shows in both, though it is not in the first one's layer
  assert.equal(shownIn(map, ARENA, 64), "1111000");
  assert.equal(shownIn(map, ARENA, 4), "1000111");
});

test("an arena's masks tell its versions apart where the layers don't", () => {
  const map = mapWith(
    [...times(3, "Before"), ...times(3, "After", 127), ...times(1, "Writer", 4)],
    ARENA_BIN,
  );
  const { layers } = choicesOf(map.geometry, map.pieces, new Map(), ARENA);
  assert.deepEqual(
    layers.map(({ bit }) => bit),
    [64, 4],
  );
  assert.equal(shownIn(map, ARENA, 64), "1110000");
  assert.equal(shownIn(map, ARENA, 4), "0001111");
});

test("an arena without a base starts in its first whole stage", () => {
  const map = mapWith(
    [...times(1, "Shadow", 64), ...times(1, "Board_A", 4), ...times(2, "Before", 8)],
    ARENA_BIN,
  );
  const { layers, start } = choicesOf(map.geometry, map.pieces, new Map(), ARENA);
  assert.deepEqual([layers, start.layer], [[], 12]);
});

test("a version without a board isn't offered", () => {
  const board: Tile = { material: "Board_A", at: [1500, 1500], side: 1000, layers: 64 };
  const later = times(3, "Board_Level7_A", 4);
  const bitsOf = (tiles: Tile[]) => {
    const { geometry, pieces } = mapWith(tiles, ARENA_BIN);
    return choicesOf(geometry, pieces, new Map(), ARENA).layers.map(({ bit }) => bit);
  };
  const start = [board, ...times(1, "Board_A", 64)];
  assert.deepEqual(bitsOf([...start, ...later]), []);
  assert.deepEqual(bitsOf([...start, ...later, { ...board, layers: 4 }]), [64, 4]);
});

// ---- the address ----

test("the page's address says which folder, and maybe which map", () => {
  const folder = "game/data/maps/mapgeometry/";
  assert.deepEqual(askedIn(`${folder}map22/`, "?view=map&file=Base_A.mapgeo"), {
    folder: "map22",
    map: "map22/base_a",
  });
  assert.deepEqual(askedIn(`${folder}map12/`, "?view=map"), { folder: "map12" });
  assert.deepEqual(askedIn(folder, "?view=map"), { folder: "" });
  assert.deepEqual(askedIn("", "?view=map"), { folder: "" });
  assert.deepEqual(askedIn(`${folder}map22/`, "?view=map&file=../../secret.mapgeo"), {
    folder: "map22",
  });
});

test("what a visitor picked survives in the address", () => {
  const hash = "#map=map22/base&layer=4&at=2000,1900,5200,30,56";
  const picks = readPicks(hash);
  assert.equal(picks.map, "map22/base");
  assert.deepEqual(picks.layers, { layer: 4, pit: undefined });
  assert.equal(decodeURIComponent(picksHash(picks)), hash);
  assert.deepEqual(readPicks("#map=//elsewhere&at=1,2,3"), {
    map: undefined,
    layers: { layer: undefined, pit: undefined },
    stand: undefined,
    mark: undefined,
    isBare: false,
    isPlain: false,
    hasNames: false,
  });
  assert.equal(picksHash({ layers: {}, isBare: false }), "");
  assert.equal(readPicks(picksHash({ layers: {}, isBare: true })).isBare, true);
  assert.equal(picksHash({ layers: {}, isBare: false, isPlain: true }), "#effects=0");
  assert.equal(readPicks("#effects=0").isPlain, true);
  assert.equal(picksHash({ layers: {}, hasNames: true }), "#places=1");
  assert.equal(readPicks("#places=1").hasNames, true);
});
