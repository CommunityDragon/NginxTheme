// Writes a model as one .glb file (glTF 2.0, binary): the mesh's parts, the skeleton, the textures and
// the animations. In metres, where League counts in centimetres. A clip that shows and hides parts
// can't say so in glTF: the file holds the parts it is given.
import type { Motion } from "./motion.ts";
import type { Skeleton } from "./skl.ts";
import type { Mesh, MeshPart } from "./skn.ts";

const METRES = 0.01;
const MAGIC = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;
const BINARY_CHUNK = 0x004e4942;
/** glTF's numbers for what a value is stored as */
const FLOAT = 5126;
const UINT16 = 5123;
const UINT32 = 5125;
const INT16 = 5122;
/** glTF's numbers for what a run of bytes is for */
const VERTEX_DATA = 34962;
const INDEX_DATA = 34963;
const INT16_MAX = 32767;
/** see-through texture spots below this are cut out, as in the viewer */
const ALPHA_CUTOFF = 0.3;
/** two values nearer than this are the same: a joint that keeps still needs no keys */
const STILL = 1e-5;

/** what goes into the file */
export interface GlbSource {
  name: string;
  mesh: Mesh;
  /** the parts to save */
  parts: MeshPart[];
  /** a part's texture, a PNG; the same PNG is stored once */
  textureOf: (part: MeshPart) => Uint8Array | undefined;
  /** the parts whose texture has something else in its alpha */
  solid: Set<MeshPart>;
  /** none for a mesh in its bind pose */
  skeleton: Skeleton | undefined;
  animations: { name: string; motion: Motion }[];
}

type Json = Record<string, unknown>;

/** the file as it grows: the lists of its JSON, and its binary part */
interface Draft {
  bytes: Uint8Array[];
  size: number;
  bufferViews: Json[];
  accessors: Json[];
}

export function writeGlb(wanted: GlbSource): Uint8Array<ArrayBuffer> {
  // glTF has no empty lists, and some meshes have a part without triangles
  const source = { ...wanted, parts: wanted.parts.filter(({ indexCount }) => indexCount > 0) };
  const draft: Draft = { bytes: [], size: 0, bufferViews: [], accessors: [] };
  const looks = writeMaterials(draft, source);
  const rig = source.skeleton && jointsOf(source.mesh, source.skeleton);
  const primitives = source.parts.map((part, material) => ({
    ...writePart(draft, source.mesh, part, rig),
    material,
  }));
  const meshNode: Json = { name: source.name, mesh: 0 };
  const nodes: Json[] = [meshNode];
  const file: Json = {
    asset: { version: "2.0", generator: "CommunityDragon", copyright: "Riot Games" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes,
    meshes: [{ name: source.name, primitives }],
    materials: looks.materials,
  };
  if (looks.images.length > 0) {
    file.images = looks.images;
    file.textures = looks.images.map((_, image) => ({ source: image, sampler: 0 }));
    // smooth near and far, repeated past its edges
    file.samplers = [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }];
  }

  if (source.skeleton) {
    meshNode.skin = 0;
    file.scenes = [{ nodes: [0, 1] }];
    nodes.push(...skeletonNodes(source.name, source.skeleton));
    file.skins = [writeSkin(draft, source.skeleton)];
    const animations = source.animations.map((animation) =>
      writeAnimation(draft, animation, source.skeleton as Skeleton),
    );
    const moving = animations.filter(({ channels }) => channels.length > 0);
    if (moving.length > 0) {
      file.animations = moving;
    }
  }

  file.accessors = draft.accessors;
  file.bufferViews = draft.bufferViews;
  file.buffers = [{ byteLength: draft.size }];
  return pack(file, draft);
}

/** the joints' nodes come after the mesh's node and the skeleton's own */
const jointNode = (joint: number) => joint + 2;

// ---- the binary part ----

type Values = Float32Array | Uint32Array | Uint16Array | Int16Array;

/** adds a run of bytes, at a multiple of 4; returns its number */
function addView(draft: Draft, values: Values | Uint8Array, target?: number) {
  const bytes = new Uint8Array(values.buffer, values.byteOffset, values.byteLength);
  draft.bufferViews.push({
    buffer: 0,
    byteOffset: draft.size,
    byteLength: bytes.length,
    ...(target && { target }),
  });
  const padding = (4 - (bytes.length % 4)) % 4;
  draft.bytes.push(bytes, new Uint8Array(padding));
  draft.size += bytes.length + padding;
  return draft.bufferViews.length - 1;
}

