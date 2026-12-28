// Makes small .skn, .skl and .anm files for the tests, byte for byte as the game stores them: a stick
// of three joints, each a bend further than the last. Riot's own files don't belong in this
// repository; tooling/model/check-champions.ts reads those from the site.
import { jointHash } from "../../src/extensions/model/state/joint-hash.ts";
import {
  compose,
  decompose,
  invert,
  type Matrix,
  multiply,
} from "../../src/extensions/model/state/matrix.ts";
import type { Transform } from "../../src/extensions/model/state/skl.ts";

const OFFSETS_START = 12;

/** collects a file's little-endian values */
class ByteWriter {
  private readonly parts: Uint8Array[] = [];
  size = 0;

  add(bytes: ArrayBuffer | Uint8Array) {
    const run = new Uint8Array(bytes instanceof Uint8Array ? bytes.slice() : bytes);
    this.parts.push(run);
    this.size += run.length;
    return this;
  }

  bytes(...values: number[]) {
    return this.add(Uint8Array.from(values));
  }

  shorts(...values: number[]) {
    return this.add(Uint16Array.from(values).buffer);
  }

  words(...values: number[]) {
    return this.add(Uint32Array.from(values).buffer);
  }

  floats(...values: number[]) {
    return this.add(Float32Array.from(values).buffer);
  }

  text(value: string, size: number) {
    const field = new Uint8Array(size);
    field.set(new TextEncoder().encode(value));
    return this.add(field);
  }

  done(): ArrayBuffer {
    const file = new Uint8Array(this.size);
    let at = 0;
    for (const part of this.parts) {
      file.set(part, at);
      at += part.length;
    }
    return file.buffer;
  }
}

// ---- the skeleton ----

/** a quarter turn or less around an axis, as x, y, z, w */
export function turn(axis: "x" | "y" | "z", angle: number) {
  const sin = Math.sin(angle / 2);
  return [
    axis === "x" ? sin : 0,
    axis === "y" ? sin : 0,
    axis === "z" ? sin : 0,
    Math.cos(angle / 2),
  ];
}

/** the joints, left-handed as in the game's files */
export const JOINTS: { name: string; parent: number; rest: Transform }[] = [
  {
    name: "Root",
    parent: -1,
    rest: { translation: [1, 10, 2], rotation: turn("y", 0.4), scale: [1, 1, 1] },
  },
  {
    name: "R_Arm",
    parent: 0,
    rest: { translation: [5, 0, 1], rotation: turn("z", 1.2), scale: [1, 1, 1] },
  },
  {
    name: "Buffbone_Hand",
    parent: 1,
    rest: { translation: [0, 7, 0], rotation: turn("x", -0.9), scale: [1, 1, 1] },
  },
];

function restWorlds() {
  const worlds: Matrix[] = [];
  for (const { parent, rest } of JOINTS) {
    const local = compose(rest);
    worlds.push(parent < 0 ? local : multiply(worlds[parent], local));
  }
  return worlds;
}

const addTransform = (file: ByteWriter, { translation, rotation, scale }: Transform) =>
  file.floats(...translation, ...scale, ...rotation);

/** a current .skl; its influences name the joints from the last to the first */
export function currentSkl() {
  const headSize = 64;
  const jointSize = 100;
  const influencesAt = headSize + JOINTS.length * jointSize;
  const namesAt = influencesAt + 8;
  const inverses = restWorlds().map((world) => decompose(invert(world)));
  const file = new ByteWriter()
    .words(0, 0x22fd4fc3, 0)
    .shorts(0, JOINTS.length)
    .words(JOINTS.length, headSize, 0, influencesAt, 0, 0, namesAt, 0, 0, 0, 0, 0);

  JOINTS.forEach(({ name, parent, rest }, i) => {
    file
      .shorts(0, i, parent & 0xffff, 0)
      .words(jointHash(name))
      .floats(1);
    addTransform(file, rest);
    addTransform(file, inverses[i]);
    // from this very field to the name
    file.words(namesAt + i * 32 - file.size);
  });
  file.shorts(2, 1, 0, 0);
  for (const { name } of JOINTS) {
    file.text(name, 32);
  }
  return file.done();
}

