// Reads a .anm, one animation: for every joint it moves, that joint's move, turn and scale over time.
// The game stores them in four ways; all of them come out the same here, as one pose per frame
// (Track), which the viewer plays and the .glb saves.
//   r3d2anmd 3      whole numbers for each joint and frame
//   r3d2anmd 4, 5   each frame points into lists of the moves and turns that occur
//   r3d2canm 1-3    a few keys for each joint, with a smooth curve through them
import { ByteReader, FormatError } from "./bytes.ts";
import { jointHash } from "./joint-hash.ts";

const PLAIN_MAGIC = "r3d2anmd";
const CURVE_MAGIC = "r3d2canm";
/** the offsets in a file's head count from after its magic and version */
const HEAD_SIZE = 12;
const OLD_NAME_SIZE = 32;

/** one joint's poses, a frame after another */
export interface Track {
  /** three a frame */
  translations: Float32Array;
  /** four a frame: a quaternion x, y, z, w */
  rotations: Float32Array;
  /** three a frame */
  scales: Float32Array;
}

/** an animation, right-handed (bytes.ts) */
export interface Animation {
  frameCount: number;
  /** seconds from one frame to the next */
  frameTime: number;
  /** by the hash of the joint's name (joint-hash.ts); joints left out stay in their rest pose */
  tracks: Map<number, Track>;
}

export function parseAnm(buffer: ArrayBuffer): Animation {
  const reader = new ByteReader(buffer);
  const magic = reader.text(PLAIN_MAGIC.length);
  const version = reader.uint32();
  if (magic === CURVE_MAGIC && version >= 1 && version <= 3) {
    return readCurves(reader);
  }
  if (magic === PLAIN_MAGIC && version === 5) {
    return readVersion5(reader);
  }
  if (magic === PLAIN_MAGIC && version === 4) {
    return readVersion4(reader);
  }
  if (magic === PLAIN_MAGIC && version <= 3) {
    return readVersion3(reader);
  }
  throw new FormatError(`.anm ${JSON.stringify(magic)} version ${version}`);
}

function emptyTrack(frameCount: number): Track {
  return {
    translations: new Float32Array(frameCount * 3),
    rotations: new Float32Array(frameCount * 4),
    scales: new Float32Array(frameCount * 3).fill(1),
  };
}

// ---- r3d2anmd ----

function readVersion3(reader: ByteReader): Animation {
  reader.uint32();
  const trackCount = reader.uint32();
  const frameCount = reader.uint32();
  const framesPerSecond = reader.uint32();
  const tracks = new Map<number, Track>();
  for (let i = 0; i < trackCount; i += 1) {
    const track = emptyTrack(frameCount);
    tracks.set(jointHash(reader.text(OLD_NAME_SIZE)), track);
    reader.uint32();
    for (let frame = 0; frame < frameCount; frame += 1) {
      track.rotations.set(reader.rotation(), frame * 4);
      track.translations.set(reader.position(), frame * 3);
    }
  }
  return { frameCount, frameTime: 1 / framesPerSecond, tracks };
}

/** the head versions 4 and 5 share: the file's size, a token, a version and flags come first */
function readPlainHead(reader: ByteReader) {
  reader.seek(HEAD_SIZE + 16);
  const [trackCount, frameCount] = [reader.uint32(), reader.uint32()];
  const frameTime = reader.float32();
  const offset = () => reader.int32() + HEAD_SIZE;
  const hashesAt = offset();
  reader.at += 8;
  const [vectorsAt, rotationsAt, framesAt] = [offset(), offset(), offset()];
  return { trackCount, frameCount, frameTime, hashesAt, vectorsAt, rotationsAt, framesAt };
}

