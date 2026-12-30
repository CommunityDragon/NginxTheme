// Which joints move each vertex of a mesh, and how much.
import type { Skeleton } from "./skl.ts";
import type { Mesh } from "./skn.ts";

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

/** without a skeleton every vertex follows the one matrix there is */
export const rigOf = (mesh: Mesh, skeleton: Skeleton | undefined): Rig =>
  skeleton
    ? jointsOf(mesh, skeleton)
    : { joints: new Uint16Array(mesh.influences.length), weights: mesh.weights };
