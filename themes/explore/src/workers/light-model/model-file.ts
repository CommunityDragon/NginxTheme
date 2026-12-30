// Reads what a light model is made of: its table and first triangles in model.bin, the lists of triangles, and the
// animations. How they are packed is described in ARCHITECTURE.md, "Light models".
import type { Track } from "../../lib/character/anm.ts";
import {
  FORMAT,
  HEADER_BYTES,
  INDEX_BYTES,
  JOINT_NUMBERS,
  type LightClip,
  type LightModel,
  type LightShape,
  type LightTracks,
  MAGIC,
  type OpenLightModel,
  PATHS,
  STEPS,
  TURN_STEPS,
  VERTEX_BYTES,
} from "../../lib/light-model/protocol.ts";
import { FormatError } from "../../lib/scene/bytes.ts";
import { inflateInto } from "../tiles/inflate.ts";

export interface ModelFile {
  model: OpenLightModel;
  /** the first list, as it is packed */
  first: Uint8Array;
}

export function readModel(buffer: ArrayBuffer): ModelFile {
  const isLongEnough = buffer.byteLength >= HEADER_BYTES;
  const [magic, size, packed, firstSize] = isLongEnough ? new Uint32Array(buffer, 0, 4) : [];
  if (magic !== MAGIC || buffer.byteLength !== HEADER_BYTES + packed + firstSize) {
    throw new FormatError("not a light model");
  }
  const table = new Uint8Array(size);
  inflateInto(new Uint8Array(buffer, HEADER_BYTES, packed), table);
  const [textSize] = new Uint32Array(table.buffer, 0, 1);
  const light = JSON.parse(new TextDecoder().decode(table.subarray(4, 4 + textSize))) as LightModel;
  if (light.format !== FORMAT) {
    throw new FormatError(`light model of format ${light.format}`);
  }

  const numbers = light.joints.length * JOINT_NUMBERS;
  const { sides, hasAlpha, cuts } = light.pictures;
  return {
    model: {
      ...light,
      rests: new Float32Array(table.buffer, size - numbers * 4, numbers),
      table: {
        sides: Uint16Array.from(sides),
        hasAlpha: Uint8Array.from(hasAlpha),
        cuts: Uint8Array.from(cuts),
      },
    },
    first: new Uint8Array(buffer, HEADER_BYTES + packed),
  };
}

/** the vertices that a list brings, and its triangles */
export function unpackShape(model: LightModel, list: number, packed: Uint8Array): LightShape {
  const { vertices: all, indices: indexCount } = model.lists[list];
  const known = list > 0 ? model.lists[list - 1].vertices : 0;
  const count = all - known;
  const stride = model.joints.length > 0 ? VERTEX_BYTES.jointed : VERTEX_BYTES.still;
  const bytes = new Uint8Array(count * stride + indexCount * INDEX_BYTES);
  inflateInto(packed, bytes);

  // each byte of a vertex lies beside the same one of the next, as the difference to it
  const vertices = new Uint8Array(count * stride);
  for (let place = 0; place < stride; place += 1) {
    let value = 0;
    // hot: a model has up to a hundred thousand vertices
    for (let vertex = 0; vertex < count; vertex += 1) {
      value += bytes[place * count + vertex];
      vertices[vertex * stride + place] = value;
    }
  }

  // an index says how far it is behind the first vertex that was not named yet, 0 for that one
  const indices = all > STEPS + 1 ? new Uint32Array(indexCount) : new Uint16Array(indexCount);
  const [low, middle, high] = [0, 1, 2].map((byte) => count * stride + byte * indexCount);
  let next = known;
  for (let i = 0; i < indexCount; i += 1) {
    const behind = bytes[low + i] | (bytes[middle + i] << 8) | (bytes[high + i] << 16);
    indices[i] = next - behind;
    if (behind === 0) {
      next += 1;
    }
  }
  return { list, vertices, indices };
}

/** how each joint moves in an animation */
export function unpackClip(
  { rests, joints }: OpenLightModel,
  { size, frameCount }: LightClip,
  packed: Uint8Array,
): LightTracks {
  const bytes = new Uint8Array(size);
  inflateInto(packed, bytes);
  const kinds = bytes.subarray(0, joints.length);
  const numbers = new DataView(bytes.buffer, Math.ceil(joints.length / 4) * 4);
  let number = 0;
  const nextNumber = () => {
    number += 1;
    return numbers.getFloat32((number - 1) * 4, true);
  };
  const changing = countChanging(kinds) * frameCount;
  let low = size - changing * 2;

  /** one number of a joint through all frames, each stored as the difference to the frame before */
  function readChanges(out: Float32Array, k: number, isTurn: boolean) {
    const width = out.length / frameCount;
    const start = isTurn ? -1 : nextNumber();
    const step = isTurn ? 2 / TURN_STEPS : nextNumber();
    let value = 0;
    // hot: every number of every frame
    for (let frame = 0; frame < frameCount; frame += 1) {
      value = (value + bytes[low] + (bytes[low + changing] << 8)) & STEPS;
      out[frame * width + k] = start + value * step;
      low += 1;
    }
  }

  return Array.from(kinds, (kind, joint) => {
    if (kind === 0) {
      return undefined;
    }

    let rest = joint * JOINT_NUMBERS;
    const track: Partial<Track> = {};
    PATHS.forEach(({ key, size: width, isTurn }, path) => {
      const how = (kind >> (path * 2)) & 3;
      if (how === CHANGES) {
        const values = new Float32Array(width * frameCount);
        for (let k = 0; k < width; k += 1) {
          readChanges(values, k, isTurn);
        }
        track[key] = values;
      } else {
        const same = how === SAME ? Array.from({ length: width }, nextNumber) : undefined;
        track[key] = Float32Array.from(same ?? rests.subarray(rest, rest + width));
      }
      rest += width;
    });
    return track as Track;
  });
}

/** two bits say how a joint is moved, turned or scaled: 0 as in rest, and else one of these */
const SAME = 1;
const CHANGES = 2;

const countChanging = (kinds: Uint8Array) =>
  kinds.reduce(
    (sum, kind) =>
      sum +
      PATHS.reduce(
        (own, { size }, path) => own + (((kind >> (path * 2)) & 3) === CHANGES ? size : 0),
        0,
      ),
    0,
  );
