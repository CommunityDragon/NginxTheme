// Writes a model as one .glb file: the mesh's parts, the skeleton, the textures and the animations. A clip
// that shows and hides parts can't say so in glTF: the file holds the parts it is given.
import {
  addValues,
  addView,
  type Draft,
  INDEX_DATA,
  type Json,
  METRES,
  newDraft,
  packGlb,
  VERTEX_DATA,
} from "../../../lib/scene/glb-file.ts";
import type { Motion } from "./motion.ts";
import type { Skeleton } from "./skl.ts";
import type { Mesh, MeshPart } from "./skn.ts";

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
  textureOf: (part: MeshPart) => Uint8Array<ArrayBuffer> | undefined;
  /** the parts whose texture has something else in its alpha */
  solid: Set<MeshPart>;
  /** none for a mesh in its bind pose */
  skeleton: Skeleton | undefined;
  animations: { name: string; motion: Motion }[];
}

export function writeGlb(wanted: GlbSource): Blob {
  // glTF has no empty lists, and some meshes have a part without triangles
  const source = { ...wanted, parts: wanted.parts.filter(({ indexCount }) => indexCount > 0) };
  const draft = newDraft();
  const looks = writeMaterials(draft, source);
  const rig = source.skeleton && jointsOf(source.mesh, source.skeleton);
  const primitives = source.parts.map((part, material) => ({
    ...writePart(draft, source.mesh, part, rig),
    material,
  }));
  const meshNode: Json = { name: source.name, mesh: 0 };
  const nodes: Json[] = [meshNode];
  const file: Json = {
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

  return packGlb(file, draft);
}

/** the joints' nodes come after the mesh's node and the skeleton's own */
const jointNode = (joint: number) => joint + 2;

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
