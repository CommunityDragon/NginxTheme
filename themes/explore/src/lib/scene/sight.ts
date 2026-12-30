// Says what is in front of the camera, so that the rest need not be drawn.
import type { Matrix } from "./matrix.ts";

/** a box along the axes, by its lowest and its highest corner */
export interface Box {
  low: number[];
  high: number[];
}

export type IsSeen = (box: Box) => boolean;

/** the edges of the picture that `matrix` makes of the space, each as x, y, z and w of a plane: what is on
 *  the other side of one is not in it */
function edgesOf(matrix: Matrix) {
  const row = (place: number) => [0, 4, 8, 12].map((column) => matrix[column + place]);
  const last = row(3);
  return [0, 1, 2].flatMap((place) => {
    const line = row(place);
    return [last.map((value, k) => value + line[k]), last.map((value, k) => value - line[k])];
  });
}

/** says whether a box is in front of the camera: outside one of the picture's edges it is not. `matrix`
 *  turns the box's space into the picture */
export function sightOf(matrix: Matrix): IsSeen {
  const edges = edgesOf(matrix);
  return ({ low, high }) =>
    edges.every((edge) => {
      const nearest = low.map((value, k) => (edge[k] > 0 ? high[k] : value));
      return edge[0] * nearest[0] + edge[1] * nearest[1] + edge[2] * nearest[2] + edge[3] >= 0;
    });
}

/** the same for balls, thousands of them for each picture: x, y, z and how far one reaches lie from `at` on */
export function ballSightOf(matrix: Matrix) {
  const planes = Float32Array.from(
    edgesOf(matrix).flatMap((edge) => {
      const size = Math.hypot(edge[0], edge[1], edge[2]);
      return edge.map((value) => value / size);
    }),
  );
  return (balls: Float32Array, at: number) => {
    for (let plane = 0; plane < planes.length; plane += 4) {
      const away =
        planes[plane] * balls[at] +
        planes[plane + 1] * balls[at + 1] +
        planes[plane + 2] * balls[at + 2] +
        planes[plane + 3];
      if (away < -balls[at + 3]) {
        return false;
      }
    }
    return true;
  };
}
