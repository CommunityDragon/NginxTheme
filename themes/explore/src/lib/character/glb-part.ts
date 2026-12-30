// Writes one part of a character's mesh into a .glb, and the material it wears there.
import {
  addValues,
  type Draft,
  INDEX_DATA,
  type Json,
  METRES,
  VERTEX_DATA,
} from "../scene/glb-file.ts";
import type { Rig } from "./joints.ts";
import type { Mesh, MeshPart } from "./skn.ts";

/** see-through texture spots below this are cut out, as in the viewers */
const ALPHA_CUTOFF = 0.3;

/** how a part looks in the file */
interface PartLook {
  /** its texture's number in the file */
  texture: number | undefined;
  /** the texture's alpha has another use */
  isSolid: boolean;
  /** how much of it shows at most, all of it unless this says so */
  opacity?: number;
}

export const materialOf = (
  { name }: MeshPart,
  { texture, isSolid, opacity = 1 }: PartLook,
): Json => ({
  name,
  pbrMetallicRoughness: {
    ...(texture !== undefined && { baseColorTexture: { index: texture } }),
    ...(opacity < 1 && { baseColorFactor: [1, 1, 1, opacity] }),
    metallicFactor: 0,
    roughnessFactor: 1,
  },
  ...alphaOf(isSolid, opacity),
  doubleSided: true,
});

function alphaOf(isSolid: boolean, opacity: number): Json {
  if (opacity < 1) {
    return { alphaMode: "BLEND" };
  }
  return isSolid ? { alphaMode: "OPAQUE" } : { alphaMode: "MASK", alphaCutoff: ALPHA_CUTOFF };
}

/** a part with only its own vertices; without a rig it keeps the pose the mesh is in */
export function writePart(draft: Draft, mesh: Mesh, part: MeshPart, rig: Rig | undefined): Json {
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
