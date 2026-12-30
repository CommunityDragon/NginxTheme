// Reading a .glb: what comes out is what the viewer of League's champions draws and plays.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFigure } from "../../src/extensions/models/state/figure.ts";
import { readGlb } from "../../src/extensions/models/state/glb.ts";
import { motionOf } from "../../src/extensions/models/state/motion.ts";
import { skinMatrices, worldsAt } from "../../src/lib/character/motion.ts";
import { FormatError } from "../../src/lib/scene/bytes.ts";
import { floats, indices, joints, shares, smallGlb } from "./small-glb.ts";

const TRIANGLE = floats("VEC3", 0, 0, 0, 1, 0, 0, 0, 2, 0);
const UPWARDS = floats("VEC3", 0, 1, 0, 0, 1, 0, 0, 1, 0);
const CORNERS = floats("VEC2", 0, 0, 1, 0, 0, 1);
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

const rounded = (values: ArrayLike<number>) =>
  Array.from(values, (value) => Math.round(value * 1000) / 1000 + 0);

/** a body and a cape on the same vertices, hung on the second of two joints */
const champion = () =>
  smallGlb(
    {
      nodes: [
        { name: "root", children: [1], translation: [0, 1, 0] },
        { name: "spine", translation: [0, 0.5, 0] },
        { name: "body", mesh: 0, skin: 0 },
      ],
      skins: [{ joints: [1, 0], inverseBindMatrices: 6 }],
      meshes: [
        {
          primitives: [
            {
              attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2, JOINTS_0: 3, WEIGHTS_0: 4 },
              indices: 5,
              material: 0,
              extras: { part: "Body" },
            },
            { attributes: { POSITION: 0 }, indices: 5, material: 1, extras: { part: "Cape" } },
          ],
        },
      ],
      materials: [
        { pbrMetallicRoughness: { baseColorTexture: { index: 1 } } },
        { alphaMode: "MASK", alphaCutoff: 0.3, doubleSided: true },
      ],
      textures: [{ source: 0 }, { source: 1 }],
    },
    [
      TRIANGLE,
      UPWARDS,
      CORNERS,
      joints(0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0),
      shares("VEC4", 204, 51, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0),
      indices(0, 1, 2),
      floats("MAT4", ...IDENTITY, ...IDENTITY.with(13, -1)),
    ],
    [Uint8Array.of(1), Uint8Array.of(7, 8, 9)],
  );

test("lists come as numbers, shares of 1 as shares", () => {
  const file = readGlb(champion());
  assert.deepEqual([...file.numbers(0)], [0, 0, 0, 1, 0, 0, 0, 2, 0]);
  assert.deepEqual([...file.numbers(3)].slice(0, 4), [0, 1, 0, 0]);
  assert.deepEqual(rounded(file.numbers(4)).slice(0, 4), [0.8, 0.2, 0, 0]);
});

test("a picture is the bytes of the file", async () => {
  const picture = readGlb(champion()).picture(1);
  assert.equal(picture.type, "image/png");
  assert.deepEqual([...new Uint8Array(await picture.arrayBuffer())], [7, 8, 9]);
});

test("lists that lie in one another are taken apart", () => {
  const places = { ...floats("VEC3", 1, 2, 3, 4, 5, 6), byteStride: 20 };
  places.bytes = Float32Array.of(1, 2, 3, 0.5, 0.25, 4, 5, 6, 0.75, 1).buffer;
  const { bytes: _, ...corners } = floats("VEC2", 0.5, 0.25, 0.75, 1);

  const file = readGlb(smallGlb({}, [places], [], [{ ...corners, bufferView: 0, byteOffset: 12 }]));
  assert.deepEqual([...file.numbers(0)], [1, 2, 3, 4, 5, 6]);
  assert.deepEqual([...file.numbers(1)], [0.5, 0.25, 0.75, 1]);
});

test("what is no .glb is said to be none", () => {
  assert.throws(() => readGlb(new ArrayBuffer(4)), FormatError);
  assert.throws(
    () => readGlb(new TextEncoder().encode("<!doctype html><html>").buffer),
    FormatError,
  );
  const withoutJson = champion();
  new Uint8Array(withoutJson)[16] = 0;
  assert.throws(() => readGlb(withoutJson), FormatError);
  assert.throws(
    () => readGlb(smallGlb({}, [{ ...TRIANGLE, componentType: 5130 }])).numbers(0),
    FormatError,
  );
});