/** how the numbers of a list are to be read */
interface Layout {
  type: "SCALAR" | "VEC2" | "VEC3" | "VEC4" | "MAT4";
  target?: number;
  /** whole numbers that stand for -1 to 1 */
  normalized?: true;
  /** glTF asks for the smallest and largest values of positions and times */
  bounds?: true;
}

const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

/** adds a list of values; returns its number */
function addValues(draft: Draft, values: Values, { type, target, normalized, bounds }: Layout) {
  const size = SIZES[type];
  let componentType = FLOAT;
  if (values instanceof Uint16Array) {
    componentType = UINT16;
  } else if (values instanceof Uint32Array) {
    componentType = UINT32;
  } else if (values instanceof Int16Array) {
    componentType = INT16;
  }
  draft.accessors.push({
    bufferView: addView(draft, values, target),
    componentType,
    count: values.length / size,
    type,
    ...(normalized && { normalized }),
    ...(bounds && boundsOf(values, size)),
  });
  return draft.accessors.length - 1;
}

function boundsOf(values: Values, size: number) {
  const min = Array.from(values.subarray(0, size));
  const max = [...min];
  values.forEach((value, i) => {
    min[i % size] = Math.min(min[i % size], value);
    max[i % size] = Math.max(max[i % size], value);
  });
  return { min, max };
}

// ---- the mesh ----

function writeMaterials(draft: Draft, { parts, textureOf, solid }: GlbSource) {
  const images: Json[] = [];
  const imageOf = new Map<Uint8Array, number>();
  const materials = parts.map((part) => {
    const png = textureOf(part);
    if (png && !imageOf.has(png)) {
      images.push({ mimeType: "image/png", bufferView: addView(draft, png) });
      imageOf.set(png, images.length - 1);
    }
    return {
      name: part.name,
      pbrMetallicRoughness: {
        ...(png && { baseColorTexture: { index: imageOf.get(png) } }),
        metallicFactor: 0,
        roughnessFactor: 1,
      },
      ...(solid.has(part)
        ? { alphaMode: "OPAQUE" }
        : { alphaMode: "MASK", alphaCutoff: ALPHA_CUTOFF }),
      doubleSided: true,
    };
  });
  return { images, materials };
}

/** a part with only its own vertices */
function writePart(draft: Draft, mesh: Mesh, part: MeshPart, rig: Rig | undefined): Json {
  const used = mesh.indices.subarray(part.firstIndex, part.firstIndex + part.indexCount);
  const first = used.reduce((lowest, index) => Math.min(lowest, index), Number.POSITIVE_INFINITY);
  const end = used.reduce((highest, index) => Math.max(highest, index + 1), 0);
  const vertices = (values: Float32Array, size: number) => values.slice(first * size, end * size);

  const positions = vertices(mesh.positions, 3).map((value) => value * METRES);
  const attributes: Json = {
    POSITION: addValues(draft, positions, { type: "VEC3", target: VERTEX_DATA, bounds: true }),
    NORMAL: addValues(draft, vertices(mesh.normals, 3), { type: "VEC3", target: VERTEX_DATA }),
    TEXCOORD_0: addValues(draft, vertices(mesh.uvs, 2), { type: "VEC2", target: VERTEX_DATA }),
  };
  if (rig) {
    const joints = rig.joints.slice(first * 4, end * 4);
    const weights = vertices(rig.weights, 4);
    attributes.JOINTS_0 = addValues(draft, joints, { type: "VEC4", target: VERTEX_DATA });
    attributes.WEIGHTS_0 = addValues(draft, weights, { type: "VEC4", target: VERTEX_DATA });
  }
  const places = used.map((index) => index - first);
  // most parts are small enough for the shorter numbers
  const indices = end - first > 65535 ? places : Uint16Array.from(places);
  return {
    attributes,
    indices: addValues(draft, indices, { type: "SCALAR", target: INDEX_DATA }),
  };
}

/** what ties a mesh to its skeleton: four joints and their weights for each vertex */
export interface Rig {
  joints: Uint16Array;
  weights: Float32Array;
}

/** each vertex's joints by their place in the skeleton. glTF wants 0 where the weight is 0, and a
 *  joint only once a vertex */
