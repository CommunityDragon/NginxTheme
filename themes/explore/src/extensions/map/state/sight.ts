// Says what is in front of the camera, so that the rest need not be drawn.
import type { Matrix } from "../../../lib/scene/matrix.ts";

/** a box along the axes, by its lowest and its highest corner */
export interface Box {
  low: number[];
  high: number[];
}

export type IsSeen = (box: Box) => boolean;

/** says whether a box is in front of the camera: outside one of the picture's edges it is not. `matrix`
 *  turns the box's space into the picture */
export function sightOf(matrix: Matrix): IsSeen {
  const row = (place: number) => [0, 4, 8, 12].map((column) => matrix[column + place]);
  const last = row(3);
  const edges = [0, 1, 2].flatMap((place) => {
    const line = row(place);
    return [last.map((value, k) => value + line[k]), last.map((value, k) => value - line[k])];
  });
  return ({ low, high }) =>
    edges.every((edge) => {
      const nearest = low.map((value, k) => (edge[k] > 0 ? high[k] : value));
      return edge[0] * nearest[0] + edge[1] * nearest[1] + edge[2] * nearest[2] + edge[3] >= 0;
    });
}