test("the parts of a champion are one mesh, with their looks", () => {
  const { mesh, pictures, solid, cuts, oneSided, outlook } = readFigure(champion());
  const [body, cape] = mesh.parts;
  assert.deepEqual(
    mesh.parts.map(({ name, firstIndex, indexCount }) => [name, firstIndex, indexCount]),
    [
      ["Body", 0, 3],
      ["Cape", 3, 3],
    ],
  );
  // both are on the same vertices, which are there once
  assert.equal(mesh.positions.length, 9);
  assert.deepEqual([...mesh.indices], [0, 1, 2, 0, 1, 2]);
  assert.deepEqual([...mesh.uvs], [0, 0, 1, 0, 0, 1]);

  // the first texture is not the first picture
  assert.deepEqual([...pictures], [[body, 1]]);
  assert.deepEqual([...solid], [body]);
  assert.deepEqual([...cuts], [[cape, 0.3]]);
  assert.deepEqual([...oneSided], [body]);
  assert.equal(outlook, undefined);
});

test("a champion of two metres is as high as one of League", () => {
  const { skeleton } = readFigure(champion());
  assert.ok(skeleton);
  const { joints: bones, influences } = skeleton;
  // the file's nodes, and one over them that makes metres into the game's units
  assert.deepEqual(
    bones.map(({ name, parent }) => [name, parent]),
    [
      ["root", 3],
      ["spine", 0],
      ["body", 3],
      ["", -1],
    ],
  );
  assert.deepEqual([...influences], [1, 0]);
  assert.deepEqual(bones[3].rest.scale, [100, 100, 100]);

  const matrices = skinMatrices(skeleton, worldsAt(skeleton, undefined, 0));
  // the root rests a metre up, which its own matrix takes off again; the spine's takes off nothing
  assert.deepEqual(rounded(matrices.slice(12, 15)), [0, 0, 0]);
  assert.deepEqual(rounded(matrices.slice(16 + 12, 16 + 15)), [0, 150, 0]);
});

/** a rock that is there twice, once in a group that is moved and turned */
const arena = () =>
  smallGlb(
    {
      nodes: [
        { name: "still", children: [2], translation: [10, 0, 0], rotation: HALF_TURN },
        { name: "moving", children: [3] },
        { mesh: 0, translation: [1, 0, 0], scale: [2, 2, 2] },
        { mesh: 0 },
      ],
      meshes: [
        { primitives: [{ attributes: { POSITION: 0 }, indices: 1, extras: { part: "Rock" } }] },
        { primitives: [{ attributes: { POSITION: 0 }, indices: 1, extras: { part: "Unused" } }] },
      ],
    },
    [TRIANGLE, indices(0, 2, 1)],
  );

/** around the axis that points up */
const HALF_TURN = [0, 1, 0, 0];

test("an arena is drawn where its nodes are, and seen from the player's side", () => {
  const { mesh, skeleton, outlook } = readFigure(arena());
  assert.equal(skeleton, undefined);
  assert.equal(outlook?.turn, 0);
  assert.deepEqual(
    mesh.parts.map(({ name }) => name),
    ["Rock"],
  );

  const [first, second] = mesh.parts[0].copies ?? [];
  assert.deepEqual(rounded(first), [-200, 0, 0, 0, 0, 200, 0, 0, 0, 0, -200, 0, 900, 0, 0, 1]);
  assert.deepEqual(rounded(second), [100, 0, 0, 0, 0, 100, 0, 0, 0, 0, 100, 0, 0, 0, 0, 1]);
});