/** each frame names its joint and points at a move, a scale and a turn */
function readVersion4(reader: ByteReader): Animation {
  const head = readPlainHead(reader);
  const { trackCount, frameCount, frameTime } = head;
  const tracks = new Map<number, Track>();

  for (let frame = 0; frame < frameCount; frame += 1) {
    for (let i = 0; i < trackCount; i += 1) {
      reader.seek(head.framesAt + (frame * trackCount + i) * 12);
      const hash = reader.uint32();
      let track = tracks.get(hash);
      if (track === undefined) {
        track = emptyTrack(frameCount);
        tracks.set(hash, track);
      }
      const [translation, scale, rotation] = [reader.uint16(), reader.uint16(), reader.uint16()];
      setPose(reader, track, frame, {
        translationAt: head.vectorsAt + translation * 12,
        scaleAt: head.vectorsAt + scale * 12,
        rotation: () => {
          reader.seek(head.rotationsAt + rotation * 16);
          return reader.rotation();
        },
      });
    }
  }
  return { frameCount, frameTime, tracks };
}

/** as version 4, with the joints listed once and the turns packed into 6 bytes */
function readVersion5(reader: ByteReader): Animation {
  const head = readPlainHead(reader);
  const { trackCount, frameCount, frameTime } = head;
  reader.seek(head.hashesAt);
  const hashes = Array.from({ length: trackCount }, () => reader.uint32());
  const tracks = new Map(hashes.map((hash) => [hash, emptyTrack(frameCount)]));

  for (let frame = 0; frame < frameCount; frame += 1) {
    hashes.forEach((hash, i) => {
      reader.seek(head.framesAt + (frame * trackCount + i) * 6);
      const [translation, scale, rotation] = [reader.uint16(), reader.uint16(), reader.uint16()];
      setPose(reader, tracks.get(hash) as Track, frame, {
        translationAt: head.vectorsAt + translation * 12,
        scaleAt: head.vectorsAt + scale * 12,
        rotation: () => {
          reader.seek(head.rotationsAt + rotation * 6);
          return unpackRotation(reader.uint16(), reader.uint16(), reader.uint16());
        },
      });
    });
  }
  return { frameCount, frameTime, tracks };
}

/** where one frame's pose is in the file */
interface PoseSource {
  translationAt: number;
  scaleAt: number;
  rotation: () => number[];
}

function setPose(reader: ByteReader, track: Track, frame: number, source: PoseSource) {
  reader.seek(source.translationAt);
  track.translations.set(reader.position(), frame * 3);
  reader.seek(source.scaleAt);
  track.scales.set(reader.vector(), frame * 3);
  track.rotations.set(source.rotation(), frame * 4);
}

// ---- r3d2canm ----

/** a joint's keys of one kind: a time (0 to 1) and a value each, in the order of time */
interface Curve {
  times: number[];
  values: number[][];
}

/** what a key moves: its number in the file */
const KINDS = ["rotation", "translation", "scale"] as const;
type Kind = (typeof KINDS)[number];
type JointCurves = Record<Kind, Curve>;

/** the largest value of two bytes */
const UINT16_MAX = 65535;

function readCurves(reader: ByteReader): Animation {
  // the file's size, a token and flags
  reader.at += 12;
  const [jointCount, keyCount] = [reader.uint32(), reader.uint32()];
  reader.uint32();
  const duration = reader.float32();
  const framesPerSecond = reader.float32();
  // how much the game's packing may err
  reader.at += 24;
  const translationRange = [reader.vector(), reader.vector()];
  const scaleRange = [reader.vector(), reader.vector()];
  const keysAt = reader.int32() + HEAD_SIZE;
  reader.int32();
  const hashesAt = reader.int32() + HEAD_SIZE;

  const joints = Array.from({ length: jointCount }, emptyCurves);
  reader.seek(keysAt);
  for (let i = 0; i < keyCount; i += 1) {
    const time = reader.uint16() / UINT16_MAX;
    const target = reader.uint16();
    const packed = [reader.uint16(), reader.uint16(), reader.uint16()];
    // the joint's number in 14 bits, then what the key moves
    const kind = KINDS[target >> 14];
    const curve = joints[target & 0x3fff][kind];
    curve.times.push(time);
    curve.values.push(unpackKey(kind, packed, kind === "scale" ? scaleRange : translationRange));
  }

  reader.seek(hashesAt);
  const frameCount = Math.max(1, Math.round(duration * framesPerSecond) + 1);
  const tracks = new Map(joints.map((curves) => [reader.uint32(), bake(curves, frameCount)]));
  return { frameCount, frameTime: frameCount > 1 ? duration / (frameCount - 1) : 0, tracks };
}