/** a .skl as the game had them until about 2014, version 2 */
export function oldSkl() {
  const file = new ByteWriter().text("r3d2sklt", 8).words(2, 0, JOINTS.length);
  restWorlds().forEach((world, i) => {
    const { name, parent } = JOINTS[i];
    file
      .text(name, 32)
      .words(parent >>> 0)
      .floats(1);
    for (const row of [0, 1, 2]) {
      file.floats(world[row], world[row + 4], world[row + 8], world[row + 12]);
    }
  });
  return file.words(JOINTS.length, 2, 1, 0).done();
}

// ---- an animation ----

export const FRAMES = 5;
export const FRAME_TIME = 1 / 30;

/** where a joint is in a frame, left-handed: each joint swings a little further every frame */
export function poseOf(joint: number, frame: number): Transform {
  const { rest } = JOINTS[joint];
  return {
    translation: rest.translation.map((value, k) => value + frame * 0.5 * (k + joint)),
    rotation: turn((["x", "y", "z"] as const)[joint], -0.6 + frame * 0.35),
    scale: [1, 1 + frame * 0.1, 1],
  };
}

/** runs over every joint of every frame */
function eachPose(use: (pose: Transform, joint: number, frame: number) => void) {
  for (let frame = 0; frame < FRAMES; frame += 1) {
    for (let joint = 0; joint < JOINTS.length; joint += 1) {
      use(poseOf(joint, frame), joint, frame);
    }
  }
}

/** r3d2anmd version 3: every joint's frames in full */
export function anmVersion3() {
  const file = new ByteWriter().text("r3d2anmd", 8).words(3, 0, JOINTS.length, FRAMES, 30);
  JOINTS.forEach(({ name }, joint) => {
    file.text(name, 32).words(0);
    for (let frame = 0; frame < FRAMES; frame += 1) {
      const { rotation, translation } = poseOf(joint, frame);
      file.floats(...rotation, ...translation);
    }
  });
  return file.done();
}

/** r3d2anmd versions 4 and 5: frames that point into lists of vectors and turns */
export function anmWithLists(version: 4 | 5) {
  const vectors = new ByteWriter();
  const turns = new ByteWriter();
  const frames = new ByteWriter();
  eachPose(({ translation, rotation, scale }, joint, frame) => {
    const place = frame * JOINTS.length + joint;
    vectors.floats(...translation, ...scale);
    if (version === 4) {
      turns.floats(...rotation);
      frames.words(jointHash(JOINTS[joint].name)).shorts(place * 2, place * 2 + 1, place, 0);
    } else {
      turns.shorts(...packTurn(rotation));
      frames.shorts(place * 2, place * 2 + 1, place);
    }
  });

  const hashes = new ByteWriter().words(...JOINTS.map(({ name }) => jointHash(name)));
  const hashesAt = 64 - OFFSETS_START;
  const vectorsAt = hashesAt + hashes.size;
  const turnsAt = vectorsAt + vectors.size;
  const file = new ByteWriter()
    .text("r3d2anmd", 8)
    .words(version, 0, 0, 0, 0, JOINTS.length, FRAMES)
    .floats(FRAME_TIME)
    .words(hashesAt, 0, 0, vectorsAt, turnsAt, turnsAt + turns.size);
  return file.add(hashes.done()).add(vectors.done()).add(turns.done()).add(frames.done()).done();
}

const TRANSLATION_RANGE = [-50, 50];
const SCALE_RANGE = [0, 2];

/** r3d2canm: a key for every frame, so the curve goes through every pose */
export function anmWithCurves() {
  const keys = new ByteWriter();
  eachPose(({ translation, rotation, scale }, joint, frame) => {
    const time = Math.round((frame / (FRAMES - 1)) * 65535);
    keys.shorts(time, joint, ...packTurn(rotation));
    keys.shorts(time, joint | (1 << 14), ...packVector(translation, TRANSLATION_RANGE));
    keys.shorts(time, joint | (2 << 14), ...packVector(scale, SCALE_RANGE));
  });

  const range = ([low, high]: number[]) => [low, low, low, high, high, high];
  const headSize = 128;
  const keyCount = FRAMES * JOINTS.length * 3;
  return new ByteWriter()
    .text("r3d2canm", 8)
    .words(3, 0, 0, 0, JOINTS.length, keyCount, 0)
    .floats((FRAMES - 1) * FRAME_TIME, 1 / FRAME_TIME, 0, 0, 0, 0, 0, 0)
    .floats(...range(TRANSLATION_RANGE), ...range(SCALE_RANGE))
    .words(headSize - OFFSETS_START, 0, headSize - OFFSETS_START + keys.size)
    .add(keys.done())
    .words(...JOINTS.map(({ name }) => jointHash(name)))
    .done();
}

