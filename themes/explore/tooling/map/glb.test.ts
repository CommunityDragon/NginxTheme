// The .glb writer of the map viewer (src/extensions/map/state/glb.ts), judged by Khronos's own validator.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Pixels } from "../../src/extensions/map/state/colors.ts";
import { type MapGlbSource, writeMapGlb } from "../../src/extensions/map/state/glb.ts";
import type { Group } from "../../src/extensions/map/state/group.ts";
import { parseMapGeometry } from "../../src/extensions/map/state/mapgeo.ts";
import { readMaterials } from "../../src/extensions/map/state/materials.ts";
import { piecesOf } from "../../src/extensions/map/state/renderer.ts";
import { parseAnm } from "../../src/lib/character/anm.ts";
import { type Clip, NO_CLIPS } from "../../src/lib/character/clips.ts";
import { readMaterial } from "../../src/lib/character/material.ts";
import { lookOf } from "../../src/lib/character/materials/shader.ts";
import { fitMotion } from "../../src/lib/character/motion.ts";
import type { SkinModel } from "../../src/lib/character/skin.ts";
import { parseSkl } from "../../src/lib/character/skl.ts";
import { parseSkn } from "../../src/lib/character/skn.ts";
import { assertValid, bytesOf, jsonOf, PIXEL } from "../glb-checks.ts";
import { anmWithLists, currentSkl, meshFile } from "../model/game-files.ts";
import { mapFile, type Tile } from "./map-file.ts";

/** a material of the game's data that wears one picture */
const material = (picture: string, shader = "DefaultEnv_Flat", pass: object = {}) => ({
  __type: "StaticMaterialDef",
  samplerValues: [{ TextureName: "DiffuseTexture", texturePath: `ASSETS/Maps/${picture}.tex` }],
  techniques: [{ passes: [{ shader: `Shaders/StaticMesh/${shader}`, ...pass }] }],
});
const BIN = {
  "Maps/Ground": material("Ground"),
  "Maps/Path": material("Path"),
  "Maps/Glow": material("Glow", "DefaultEnv_Flat", { blendEnable: true, dstColorBlendFactor: 1 }),
};

/** a picture of one colour */
const plain = (...color: number[]): Pixels => ({
  width: 1,
  height: 1,
  data: Uint8Array.from(color),
});

function sourceOf(tiles: Tile[], more: Partial<MapGlbSource> = {}): MapGlbSource {
  const geometry = parseMapGeometry(mapFile(tiles));
  return {
    name: "Test map",
    geometry,
    pieces: piecesOf(geometry, readMaterials(BIN)),
    figures: [],
    seconds: 0,
    light: { scale: 1, sun: [0, 0, 0], direction: [0, 1, 0] },
    bounds: { low: [0, 0], high: [100, 100] },
    grass: undefined,
    pngOf: () => PIXEL,
    pixelsOf: () => undefined,
    ...more,
  };
}

/** the numbers of an accessor, as they are stored */
function valuesOf(bytes: Uint8Array, place: number) {
  const { accessors, bufferViews } = jsonOf(bytes);
  const { bufferView, count, type, componentType } = accessors[place];
  const kinds: Record<number, typeof Float32Array | typeof Uint16Array> = {
    5123: Uint16Array,
    5126: Float32Array,
  };
  const sizes: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  // the file's binary part comes after its JSON, and each part has a header of 8 bytes
  const json = new DataView(bytes.buffer, bytes.byteOffset).getUint32(12, true);
  const start = 20 + json + 8 + bufferViews[bufferView].byteOffset;
  return [...new kinds[componentType](Uint8Array.from(bytes).buffer, start, count * sizes[type])];
}

test("a map becomes a valid .glb, in metres and the right way round", async () => {
  const tiles: Tile[] = [
    { material: "Maps/Ground", at: [100, 200] },
    { material: "Maps/Path", at: [300, 200] },
  ];
  const bytes = await bytesOf(await writeMapGlb(sourceOf(tiles)));
  await assertValid(bytes);
  const { nodes, meshes, materials, images } = jsonOf(bytes);
  assert.deepEqual(
    nodes.map(({ name }: { name: string }) => name),
    ["Test map", "Ground", "Path"],
  );
  assert.equal(materials.length, 2);
  assert.equal(images.length, 2);

  const [{ attributes, indices }] = meshes[0].primitives;
  const places = valuesOf(bytes, attributes.POSITION).map((value) => Math.round(value * 100));
  assert.deepEqual(places.slice(0, 6), [-100, 10, 200, -200, 10, 200]);
  assert.deepEqual(valuesOf(bytes, indices), [2, 1, 0, 3, 2, 0]);
});

