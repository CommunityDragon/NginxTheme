// The box around a model as it stands: what the camera looks at, and where the spot under it goes.
import type { Skeleton } from "./skl.ts";
import type { Mesh, MeshPart } from "./skn.ts";

/** a box: its lowest and its highest corner */
export interface Bounds {
  low: number[];
  high: number[];
}

/** about a champion's size, for when no part shows */
const EMPTY: Bounds = { low: [-100, 0, -100], high: [100, 200, 100] };

/** the box around the parts, with a matrix a joint (motion.ts skinMatrices) */
export function boundsOf(
  { mesh, skeleton }: { mesh: Mesh; skeleton: Skeleton | undefined },
  parts: MeshPart[],
  matrices: Float32Array,
): Bounds {
  const low = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  const high = low.map((value) => -value);

  /** where a vertex is by the joint it follows most, which is close enough for a box */
  const placeOf = (vertex: number) => {
    const [x, y, z] = mesh.positions.subarray(vertex * 3, vertex * 3 + 3);
    const weights = mesh.weights.subarray(vertex * 4, vertex * 4 + 4);
    const heaviest = weights.indexOf(Math.max(...weights));
    const joint = skeleton?.influences[mesh.influences[vertex * 4 + heaviest]] ?? 0;
    const matrix = matrices.subarray(joint * 16, joint * 16 + 16);
    return [0, 1, 2].map(
      (k) => matrix[k] * x + matrix[k + 4] * y + matrix[k + 8] * z + matrix[k + 12],
    );
  };

  for (const { firstIndex, indexCount } of parts) {
    for (const vertex of new Set(mesh.indices.subarray(firstIndex, firstIndex + indexCount))) {
      placeOf(vertex).forEach((value, k) => {
        low[k] = Math.min(low[k], value);
        high[k] = Math.max(high[k], value);
      });
    }
  }
  return low[0] > high[0] ? EMPTY : { low, high };
}
