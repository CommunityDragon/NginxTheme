// The model viewer's readers of the game's files (src/extensions/model/state), on the small files of
// game-files.ts. Everything read is mirrored: x of a place, y and z of a turn.
import assert from "node:assert/strict";
import { test } from "node:test";
import { type Animation, parseAnm } from "../../src/extensions/model/state/anm.ts";
import { ByteReader } from "../../src/extensions/model/state/bytes.ts";
import type { Clip } from "../../src/extensions/model/state/clips.ts";
import { jointHash } from "../../src/extensions/model/state/joint-hash.ts";
import {
  durationOf,
  fitMotion,
  skinMatrices,
  worldsAt,
} from "../../src/extensions/model/state/motion.ts";
import { parseSkl } from "../../src/extensions/model/state/skl.ts";
import { parseSkn } from "../../src/extensions/model/state/skn.ts";
import {
  anmVersion3,
  anmWithCurves,
  anmWithLists,
  currentSkl,
  FRAME_TIME,
  FRAMES,
  JOINTS,
  meshFile,
  oldSkl,
  poseOf,
  VERTICES,
} from "./game-files.ts";

const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

function assertNear(actual: ArrayLike<number>, expected: ArrayLike<number>, message: string) {
  assert.equal(actual.length, expected.length, `${message}: length`);
  Array.from(actual).forEach((value, i) => {
    const isNear = Math.abs(value - expected[i]) < 2e-3;
    assert.ok(isNear, `${message}[${i}]: ${value} instead of ${expected[i]}`);
  });
}

/** the same turn, whichever of its two signs it has */
function assertSameTurn(actual: ArrayLike<number>, expected: number[], message: string) {
  const sign = Math.sign(expected.reduce((sum, value, k) => sum + value * actual[k], 0));
  assertNear(
    actual,
    expected.map((value) => value * sign),
    message,
  );
}

const clip = (values: Partial<Clip> = {}): Clip => ({
  name: "Idle1",
  label: "Idle 1",
  file: "",
  from: 0,
  to: Number.POSITIVE_INFINITY,
  frameTime: 0,
  along: [],
  partChanges: [],
  snaps: [],
  effects: [],
  idleSwitches: [],
  ...values,
});

for (const [version, file] of [
  ["current", currentSkl()],
  ["old", oldSkl()],
] as const) {
  test(`.skl, ${version}: names, parents and influences`, () => {
    const { joints, influences } = parseSkl(file);
    assert.deepEqual(
      joints.map(({ name, parent }) => ({ name, parent })),
      JOINTS.map(({ name, parent }) => ({ name, parent })),
    );
    assert.deepEqual([...influences.slice(0, 3)], [2, 1, 0]);
  });

  test(`.skl, ${version}: the rest pose leaves the mesh as it is stored`, () => {
    const skeleton = parseSkl(file);
    const matrices = skinMatrices(skeleton, worldsAt(skeleton, undefined, 0));
    JOINTS.forEach(({ name }, i) => {
      assertNear(matrices.subarray(i * 16, i * 16 + 16), IDENTITY, name);
    });
  });
}

const animations: [string, Animation, boolean][] = [
  ["r3d2anmd 3", parseAnm(anmVersion3()), false],
  ["r3d2anmd 4", parseAnm(anmWithLists(4)), true],
  ["r3d2anmd 5", parseAnm(anmWithLists(5)), true],
  ["r3d2canm", parseAnm(anmWithCurves()), true],
];

for (const [version, animation, hasScales] of animations) {
  test(`.anm, ${version}: every joint's pose in every frame`, () => {
    assert.equal(animation.frameCount, FRAMES);
    assert.ok(Math.abs(animation.frameTime - FRAME_TIME) < 1e-5);
    assert.equal(animation.tracks.size, JOINTS.length);
    JOINTS.forEach(({ name }, joint) => {
      const track = animation.tracks.get(jointHash(name));
      assert.ok(track, name);
      for (let frame = 0; frame < FRAMES; frame += 1) {
        const { translation, rotation, scale } = poseOf(joint, frame);
        const [x, y, z, w] = rotation;
        const place = `${name}, frame ${frame}`;
        const translations = track.translations.subarray(frame * 3, frame * 3 + 3);
        assertNear(translations, [-translation[0], translation[1], translation[2]], place);
        assertSameTurn(track.rotations.subarray(frame * 4, frame * 4 + 4), [x, -y, -z, w], place);
        const scales = track.scales.subarray(frame * 3, frame * 3 + 3);
        assertNear(scales, hasScales ? scale : [1, 1, 1], place);
      }
    });
  });
}

