// The box around a model as it moves: what the camera looks at, and where the spot under it goes.
import type { Skeleton } from "../character/skl.ts";
import type { Mesh, MeshPart } from "../character/skn.ts";

/** a box: its lowest and its highest corner */
export interface Bounds {
  low: number[];
  high: number[];
}

/** the floor that nothing shows through is this far under the feet, as many effects lie flat on the ground */
export const FLOOR_HEIGHT = -4;

/** about a champion's size, for when no part shows */
const EMPTY: Bounds = { low: [-100, 0, -100], high: [100, 200, 100] };
/** this many vertices say well enough where a model is */
const ENOUGH_VERTICES = 2000;
/** the share of a figure's vertices left out on each side: the tip of a tail or a blade should not decide
 *  where the middle is */
const OUTLIERS = 0.02;

/** the box around the parts in all of the poses, each a matrix a joint (motion.ts skinMatrices); what is
 *  below the floor does not count. `outliers` is the share of the vertices that may stick out on each side */
export function boundsOf(
  { mesh, skeleton }: { mesh: Mesh; skeleton: Skeleton | undefined },
  parts: MeshPart[],
  poses: Float32Array[],
  floor = Number.NEGATIVE_INFINITY,
  outliers = OUTLIERS,
): Bounds {
  const vertices = parts.flatMap((part) => verticesOf(mesh, part));
  const step = Math.ceil(vertices.length / ENOUGH_VERTICES);
  const sample = vertices.filter((_, i) => i % step === 0);
  if (sample.length === 0) {
    return EMPTY;
  }

  /** where a vertex is by the joint it follows most, which is close enough for a box */
  const placeOf = (vertex: number, pose: Float32Array) => {
    const [x, y, z] = mesh.positions.subarray(vertex * 3, vertex * 3 + 3);
    const weights = mesh.weights.subarray(vertex * 4, vertex * 4 + 4);
    const heaviest = weights.indexOf(Math.max(...weights));
    const joint = skeleton?.influences[mesh.influences[vertex * 4 + heaviest]] ?? 0;
    const matrix = pose.subarray(joint * 16, joint * 16 + 16);
    return [0, 1, 2].map(
      (k) => matrix[k] * x + matrix[k + 4] * y + matrix[k + 8] * z + matrix[k + 12],
    );
  };

  const all = poses.flatMap((pose) => sample.map((vertex) => placeOf(vertex, pose)));
  const above = all.filter(([, height]) => height >= floor);
  const places = above.length > 0 ? above : all;
  const last = places.length - 1;
  const sorted = [0, 1, 2].map((k) => Float32Array.from(places, (place) => place[k]).sort());
  return {
    low: sorted.map((values) => values[Math.round(last * outliers)]),
    high: sorted.map((values) => values[Math.round(last * (1 - outliers))]),
  };
}

/** the vertices of a part, each once */
function verticesOf({ indices, positions }: Mesh, { firstIndex, indexCount }: MeshPart) {
  const seen = new Uint8Array(positions.length / 3);
  const vertices: number[] = [];
  for (let i = firstIndex; i < firstIndex + indexCount; i += 1) {
    const vertex = indices[i];
    if (seen[vertex] === 0) {
      seen[vertex] = 1;
      vertices.push(vertex);
    }
  }
  return vertices;
}
