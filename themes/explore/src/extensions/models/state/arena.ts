// What the viewer adds to the .glb of an arena, which says where things are but not how a match looks: where
// the player sees it from, and what is not there when a match starts.
import type { GlbFile, GltfPrimitive } from "../../../lib/scene/glb-reader.ts";

/** an arena as a player sees it in a match: from their side of the board, all of which is in sight. Some
 *  have mountains or a sky far behind it, so what is in sight does not depend on the arena */
export const FROM_THE_PLAYER = {
  turn: 0,
  tilt: 0.85,
  bounds: { low: [-1150, -650, 0], high: [1150, 650, 0] },
};

/** half of the board, in metres: across, and away from the player; and where the room over it is, up to the
 *  player's eyes */
const BOARD = { x: 11.5, z: 6.5, low: 0.2, high: 20 };

/** the parts, in lower case, that are off at the start: boats, dragons and the like, which the game flies in
 *  when somebody wins. The file does not know from where, so they stand on the middle of the board */
export function partsInTheWay(file: GlbFile) {
  const { nodes, meshes } = file.json;
  const inGroup = (group: string) => nodes.find(({ name }) => name === group)?.children ?? [];
  const moving = inGroup("moving");
  // of a few the file has no board: without these there would be nothing to see
  if (inGroup("still").length === 0) {
    return new Set<string>();
  }

  const inTheWay = new Set<string>();
  const elsewhere = new Set<string>();
  for (const [index, { mesh, translation = [] }] of nodes.entries()) {
    const hasNoPlace = moving.includes(index) && translation.every((value) => value === 0);

    for (const primitive of mesh === undefined ? [] : meshes[mesh].primitives) {
      const isInTheWay = hasNoPlace && isOnBoard(file, primitive);
      (isInTheWay ? inTheWay : elsewhere).add((primitive.extras?.part ?? "").toLowerCase());
    }
  }
  return new Set([...inTheWay].filter((name) => !elsewhere.has(name)));
}

/** whether any corner of it is; the sky has no place either, but is around the board */
function isOnBoard(file: GlbFile, { attributes, indices }: GltfPrimitive) {
  const places = file.numbers(attributes.POSITION ?? 0);
  return file.numbers(indices).some((vertex) => {
    const [x, y, z] = places.subarray(vertex * 3, vertex * 3 + 3);
    return Math.abs(x) < BOARD.x && Math.abs(z) < BOARD.z && y > BOARD.low && y < BOARD.high;
  });
}
