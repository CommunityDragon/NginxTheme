// Writes a model as one .glb file: the mesh's parts, the skeleton, the textures and the animations. A clip
// that shows and hides parts can't say so in glTF: the file holds the parts it is given.

import { materialOf, writePart } from "../../../lib/character/glb-part.ts";
import { jointsOf } from "../../../lib/character/joints.ts";
import type { Motion } from "../../../lib/character/motion.ts";
import type { Skeleton } from "../../../lib/character/skl.ts";
import type { Mesh, MeshPart } from "../../../lib/character/skn.ts";
import {
  addValues,
  addView,
  type Draft,
  type Json,
  METRES,
  newDraft,
  packGlb,
} from "../../../lib/scene/glb-file.ts";

const INT16_MAX = 32767;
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
    return materialOf(part, { texture: png && imageOf.get(png), isSolid: solid.has(part) });
  });
  return { images, materials };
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
