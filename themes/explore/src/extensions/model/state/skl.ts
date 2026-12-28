// Reads a .skl, League's skeleton: the joints with their rest pose, and the influences, the list of
// joints a mesh's vertices point into.
import { ByteReader, FormatError } from "./bytes.ts";
import { compose, decompose, invert, type Matrix, multiply } from "./matrix.ts";

/** the second word of a current .skl; an old one starts with the text below */
const FORMAT_TOKEN = 0x22fd4fc3;
const OLD_MAGIC = "r3d2sklt";
const OLD_NAME_SIZE = 32;

/** a move, a turn (quaternion x, y, z, w) and a scale, applied scale first */
export interface Transform {
  translation: number[];
  rotation: number[];
  scale: number[];
}

/** a joint of the skeleton */
export interface Joint {
  name: string;
  /** its place in the list, -1 for a root */
  parent: number;
  /** relative to its parent, when nothing plays */
  rest: Transform;
  /** from the mesh's space to the joint's */
  inverseBind: Matrix;
}

/** a skeleton, right-handed (bytes.ts) */
export interface Skeleton {
  joints: Joint[];
  /** the joint behind each influence number of a vertex */
  influences: Uint16Array;
}

export function parseSkl(buffer: ArrayBuffer): Skeleton {
  const reader = new ByteReader(buffer);
  if (reader.view.getUint32(4, true) === FORMAT_TOKEN) {
    return readCurrent(reader);
  }
  if (reader.text(OLD_MAGIC.length) === OLD_MAGIC) {
    return readOld(reader);
  }
  throw new FormatError("not a .skl file");
}

function readCurrent(reader: ByteReader): Skeleton {
  // the file's size, the token, the version (always 0) and the flags
  reader.seek(14);
  const jointCount = reader.uint16();
  const influenceCount = reader.uint32();
  const jointsAt = reader.int32();
  reader.int32();
  const influencesAt = reader.int32();

  reader.seek(jointsAt);
  const joints = Array.from({ length: jointCount }, () => readJoint(reader));
  reader.seek(influencesAt);
  const influences = Uint16Array.from({ length: influenceCount }, () => reader.uint16());
  return { joints, influences };
}

function readJoint(reader: ByteReader): Joint {
  // its flags and its own number: the joints are stored in order
  reader.at += 4;
  const parent = reader.int16();
  // padding, the name's hash and the radius
  reader.at += 10;
  const rest = readTransform(reader);
  const inverseBind = readTransform(reader);
  const nameAt = reader.at + reader.int32();
  return { name: reader.textAt(nameAt), parent, rest, inverseBind: compose(inverseBind) };
}

function readTransform(reader: ByteReader): Transform {
  return {
    translation: reader.position(),
    scale: reader.vector(),
    rotation: reader.rotation(),
  };
}

/** versions 1 and 2: each joint has its place in the mesh's space, as a 3x4 matrix */
function readOld(reader: ByteReader): Skeleton {
  const version = reader.uint32();
  reader.uint32();
  const jointCount = reader.uint32();
  const worlds: Matrix[] = [];
  const joints = Array.from({ length: jointCount }, () => {
    const name = reader.text(OLD_NAME_SIZE);
    const parent = reader.int32();
    reader.float32();
    const world = readOldMatrix(reader);
    worlds.push(world);
    const local = parent < 0 ? world : multiply(invert(worlds[parent]), world);
    return { name, parent, rest: decompose(local), inverseBind: invert(world) };
  });

  const influences =
    version === 1
      ? Uint16Array.from(joints, (_, place) => place)
      : Uint16Array.from({ length: reader.uint32() }, () => reader.uint32());
  return { joints, influences };
}

/** three rows of four, mirrored in x */
function readOldMatrix(reader: ByteReader): Matrix {
  const row = () => [reader.float32(), reader.float32(), reader.float32(), reader.float32()];
  const [x, y, z] = [row(), row(), row()];
  // biome-ignore format: a matrix, one column a line
  return new Float32Array([
    x[0], -y[0], -z[0], 0,
    -x[1], y[1], z[1], 0,
    -x[2], y[2], z[2], 0,
    -x[3], y[3], z[3], 1,
  ]);
}