const packVector = (vector: number[], [low, high]: number[]) =>
  vector.map((value) => Math.round(((value - low) / (high - low)) * 65535));

/** the three smaller numbers in 15 bits each, under the place of the largest */
function packTurn(rotation: number[]) {
  const largest = rotation.reduce(
    (best, value, k) => (Math.abs(value) > Math.abs(rotation[best]) ? k : best),
    0,
  );
  const sign = Math.sign(rotation[largest]);
  const [first, second, third] = rotation
    .filter((_, k) => k !== largest)
    .map((value) => Math.round(((value * sign + Math.SQRT1_2) / Math.SQRT2) * 32767));
  return [
    third | ((second & 1) << 15),
    (second >> 1) | ((first & 3) << 14),
    (first >> 2) | (largest << 13),
  ];
}

// ---- the mesh ----

/** two parts, a triangle each; the second one's corners are the last three vertices */
const PARTS = [
  { name: "Body", firstVertex: 0, firstIndex: 0 },
  { name: "Recall_Orb", firstVertex: 3, firstIndex: 3 },
];
export const VERTICES = 6;

/** a .skn of any version the game has had. A version 4 may count each part's vertices from 0, and give the
 *  second part a list of its own influences */
export function meshFile(
  version: 0 | 1 | 2 | 4,
  { countsByPart = false, secondList = [] as number[] } = {},
) {
  const file = new ByteWriter().words(0x00112233).shorts(version, 1);
  if (version > 0) {
    file.words(PARTS.length);
    for (const { name, firstVertex, firstIndex } of PARTS) {
      file.text(name, 64).words(firstVertex, 3, firstIndex, 3);
    }
  }
  if (version === 4) {
    file.words((countsByPart ? 2 : 0) + (secondList.length > 0 ? 1 : 0));
  }
  file.words(VERTICES, VERTICES);
  if (version === 4) {
    file.words(56, 1).floats(...new Array(10).fill(0));
  }

  if (secondList.length > 0) {
    // the high bit: no more lists after this one
    file
      .shorts(2 + secondList.length * 2)
      .bytes(0x81, secondList.length)
      .shorts(...secondList);
  }
  file.shorts(0, 1, 2, ...(countsByPart ? [0, 1, 2] : [3, 4, 5]));
  for (let i = 0; i < VERTICES; i += 1) {
    // the influences are numbers in the skeleton's list, and the weights don't quite add up
    file.floats(i, (i % 3) * 4, i % 2).bytes(i % 3, 1, 0, 0);
    file
      .floats(0.6, 0.38, 0, 0)
      .floats(0, 0, 1)
      .floats(i / 6, 1);
    if (version === 4) {
      file.bytes(255, 255, 255, 255);
    }
  }
  return file.done();
}

// ---- the shapes of effects ----

/** a .scb with a square of two triangles that stands on y, from z -2 to z 6 */
export function squareScb() {
  const triangles = [
    [0, 1, 2],
    [2, 1, 3],
  ];
  const file = new ByteWriter()
    .text("r3d2Mesh", 8)
    .shorts(3, 2)
    .text("square", 128)
    .words(4, triangles.length, 0)
    .floats(0, 0, 0, 0, 0, 0)
    .words(1)
    .floats(0, 0, -2, 0, 0, 6, 0, 4, -2, 0, 4, 6);
  for (const blue of [0, 50, 100, 150]) {
    file.bytes(blue, 20, 30, 255);
  }
  file.floats(0, 2, 2);
  for (const corners of triangles) {
    // the uvs come as three times u, then three times v
    file
      .words(...corners)
      .text("lambert1", 64)
      .floats(0, 1, 0, 0, 0, 1);
  }
  return file.done();
}