test("a thing without joints hangs on its nodes and is looked at as a whole", () => {
  const { mesh, skeleton, outlook } = readFigure(arena(), { joints: [] });
  assert.equal(outlook, undefined);
  assert.equal(mesh.parts[0].copies, undefined);
  assert.ok(skeleton);

  // all of it follows the first node that has the mesh
  const matrices = skinMatrices(skeleton, worldsAt(skeleton, undefined, 0));
  const node = skeleton.influences[mesh.influences[0]];
  assert.deepEqual(
    rounded(matrices.slice(node * 16, node * 16 + 16)),
    [-200, 0, 0, 0, 0, 200, 0, 0, 0, 0, -200, 0, 900, 0, 0, 1],
  );
});

const joint = (name: string) => ({
  name,
  parent: -1,
  rest: { translation: [0, 3, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] },
  inverseBind: new Float32Array(16),
});

test("an animation has a pose for every frame", () => {
  const quarter = Math.SQRT1_2;
  const file = readGlb(
    smallGlb({}, [
      floats("SCALAR", 0, 0.1),
      floats("VEC3", 0, 0, 0, 3, 0, 0),
      // the second one is the same turn as (0, h, 0, h), said the other way round
      floats("VEC4", 0, 0, 0, 1, 0, -quarter, 0, -quarter),
      floats("SCALAR", 0, 0.05),
      floats("VEC3", 1, 1, 1, 2, 2, 2),
    ]),
  );
  const motion = motionOf(
    file,
    {
      name: "Run",
      samplers: [
        { input: 0, output: 1 },
        { input: 0, output: 2 },
        { input: 3, output: 4, interpolation: "STEP" },
      ],
      channels: [
        { sampler: 0, target: { node: 0, path: "translation" } },
        { sampler: 1, target: { node: 1, path: "rotation" } },
        { sampler: 2, target: { node: 1, path: "scale" } },
        { sampler: 0, target: { node: 2, path: "weights" } },
      ],
    },
    [joint("root"), joint("spine"), joint("hand")],
  );

  assert.equal(motion.frameCount, 4);
  assert.ok(Math.abs(motion.frameTime - 1 / 30) < 1e-6);
  const [root, spine, hand] = motion.tracks;
  assert.ok(root && spine);
  assert.equal(hand, undefined);

  assert.deepEqual(rounded(root.translations), [0, 0, 0, 1, 0, 0, 2, 0, 0, 3, 0, 0]);
  // what it does not move stays as it rests
  assert.deepEqual(rounded(spine.translations.slice(0, 6)), [0, 3, 0, 0, 3, 0]);
  assert.deepEqual(
    rounded(spine.rotations.slice(-4)).map(Math.abs),
    rounded([0, quarter, 0, quarter]),
  );
  assert.ok(spine.rotations[7] > 0.9, "the short way round");
  assert.deepEqual(rounded(spine.scales), [1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2]);
});

test("an animation without a length stands still", () => {
  const file = readGlb(smallGlb({}, [floats("SCALAR", 0), floats("VEC3", 1, 2, 3)]));
  const motion = motionOf(
    file,
    {
      name: "Pose",
      samplers: [{ input: 0, output: 1 }],
      channels: [{ sampler: 0, target: { node: 0, path: "translation" } }],
    },
    [joint("root")],
  );
  assert.deepEqual(rounded(motion.tracks[0]?.translations ?? []), [1, 2, 3, 1, 2, 3]);
});

test("what the game flies into an arena is off at the start", () => {
  const thing = floats("VEC3", -3, 0, -2, 3, 0, -2, 0, 4, 2);
  const sky = floats("VEC3", -80, 0, -80, 80, 0, -80, 0, 60, 80);
  const meshOf = (places: number, part: string) => ({
    primitives: [{ attributes: { POSITION: places }, indices: 2, extras: { part } }],
  });

  const { look } = readFigure(
    smallGlb(
      {
        nodes: [
          { name: "still", children: [2] },
          { name: "moving", children: [3, 4, 5, 6] },
          { mesh: 0 },
          { mesh: 1 },
          { mesh: 2 },
          { mesh: 3, translation: [14, 0, 0] },
          // one more of those that stand still
          { mesh: 0 },
        ],
        meshes: [meshOf(0, "Rock"), meshOf(0, "Boat"), meshOf(1, "Sky"), meshOf(0, "Lamp")],
      },
      [thing, sky, indices(0, 1, 2)],
    ),
  );
  assert.deepEqual([...look.hidden], ["boat"]);
});