export function jointsOf({ influences, weights }: Mesh, skeleton: Skeleton): Rig {
  const joints = new Uint16Array(influences.length);
  const merged = new Float32Array(weights);
  for (let i = 0; i < influences.length; i += 1) {
    const start = i - (i % 4);
    const joint = weights[i] > 0 ? (skeleton.influences[influences[i]] ?? 0) : 0;
    joints[i] = joint;
    for (let earlier = start; earlier < i && merged[i] > 0; earlier += 1) {
      if (joints[earlier] === joint && merged[earlier] > 0) {
        merged[earlier] += merged[i];
        merged[i] = 0;
        joints[i] = 0;
      }
    }
  }
  return { joints, weights: merged };
}

// ---- the skeleton ----

const inMetres = (values: ArrayLike<number>) => Array.from(values, (value) => value * METRES);

function skeletonNodes(name: string, { joints }: Skeleton): Json[] {
  const childrenOf = (parent: number) =>
    joints.flatMap((joint, i) => (joint.parent === parent ? [jointNode(i)] : []));
  const nodes = joints.map(({ name: jointName, rest }, i) => {
    const children = childrenOf(i);
    return {
      name: jointName,
      translation: inMetres(rest.translation),
      rotation: rest.rotation,
      scale: rest.scale,
      ...(children.length > 0 && { children }),
    };
  });
  return [{ name: `${name} skeleton`, children: childrenOf(-1) }, ...nodes];
}

function writeSkin(draft: Draft, { joints }: Skeleton): Json {
  const matrices = new Float32Array(joints.length * 16);
  joints.forEach(({ inverseBind }, i) => {
    matrices.set(inverseBind, i * 16);
    matrices.set(inMetres(inverseBind.subarray(12, 15)), i * 16 + 12);
  });
  return {
    skeleton: 1,
    joints: joints.map((_, i) => jointNode(i)),
    inverseBindMatrices: addValues(draft, matrices, { type: "MAT4" }),
  };
}

// ---- the animations ----

/** one animation: keys for every joint that does not keep still in its rest pose */
function writeAnimation(
  draft: Draft,
  { name, motion }: GlbSource["animations"][number],
  { joints }: Skeleton,
) {
  const samplers: Json[] = [];
  const channels: Json[] = [];
  const times = Float32Array.from({ length: motion.frameCount }, (_, i) => i * motion.frameTime);
  let input: number | undefined;

  const addChannel = (joint: number, path: string, output: () => number) => {
    input ??= addValues(draft, times, { type: "SCALAR", bounds: true });
    samplers.push({ input, output: output() });
    channels.push({ sampler: samplers.length - 1, target: { node: jointNode(joint), path } });
  };
  motion.tracks.forEach((track, joint) => {
    if (track === undefined) {
      return;
    }
    const { rest } = joints[joint];
    if (!keepsStill(track.translations, rest.translation)) {
      const moves = track.translations.map((value) => value * METRES);
      addChannel(joint, "translation", () => addValues(draft, moves, { type: "VEC3" }));
    }
    if (!keepsStill(track.rotations, rest.rotation)) {
      // half the size of floats, and finer than the game's own 15 bits
      const turns = Int16Array.from(track.rotations, (value) => Math.round(value * INT16_MAX));
      addChannel(joint, "rotation", () =>
        addValues(draft, turns, { type: "VEC4", normalized: true }),
      );
    }
    if (!keepsStill(track.scales, rest.scale)) {
      addChannel(joint, "scale", () => addValues(draft, track.scales, { type: "VEC3" }));
    }
  });
  return { name, samplers, channels };
}

/** every frame is the rest pose */
const keepsStill = (values: Float32Array, rest: number[]) =>
  values.every((value, i) => Math.abs(value - rest[i % rest.length]) < STILL);

// ---- the file ----

function pack(file: Json, draft: Draft): Uint8Array<ArrayBuffer> {
  const text = new TextEncoder().encode(JSON.stringify(file));
  const textSize = Math.ceil(text.length / 4) * 4;
  const total = 12 + 8 + textSize + 8 + draft.size;
  const bytes = new Uint8Array(total);
  const view = new DataView(bytes.buffer);
  const words = (at: number, ...values: number[]) => {
    for (const [i, value] of values.entries()) {
      view.setUint32(at + i * 4, value, true);
    }
  };

  words(0, MAGIC, 2, total, textSize, JSON_CHUNK);
  // spaces fill the JSON up to a multiple of 4
  bytes.fill(0x20, 20, 20 + textSize);
  bytes.set(text, 20);
  words(20 + textSize, draft.size, BINARY_CHUNK);
  let at = 28 + textSize;
  for (const run of draft.bytes) {
    bytes.set(run, at);
    at += run.length;
  }
  return bytes;
}