function emptyCurves(): JointCurves {
  const curve = () => ({ times: [], values: [] });
  return { rotation: curve(), translation: curve(), scale: curve() };
}

function unpackKey(kind: Kind, packed: number[], [low, high]: number[][]) {
  if (kind === "rotation") {
    return unpackRotation(packed[0], packed[1], packed[2]);
  }
  const value = packed.map((part, i) => low[i] + ((high[i] - low[i]) * part) / UINT16_MAX);
  return kind === "translation" ? [-value[0], value[1], value[2]] : value;
}

/** the curves' values at every frame */
function bake(curves: JointCurves, frameCount: number): Track {
  const track = emptyTrack(frameCount);
  alignTurns(curves.rotation.values);
  for (let frame = 0; frame < frameCount; frame += 1) {
    const time = frameCount > 1 ? frame / (frameCount - 1) : 0;
    track.rotations.set(unit(valueAt(curves.rotation, time) ?? [0, 0, 0, 1]), frame * 4);
    track.translations.set(valueAt(curves.translation, time) ?? [0, 0, 0], frame * 3);
    track.scales.set(valueAt(curves.scale, time) ?? [1, 1, 1], frame * 3);
  }
  return track;
}

/** a quaternion and its negative are the same turn: each key takes the sign nearer to the last one,
 *  so the curve between them goes the short way */
function alignTurns(values: number[][]) {
  for (let i = 1; i < values.length; i += 1) {
    const likeness = values[i].reduce((sum, value, k) => sum + value * values[i - 1][k], 0);
    if (likeness < 0) {
      values[i] = values[i].map((value) => -value);
    }
  }
}

/** the value at a time on the smooth curve through the keys (Catmull-Rom, with each key's slope
 *  taken from its neighbours), the first or last key's outside them, none for no keys */
function valueAt({ times, values }: Curve, time: number): number[] | undefined {
  const next = times.findIndex((keyTime) => keyTime > time);
  if (next <= 0) {
    return next === 0 ? values[0] : values.at(-1);
  }
  const from = next - 1;
  const before = Math.max(0, from - 1);
  const after = Math.min(times.length - 1, next + 1);
  const span = times[next] - times[from];
  const amount = (time - times[from]) / span;

  // the four Hermite weights
  const [square, cube] = [amount ** 2, amount ** 3];
  const startWeight = 2 * cube - 3 * square + 1;
  const startSlopeWeight = (cube - 2 * square + amount) * span;
  const endSlopeWeight = (cube - square) * span;
  return values[from].map((start, k) => {
    const end = values[next][k];
    const startSlope = (end - values[before][k]) / (times[next] - times[before]);
    const endSlope = (values[after][k] - start) / (times[after] - times[from]);
    return (
      startWeight * start +
      startSlopeWeight * startSlope +
      (1 - startWeight) * end +
      endSlopeWeight * endSlope
    );
  });
}

function unit(quaternion: number[]) {
  const size = Math.hypot(...quaternion) || 1;
  return quaternion.map((value) => value / size);
}

/** a turn in 48 bits: which of its four numbers is the largest (2 bits), then the other three (15
 *  bits each, from -0.7071 to 0.7071). The largest follows, as the squares add up to 1. Mirrored */
function unpackRotation(low: number, middle: number, high: number) {
  const largest = (high >> 13) & 3;
  const packed = [
    ((high & 0x1fff) << 2) | (middle >> 14),
    ((middle & 0x3fff) << 1) | (low >> 15),
    low & 0x7fff,
  ];
  const rotation = packed.map((part) => (part / 32767) * Math.SQRT2 - Math.SQRT1_2);
  const rest = 1 - rotation.reduce((sum, value) => sum + value * value, 0);
  rotation.splice(largest, 0, Math.sqrt(Math.max(0, rest)));
  const [x, y, z, w] = rotation;
  return [x, -y, -z, w];
}