test("a turn stored with another length than 1 is the same turn", () => {
  const turnOf = (...values: number[]) =>
    new ByteReader(Float32Array.from(values).buffer).rotation();
  assertSameTurn(turnOf(0, 0.48, 0, 0.64), [0, -0.6, 0, 0.8], "too short");
  assertSameTurn(turnOf(0, 0, 0, 0), [0, 0, 0, 1], "all zeros");
});

test("a file that is something else is refused", () => {
  const text = new TextEncoder().encode("<html>404 Not Found</html>, and some more").buffer;
  assert.throws(() => parseSkn(text), /not a \.skn/);
  assert.throws(() => parseSkl(text), /not a \.skl/);
  assert.throws(() => parseAnm(text), /\.anm/);
});

test("a clip plays its own frames of the file, at its own speed", () => {
  const skeleton = parseSkl(currentSkl());
  const animation = parseAnm(anmWithLists(5));
  const motion = fitMotion(animation, clip({ from: 1, to: 3, frameTime: 0.1 }), skeleton);
  assert.equal(motion.frameCount, 3);
  assert.ok(Math.abs(durationOf(motion) - 0.2) < 1e-6);
  assertNear(
    motion.tracks[1]?.translations.subarray(0, 3) ?? [],
    poseOf(1, 1).translation.map((value, k) => (k === 0 ? -value : value)),
    "first frame",
  );
});

test("a part that plays along moves its own joints, over and over", () => {
  const skeleton = parseSkl(currentSkl());
  const animation = parseAnm(anmWithLists(5));
  // two frames of the same animation, on the second joint only
  const short = fitMotion(animation, clip({ from: 1, to: 2 }), skeleton).tracks[1];
  assert.ok(short);
  const part = {
    ...animation,
    frameCount: 2,
    tracks: new Map([[jointHash(JOINTS[1].name), short]]),
  };
  const motion = fitMotion(animation, clip(), skeleton, [{ animation: part, weights: [1, 0.5] }]);
  const alone = fitMotion(animation, clip(), skeleton);
  assert.deepEqual(motion.tracks[0], alone.tracks[0]);
  const placeAt = (frame: number) =>
    motion.tracks[1]?.translations.subarray(frame * 3, frame * 3 + 3);
  assert.deepEqual(placeAt(0), short.translations.subarray(0, 3));
  assert.deepEqual(placeAt(3), short.translations.subarray(3, 6));
});

test("a pinned joint is where its target is, only while it is pinned", () => {
  const skeleton = parseSkl(currentSkl());
  const animation = parseAnm(anmWithLists(5));
  const snaps = [{ from: 2, to: 3, joint: "buffbone_hand", target: "Root" }];
  const motion = fitMotion(animation, clip({ snaps }), skeleton);
  const placesAt = (frame: number) =>
    worldsAt(skeleton, motion, frame * motion.frameTime).map((world) => world.subarray(12, 15));

  assertNear(placesAt(2)[2], placesAt(2)[0], "pinned");
  const [root, , hand] = placesAt(1);
  assert.ok(Math.hypot(...hand.map((value, k) => value - root[k])) > 1, "not pinned yet");
});

test(".skn, version 4 with a count of its own in each part: the same mesh", () => {
  const { indices, parts } = parseSkn(meshFile(4, { countsByPart: true }));
  assert.deepEqual([...indices], [...parseSkn(meshFile(4)).indices]);
  assert.deepEqual(parts, parseSkn(meshFile(4)).parts);
});

test(".skn, version 4 with a part that has its own list of influences", () => {
  const { influences, positions } = parseSkn(meshFile(4, { secondList: [300, 7, 260] }));
  const plain = parseSkn(meshFile(4));
  assert.deepEqual([...influences.subarray(0, 12)], [...plain.influences.subarray(0, 12)]);
  assert.deepEqual([...influences.subarray(12, 16)], [300, 7, 300, 300]);
  assert.deepEqual([...influences.subarray(20, 24)], [260, 7, 300, 300]);
  assert.deepEqual(positions, plain.positions);
});

for (const version of [0, 1, 2, 4] as const) {
  test(`.skn, version ${version}: parts and vertices`, () => {
    const mesh = parseSkn(meshFile(version));
    const names = version === 0 ? ["Base"] : ["Body", "Recall_Orb"];
    assert.deepEqual(
      mesh.parts.map(({ name }) => name),
      names,
    );
    assert.equal(mesh.positions.length, VERTICES * 3);
    // the triangles turned round, as the mesh is mirrored
    assert.deepEqual([...mesh.indices], [0, 2, 1, 3, 5, 4]);
    assert.deepEqual([...mesh.positions.subarray(3, 6)], [-1, 4, 1]);
    const [first, second] = mesh.weights;
    assert.ok(Math.abs(first + second - 1) < 1e-6);
  });
}
