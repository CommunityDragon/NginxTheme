// The .glb writer of the map viewer (src/extensions/map/state/glb.ts), judged by Khronos's own validator.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Pixels } from "../../src/extensions/map/state/colors.ts";
import { type MapGlbSource, writeMapGlb } from "../../src/extensions/map/state/glb.ts";
import { parseMapGeometry } from "../../src/extensions/map/state/mapgeo.ts";
import { readMaterials } from "../../src/extensions/map/state/materials.ts";
import { piecesOf } from "../../src/extensions/map/state/renderer.ts";
import { assertValid, bytesOf, jsonOf, PIXEL } from "../glb-checks.ts";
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
  const bytes = await bytesOf(writeMapGlb(sourceOf(tiles)));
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
    writeMapGlb(sourceOf(tiles, { light, pixelsOf: () => plain(255, 0, 0, 255) })),
  );
  await assertValid(bytes);
  const [{ attributes }] = jsonOf(bytes).meshes[0].primitives;
  const [red, green, blue, alpha] = valuesOf(bytes, attributes.COLOR_0);
  assert.equal(red, Math.round(0.5 ** 2.2 * 65535));
  assert.deepEqual([green, blue, alpha], [0, 65535, 65535]);
});

test("a glow is left out, and a ground without its picture is still there", async () => {
  const tiles = [{ material: "Maps/Ground" }, { material: "Maps/Glow" }];
  const bytes = await bytesOf(writeMapGlb(sourceOf(tiles, { pngOf: () => undefined })));
  await assertValid(bytes);
  const { meshes, materials, images } = jsonOf(bytes);
  assert.equal(meshes.length, 1);
  assert.equal(materials.length, 1);
  assert.equal(images, undefined);
});
