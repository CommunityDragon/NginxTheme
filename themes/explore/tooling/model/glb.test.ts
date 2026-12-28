// The .glb writer of the model viewer (src/extensions/model/state/glb.ts), judged by Khronos's
// own validator.
import assert from "node:assert/strict";
import { test } from "node:test";
import { validateBytes } from "gltf-validator";
import { parseAnm } from "../../src/extensions/model/state/anm.ts";
import { type GlbSource, writeGlb } from "../../src/extensions/model/state/glb.ts";
import { fitMotion } from "../../src/extensions/model/state/motion.ts";
import { parseSkl } from "../../src/extensions/model/state/skl.ts";
import { parseSkn } from "../../src/extensions/model/state/skn.ts";
import { anmWithCurves, anmWithLists, currentSkl, JOINTS, meshFile } from "./game-files.ts";

/** a picture of one pixel */
const PIXEL = new Uint8Array(
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  ),
);

const wholeClip = {
  name: "",
  label: "",
  file: "",
  from: 0,
  to: Number.POSITIVE_INFINITY,
  frameTime: 0,
  partChanges: [],
  snaps: [],
};

function stick(): GlbSource {
  const mesh = parseSkn(meshFile(4));
  const skeleton = parseSkl(currentSkl());
  return {
    name: "stick",
    mesh,
    parts: mesh.parts,
    textureOf: () => PIXEL,
    solid: new Set(),
    skeleton,
    animations: [
      { name: "Idle1", motion: fitMotion(parseAnm(anmWithLists(5)), wholeClip, skeleton) },
      { name: "Run", motion: fitMotion(parseAnm(anmWithCurves()), wholeClip, skeleton) },
    ],
  };
}

/** the JSON inside a .glb */
function jsonOf(bytes: Uint8Array) {
  const size = new DataView(bytes.buffer, bytes.byteOffset).getUint32(12, true);
  return JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + size)));
}

async function assertValid(bytes: Uint8Array) {
  const { issues, info } = await validateBytes(bytes);
  assert.equal(issues.numErrors + issues.numWarnings, 0, JSON.stringify(issues.messages, null, 2));
  return info;
}

test("mesh, skeleton, texture and animations are valid glTF", async () => {
  const bytes = writeGlb(stick());
  const info = await assertValid(bytes);
  assert.equal(info.animationCount, 2);

  const file = jsonOf(bytes);
  assert.equal(file.images.length, 1, "the parts' texture is stored once");
  assert.deepEqual(
    file.meshes[0].primitives.map(
      ({ material }: { material: number }) => file.materials[material].name,
    ),
    ["Body", "Recall_Orb"],
  );
  assert.equal(file.skins[0].joints.length, JOINTS.length);
  assert.deepEqual(
    file.animations.map(({ name }: { name: string }) => name),
    ["Idle1", "Run"],
  );
});

test("a mesh without skeleton or textures is valid glTF", async () => {
  const source = stick();
  const bytes = writeGlb({
    ...source,
    skeleton: undefined,
    animations: [],
    textureOf: () => undefined,
    solid: new Set(),
  });
  const info = await assertValid(bytes);
  assert.equal(info.animationCount, 0);
});

test("only the parts it is given are saved, an empty one is not", async () => {
  const source = stick();
  const empty = { name: "Empty", firstIndex: 6, indexCount: 0 };
  const bytes = writeGlb({ ...source, parts: [source.mesh.parts[1], empty] });
  const info = await assertValid(bytes);
  assert.equal(info.materialCount, 1);
  assert.equal(info.totalVertexCount, 3);
});

test("a part whose texture's alpha is a mask is solid", async () => {
  const source = stick();
  const bytes = writeGlb({ ...source, solid: new Set([source.mesh.parts[0]]) });
  await assertValid(bytes);
  const { materials, meshes } = jsonOf(bytes);
  assert.deepEqual(
    meshes[0].primitives.map(
      ({ material }: { material: number }) => materials[material].alphaMode ?? "OPAQUE",
    ),
    ["OPAQUE", "MASK"],
  );
});
