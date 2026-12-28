// Where on a map the game is played, and how high the ground is there: what the camera flies over. All of
// it in the viewer's space, where x goes the other way than in the file.
import type { Ground } from "./flight.ts";
import type { MapGeometry } from "./mapgeo.ts";
import type { Piece } from "./renderer.ts";
import type { Bounds } from "./settings.ts";
import { placeReader, valueReader, vertexCount } from "./vertices.ts";

/** of the vertices this many are looked at: enough for a middle */
const SAMPLES = 40_000;
/** how level the ground is: the least its normal points up */
const LEVEL = 0.8;
/** how wide a TFT arena is at most */
const ARENA_SIDE = 5000;
/** every TFT board lies here; what is around it may be far below or above */
const BOARD_HEIGHT = 0;

/** the ground of a TFT map */
export const boardOf = (pieces: Piece[], bounds: Bounds): Ground =>
  areaOf(pieces, arenaIn(bounds), BOARD_HEIGHT);

export const groundOf = (geometry: MapGeometry, pieces: Piece[], bounds: Bounds): Ground =>
  areaOf(pieces, bounds, heightOf(geometry, pieces, bounds));

function areaOf(pieces: Piece[], { low, high }: Bounds, height: number): Ground {
  const middle = low.map((value, k) => (value + high[k]) / 2);
  const far = pieces.reduce((farthest, { mesh }) => {
    const [x, z] = [0, 2].map((k, i) =>
      Math.max(Math.abs(mesh.low[k] - middle[i]), Math.abs(mesh.high[k] - middle[i])),
    );
    return Math.max(farthest, Math.hypot(x, z));
  }, 0);
  return {
    low: [-high[0], low[1]],
    high: [-low[0], high[1]],
    height,
    far,
  };
}

/** the box around all a map has, for one that does not say where the game is played */
export function boxOf(pieces: Piece[]): Bounds {
  const edge = (side: "low" | "high", pick: (...values: number[]) => number) =>
    [0, 2].map((k) =>
      pieces.map(({ mesh }) => mesh[side][k]).reduce((one, other) => pick(one, other)),
    );
  return pieces.length > 0
    ? { low: edge("low", Math.min), high: edge("high", Math.max) }
    : { low: [0, 0], high: [1, 1] };
}

/** where a TFT map is played on: its carousels stand in the middle of a far larger area */
function arenaIn({ low, high }: Bounds): Bounds {
  const middle = low.map((value, k) => (value + high[k]) / 2);
  return {
    low: low.map((value, k) => Math.max(value, middle[k] - ARENA_SIDE / 2)),
    high: high.map((value, k) => Math.min(value, middle[k] + ARENA_SIDE / 2)),
  };
}

/** the middle height of the level places of the area */
function heightOf(geometry: MapGeometry, pieces: Piece[], { low, high }: Bounds) {
  const isInside = (x: number, z: number) => x > low[0] && x < high[0] && z > low[1] && z < high[1];
  const meshes = [...new Set(pieces.map(({ mesh }) => mesh))].filter(
    (mesh) => mesh.high[0] > low[0] && mesh.low[0] < high[0],
  );
  const total = meshes.reduce((sum, mesh) => sum + vertexCount(geometry, mesh), 0);
  const step = Math.max(1, Math.floor(total / SAMPLES));

  const heights: number[] = [];
  for (const mesh of meshes) {
    const placeOf = placeReader(geometry, mesh);
    const normal = valueReader(geometry, mesh, "normal");
    const count = placeOf && normal ? vertexCount(geometry, mesh) : 0;
    for (let vertex = 0; placeOf && normal && vertex < count; vertex += step) {
      const [x, y, z] = placeOf(vertex);
      if (isInside(x, z) && normal(vertex, 1) > LEVEL) {
        heights.push(y);
      }
    }
  }
  heights.sort((one, other) => one - other);
  return heights[heights.length >> 1] ?? 0;
}
