// The versions of a TFT arena: at the start of a match, and as it grows with the player's level. The game
// has a layer for the base and one for each of four stages, and every arena uses them its own way. Many
// have both versions in one place, with a mask each: a number is written once the arena has changed, and
// a piece shows before or after that.
import { hasBoard } from "./board.ts";
import type { MapGeometry, MapMesh } from "./mapgeo.ts";
import { passes } from "./materials.ts";
import type { Piece } from "./renderer.ts";

export interface ArenaVersion {
  /** the layers it shows, a bit each */
  bits: number;
  /** the number the masks are compared with */
  written: number;
}

interface Found extends ArenaVersion {
  pieces: Piece[];
}

const BASE = 64;
const STAGES = [4, 8, 16, 32];
/** what is in this many layers is scenery: some arenas leave it out of the base for speed */
const SCENERY_LAYERS = 5;
/** a stage with fewer pieces than this is no arena yet: the game adds to it */
const ENOUGH_PIECES = 2;
/** a version differs from the one before by this many pieces, or by this share of its own */
const MANY_PIECES = 3;
const ENOUGH_SHARE = 0.15;

const isScenery = (layers: number) =>
  layers.toString(2).replaceAll("0", "").length >= SCENERY_LAYERS;

export const isInArena = ({ layers }: MapMesh, bits: number) =>
  (layers & bits) !== 0 || isScenery(layers);

/** one version, or the first and the last of an arena that changes */
export function arenaVersions(
  geometry: MapGeometry,
  pieces: Piece[],
): [ArenaVersion, ...ArenaVersion[]] {
  const [base, first, second, ...rest] = [BASE, ...STAGES].map((bit) => versionOf(pieces, bit));
  const all = belongTogether(first, second)
    ? [base, versionOf(pieces, first.bits | second.bits), ...rest]
    : [base, first, second, ...rest];
  const whole = all.filter((version) => version.pieces.length >= ENOUGH_PIECES);
  const inOrder = [
    ...whole.filter((version) => !isLater(version)),
    ...whole.filter((version) => isLater(version)),
  ];
  const [start = base, ...others] = inOrder;
  const end = others.filter((version) => isNew(version, start)).at(-1);
  const isWhole = end && (hasBoard(geometry, end.pieces) || !hasBoard(geometry, start.pieces));
  return isWhole ? [start, end] : [start];
}

/** whether enough of it is not in the other: a flag more or less makes no version */
function isNew({ pieces }: Found, other: Found) {
  const before = new Set(other.pieces);
  const added = pieces.filter((piece) => !before.has(piece)).length;
  return added >= MANY_PIECES || added / pieces.length > ENOUGH_SHARE;
}

function versionOf(pieces: Piece[], bits: number): Found {
  const there = pieces.filter(({ mesh }) => isInArena(mesh, bits));
  const written = writtenIn(pieces, bits);
  return {
    bits,
    written,
    pieces: there.filter(({ material }) => isSeen(material) && passes(material.mask, written)),
  };
}

/** the number that is written in these layers: the one with which the most of their own pieces show.
 *  Without such pieces it is the one that is written there */
function writtenIn(pieces: Piece[], bits: number) {
  const own = pieces.filter(({ mesh }) => (mesh.layers & bits) !== 0 && !isScenery(mesh.layers));
  const masked = own.filter(({ material }) => material.mask);
  const numbers = [
    ...(bits === BASE ? [0] : []),
    ...own.flatMap(({ material }) => material.marks ?? []),
    0,
    ...masked.flatMap(({ material }) => material.mask?.number ?? []),
  ];
  const shown = (number: number) =>
    masked.filter(({ material }) => passes(material.mask, number)).length;
  return numbers.reduce((best, number) => (shown(number) > shown(best) ? number : best));
}

/** whether it is more than a number for the masks or a sheet that shadows fall on */
const isSeen = ({ blend }: Piece["material"]) => blend !== "none" && blend !== "multiply";

/** one arena has its board in a stage and what is under it in the next; two that wear the same are two
 *  versions */
function belongTogether(one: Found, other: Found) {
  const wears = new Set(one.pieces.map(({ material }) => material.picture));
  return (
    one.written === other.written &&
    one.pieces.length > 0 &&
    other.pieces.length > 0 &&
    !other.pieces.some(({ material }) => wears.has(material.picture))
  );
}

/** whether most of its own pictures are named after the level an arena grows at */
function isLater({ pieces }: Found) {
  const own = pieces.filter(({ mesh }) => !isScenery(mesh.layers));
  const named = own.filter(({ name }) => /level7|_?l7_|leve?l?up/i.test(name));
  return named.length > own.length / 2;
}
