// Whether a version of a TFT arena has its board. Some levelled-up boards are moving things that the game
// brings itself: in the map's file only the benches are left, around a hole.
import type { MapGeometry } from "./mapgeo.ts";
import type { Piece } from "./renderer.ts";
import { placeReader } from "./vertices.ts";

/** every arena's middle, x and z */
const MIDDLE = 2000;
/** a board may have a hole in its middle, so these places around it are looked at too */
const AROUND = [-300, 0, 300];
const PROBES = AROUND.flatMap((x) => AROUND.map((z) => [MIDDLE + x, MIDDLE + z]));
/** how high a board lies: at 0, or a little below under glass */
const [LOWEST, HIGHEST] = [-250, 60];

export const hasBoard = (geometry: MapGeometry, pieces: Piece[]) =>
  pieces.some((piece) => isBoard(geometry, piece));

function isBoard(geometry: MapGeometry, { mesh, firstIndex, indexCount }: Piece) {
  const isAround = [0, 2].every((k) => mesh.low[k] < MIDDLE && mesh.high[k] > MIDDLE);
  const placeOf = isAround ? placeReader(geometry, mesh) : undefined;
  if (!placeOf) {
    return false;
  }

  const bytes = geometry.indexBuffers[mesh.indices];
  const indices = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const cornerAt = (index: number) => placeOf(indices.getUint16(index * 2, true));
  for (let index = firstIndex; index < firstIndex + indexCount; index += 3) {
    const corners = [index, index + 1, index + 2].map(cornerAt);
    const isLevel = corners.every(([, y]) => y > LOWEST && y < HIGHEST);
    if (isLevel && PROBES.some((probe) => isUnder(corners, probe))) {
      return true;
    }
  }
  return false;
}

/** whether a triangle is under a place, seen from above: that is on the same side of all three edges */
function isUnder(corners: number[][], [x, z]: number[]) {
  const sides = corners.map(([fromX, , fromZ], k) => {
    const [toX, , toZ] = corners[(k + 1) % 3];
    return (toX - fromX) * (z - fromZ) - (toZ - fromZ) * (x - fromX);
  });
  return sides.every((side) => side > 0) || sides.every((side) => side < 0);
}