test("the painted light goes into the vertices, and grows the way glTF counts it", async () => {
  const tiles: Tile[] = [{ material: "Maps/Ground", light: "Lightmaps/0.tex" }];
  const light = { scale: 0.5, sun: [0, 0, 1], direction: [0, 1, 0] };
  const bytes = await bytesOf(
    await writeMapGlb(sourceOf(tiles, { light, pixelsOf: () => plain(255, 0, 0, 255) })),
  );
  await assertValid(bytes);
  const [{ attributes }] = jsonOf(bytes).meshes[0].primitives;
  const [red, green, blue, alpha] = valuesOf(bytes, attributes.COLOR_0);
  assert.equal(red, Math.round(0.5 ** 2.2 * 65535));
  assert.deepEqual([green, blue, alpha], [0, 65535, 65535]);
});

test("a glow is left out, and a ground without its picture is still there", async () => {
  const tiles = [{ material: "Maps/Ground" }, { material: "Maps/Glow" }];
  const bytes = await bytesOf(await writeMapGlb(sourceOf(tiles, { pngOf: () => undefined })));
  await assertValid(bytes);
  const { meshes, materials, images } = jsonOf(bytes);
  assert.equal(meshes.length, 1);
  assert.equal(materials.length, 1);
  assert.equal(images, undefined);
});

/** a stick that waves, twice its size, at two places. Its orb is a part the game hides */
function waving(): Group {
  const mesh = parseSkn(meshFile(4));
  const skeleton = parseSkl(currentSkl());
  const clip: Clip = {
    name: "Idle1",
    label: "",
    file: "",
    from: 0,
    to: Number.POSITIVE_INFINITY,
    frameTime: 0,
    partChanges: [],
    snaps: [],
    along: [],
    effects: [],
    idleSwitches: [],
  };
  const look: SkinModel = {
    name: "",
    mesh: "",
    skeleton: "",
    texture: "",
    material: undefined,
    textures: new Map(),
    materials: new Map(),
    hidden: new Set(["recall_orb"]),
    scale: 2,
    order: [],
  };
  const standAt = (x: number) => ({
    character: "stick",
    skin: 0,
    idle: "Idle1",
    world: Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 50, 300, 0.9999995),
    layers: 255,
    rule: 0,
  });
  return {
    figure: {
      bin: {},
      look,
      looks: [look],
      mesh,
      skeleton,
      textures: new Map(mesh.parts.map((part) => [part, { image: undefined, path: "stick.png" }])),
      solid: new Set(),
      dresses: new Map(),
      states: [],
      clips: NO_CLIPS,
    },
    clip,
    motion: fitMotion(parseAnm(anmWithLists(5)), clip, skeleton),
    reach: 100,
    places: [standAt(100), standAt(200)],
  };
}

test("a figure is one mesh in its pose, and an object for each place it stands at", async () => {
  const tiles = [{ material: "Maps/Ground" }];
  const bytes = await bytesOf(await writeMapGlb(sourceOf(tiles, { figures: [waving()] })));
  await assertValid(bytes);
  const { nodes, meshes, materials } = jsonOf(bytes);
  assert.deepEqual(
    nodes.map(({ name, children }: { name: string; children?: number[] }) => [name, children]),
    [
      ["Test map", [1, 2]],
      ["Ground", undefined],
      ["Characters", [3, 4]],
      ["stick", undefined],
      ["stick", undefined],
    ],
  );
  assert.equal(meshes.length, 2);
  assert.deepEqual(
    materials.map(({ name }: { name: string }) => name),
    ["Ground", "Body"],
  );
  assert.deepEqual([nodes[3].mesh, nodes[4].mesh], [1, 1]);
  const { translation, rotation, scale } = nodes[4];
  assert.deepEqual(
    [translation, rotation, scale],
    [
      [-2, 0.5, 3],
      [0, 0, 0, 1],
      [2, 2, 2],
    ],
  );
});

test("a box nobody can see is not in the file", async () => {
  const group = waving();
  const texture = { image: undefined, path: "black.png" };
  const material = readMaterial({
    __type: "StaticMaterialDef",
    paramValues: [{ name: "Alpha" }],
    techniques: [{ passes: [{ shader: "Shaders/SkinnedMesh/Diffuse_Alpha" }] }],
  });
  assert.ok(material);
  const look = lookOf(material);
  assert.ok(look);
  const [body] = group.figure.mesh.parts;
  group.figure.textures.set(body, texture);
  group.figure.dresses.set(body, { material, look, images: new Map(), turn: 0 });
  const tiles = [{ material: "Maps/Ground" }];
  const bytes = await bytesOf(await writeMapGlb(sourceOf(tiles, { figures: [group] })));
  await assertValid(bytes);
  assert.equal(jsonOf(bytes).nodes.length, 2);
});

test("a figure moves on with the map's clock", async () => {
  const placesAt = async (seconds: number) => {
    const source = sourceOf([{ material: "Maps/Ground" }], { figures: [waving()], seconds });
    const bytes = await bytesOf(await writeMapGlb(source));
    return valuesOf(bytes, jsonOf(bytes).meshes[1].primitives[0].attributes.POSITION);
  };
  assert.notDeepEqual(await placesAt(0), await placesAt(0.05));
});
