// Fewer triangles for a mesh by folding its edges: one end of an edge goes to where the other is, and the triangles
// between them are gone. The folds that change the shape least come first, so flat ground goes long before a nose.
// What a vertex wears of the picture stays right: an end goes along a seam of the picture, and across one only where
// both sides wear nearly the same.
import type { Mesh } from "./skn.ts";

/** every round folds edges all over the mesh; a figure takes about ten of them */
const ROUNDS = 40;
/** a triangle may turn so far, as the cosine of the angle, before it counts as turned over */
const TURN = 0.2;
/** how much more an edge of the mesh, or of a piece of the picture, counts than the ground beside it */
const RIM = 2;
/** what is no farther apart in the picture than this wears nearly the same; the picture is 1 wide */
const NEAR = 1 / 24;
/** the numbers that say how far a spot is from a set of planes: the upper half of a matrix of 4 x 4 */
const TERMS = 10;

type Triple = [number, number, number];

// All of this runs for tens of thousands of corners a round, in a worker whose memory counts too. So the inner parts
// make no lists and no objects.

/** The corners of the triangles that are left, three a triangle, by the numbers of the mesh's vertices. A triangle that
 *  is gone stays in the list with two corners at the same spot, so that all keep their places in it */
export function foldEdges(mesh: Mesh, most: number): { corners: Uint32Array; isLeft: Uint8Array } {
  const spots = numbersOf(mesh.positions, 3);
  const corners = joinSame(mesh, spots);
  const shape = createShape({ mesh, corners, spots });
  const isThere = (at: number) => isTriangle(corners, spots, at);

  let left = Array.from({ length: corners.length / 3 }, (_, i) => i * 3).filter(isThere);
  for (let round = 0; round < ROUNDS && left.length > most; round += 1) {
    shape.fold(left, left.length - most);
    const next = left.filter(isThere);
    if (next.length === left.length) {
      break;
    }
    left = next;
  }

  const isLeft = new Uint8Array(corners.length / 3);
  for (const at of left) {
    isLeft[at / 3] = 1;
  }
  return { corners, isLeft };
}

/** a number for each group of `size` values, the same for those that are the same */
function numbersOf(values: Float32Array, size: number) {
  const known = new Map<string, number>();
  return Uint32Array.from({ length: values.length / size }, (_, i) => {
    const key = values.subarray(i * size, (i + 1) * size).join();
    const number = known.get(key) ?? known.size;
    known.set(key, number);
    return number;
  });
}

/** the corners of all triangles, with one vertex for all that are at the same spot and wear the same: some files give
 *  every triangle vertices of its own */
function joinSame({ indices, uvs }: Mesh, spots: Uint32Array) {
  const worn = numbersOf(uvs, 2);
  const first = new Map<number, number>();
  return indices.map((vertex) => {
    const key = spots[vertex] * worn.length + worn[vertex];
    const same = first.get(key) ?? vertex;
    first.set(key, same);
    return same;
  });
}

interface Form {
  mesh: Mesh;
  /** changes as edges are folded */
  corners: Uint32Array;
  spots: Uint32Array;
}

function createShape({ mesh: { positions, uvs }, corners, spots }: Form) {
  const spotCount = spots.reduce((most, spot) => Math.max(most, spot + 1), 0);
  const planes = new Float64Array(spotCount * TERMS);
  /** the triangles at each spot, by their first corners: those of spot 5 are from firsts[5] to firsts[6] */
  const firsts = new Uint32Array(spotCount + 1);
  const around = new Uint32Array(corners.length);
  const costs = new Float64Array(corners.length);
  /** a triangle as it is and as it would be, and where the two face */
  const [now, then] = [new Uint32Array(3), new Uint32Array(3)];
  const [facingNow, facingThen] = [new Float64Array(3), new Float64Array(3)];
  addPlanes();

  /** gives every spot the planes of the triangles around it, and those that stand on the rims */
  function addPlanes() {
    const edges = new Set<number>();
    const edgeOf = (from: number, to: number) => from * spots.length + to;
    for (let i = 0; i < corners.length; i += 1) {
      edges.add(edgeOf(corners[i], corners[nextCorner(i)]));
    }

    const placeOf = (vertex: number) =>
      [...positions.subarray(vertex * 3, vertex * 3 + 3)] as Triple;
    for (let at = 0; at < corners.length; at += 3) {
      const size = face(corners.subarray(at, at + 3), facingNow);
      if (size === 0) {
        continue;
      }
      const up = Array.from(facingNow, (value) => value / size) as Triple;
      for (let i = at; i < at + 3; i += 1) {
        const [from, to] = [corners[i], corners[nextCorner(i)]];
        const place = placeOf(from);
        addPlane([from], { up, place, weight: size / 2 });
        // the triangle at the other side has the same edge the other way round, if there is one that wears the same
        if (!edges.has(edgeOf(to, from))) {
          const along = placeOf(to).map((value, i) => value - place[i]) as Triple;
          const length = Math.hypot(...along);
          const aside = cross(along, up).map((value) => value / length) as Triple;
          addPlane([from, to], { up: aside, place, weight: length * length * RIM });
        }
      }
    }
  }

  function addPlane(
    vertices: number[],
    { up, place, weight }: { up: Triple; place: Triple; weight: number },
  ) {
    const away = -(up[0] * place[0] + up[1] * place[1] + up[2] * place[2]);
    const four = [...up, away];
    for (const vertex of vertices) {
      let term = spots[vertex] * TERMS;
      for (let row = 0; row < 4; row += 1) {
        for (let column = row; column < 4; column += 1) {
          planes[term] += four[row] * four[column] * weight;
          term += 1;
        }
      }
    }
  }

  /** how far a vertex would be from the planes of another when it went there, squared and by their sizes */
  function costOf(from: number, to: number) {
    const [x, y, z] = [positions[to * 3], positions[to * 3 + 1], positions[to * 3 + 2]];
    const at = spots[from] * TERMS;
    const squares = planes[at] * x * x + planes[at + 4] * y * y + planes[at + 7] * z * z;
    const pairs = planes[at + 1] * x * y + planes[at + 2] * x * z + planes[at + 5] * y * z;
    const singles = planes[at + 3] * x + planes[at + 6] * y + planes[at + 8] * z;
    return Math.max(0, squares + 2 * (pairs + singles) + planes[at + 9]);
  }

  /** writes down the direction a triangle faces, as long as twice its size, and says how long that is */
  function face(triangle: Uint32Array, facing: Float64Array) {
    const [one, two, three] = [triangle[0] * 3, triangle[1] * 3, triangle[2] * 3];
    const [x, y, z] = [positions[one], positions[one + 1], positions[one + 2]];
    const [rightX, rightY, rightZ] = [
      positions[two] - x,
      positions[two + 1] - y,
      positions[two + 2] - z,
    ];
    const [downX, downY, downZ] = [
      positions[three] - x,
      positions[three + 1] - y,
      positions[three + 2] - z,
    ];
    facing[0] = rightY * downZ - rightZ * downY;
    facing[1] = rightZ * downX - rightX * downZ;
    facing[2] = rightX * downY - rightY * downX;
    return Math.sqrt(facing[0] ** 2 + facing[1] ** 2 + facing[2] ** 2);
  }

  /** notes for each spot the triangles that have it as a corner */
  function lookAround(left: number[]) {
    firsts.fill(0);
    for (const at of left) {
      for (let i = at; i < at + 3; i += 1) {
        firsts[spots[corners[i]]] += 1;
      }
    }
    let sum = 0;
    for (let spot = 0; spot <= spotCount; spot += 1) {
      sum += firsts[spot];
      firsts[spot] = sum;
    }

    // from the end of each spot's room to its beginning, which is then where `firsts` points
    for (const at of left) {
      for (let i = at; i < at + 3; i += 1) {
        const spot = spots[corners[i]];
        firsts[spot] -= 1;
        around[firsts[spot]] = at;
      }
    }
  }

  /** the cheapest `most` edges, or some more that cost the same */
  function foldsOf(left: number[], most: number): Uint32Array {
    const edges = new Uint32Array(left.length * 3);
    const sorted = new Float64Array(edges.length);
    left.forEach((at, place) => {
      for (let k = 0; k < 3; k += 1) {
        const i = at + k;
        costs[i] = costOf(corners[i], corners[nextCorner(i)]);
        edges[place * 3 + k] = i;
        sorted[place * 3 + k] = costs[i];
      }
    });
    const dearest = sorted.sort()[Math.min(sorted.length - 1, most)];
    return edges.filter((i) => costs[i] <= dearest).sort((one, other) => costs[one] - costs[other]);
  }

  /** For each vertex at the spot that goes the one that takes its place: the one it shares an edge with, or one that
   *  wears nearly the same. Undefined when one of them has neither */
  function heirsOf(from: number, to: number) {
    const heirs = new Map<number, number>();
    const alone = new Set<number>();
    for (let i = firsts[from]; i < firsts[from + 1]; i += 1) {
      const own = corners.subarray(around[i], around[i] + 3);
      const gone = own.find((vertex) => spots[vertex] === from) as number;
      const heir = own.find((vertex) => spots[vertex] === to);
      if (heir === undefined) {
        alone.add(gone);
      } else {
        heirs.set(gone, heir);
      }
    }

    for (const vertex of alone) {
      const heir = heirs.get(vertex) ?? likestAt(to, vertex);
      if (heir === undefined) {
        return undefined;
      }
      heirs.set(vertex, heir);
    }
    return heirs;
  }

  /** the vertex at a spot that wears nearly the same as another one */
  function likestAt(spot: number, vertex: number) {
    let least = NEAR;
    let likest: number | undefined;
    for (let i = firsts[spot]; i < firsts[spot + 1]; i += 1) {
      for (let k = around[i]; k < around[i] + 3; k += 1) {
        const other = corners[k];
        const away =
          Math.abs(uvs[other * 2] - uvs[vertex * 2]) +
          Math.abs(uvs[other * 2 + 1] - uvs[vertex * 2 + 1]);
        if (spots[other] === spot && away < least) {
          least = away;
          likest = other;
        }
      }
    }
    return likest;
  }

  /** whether one of the triangles that stay would show its other side when a spot goes to where a vertex is */
  function turnsOver(from: number, heir: number) {
    for (let i = firsts[from]; i < firsts[from + 1]; i += 1) {
      let isGone = false;
      for (let k = 0; k < 3; k += 1) {
        const vertex = corners[around[i] + k];
        now[k] = vertex;
        then[k] = spots[vertex] === from ? heir : vertex;
        isGone ||= spots[vertex] === spots[heir];
      }
      if (!isGone) {
        const sizes = face(now, facingNow) * face(then, facingThen);
        const same =
          facingNow[0] * facingThen[0] +
          facingNow[1] * facingThen[1] +
          facingNow[2] * facingThen[2];
        if (same <= TURN * sizes) {
          return true;
        }
      }
    }
    return false;
  }

  /** puts the heirs into the triangles around a spot; how many of those are gone by that */
  function move(from: number, heirs: Map<number, number>) {
    let gone = 0;
    for (let i = firsts[from]; i < firsts[from + 1]; i += 1) {
      const at = around[i];
      for (let k = at; k < at + 3; k += 1) {
        corners[k] = heirs.get(corners[k]) ?? corners[k];
      }
      gone += isTriangle(corners, spots, at) ? 0 : 1;
    }
    return gone;
  }

  return {
    /** folds edges until about so many of the triangles that are left are gone too, or no more in this round */
    fold(left: number[], surplus: number) {
      lookAround(left);
      const isBusy = new Uint8Array(spotCount);
      let gone = 0;

      // a fold takes two triangles away. Some of the cheap ones are in each other's way and wait for the next round
      for (const edge of foldsOf(left, surplus)) {
        if (gone >= surplus) {
          break;
        }
        const heir = corners[nextCorner(edge)];
        const [from, to] = [spots[corners[edge]], spots[heir]];
        const canFold = isBusy[from] + isBusy[to] === 0 && !turnsOver(from, heir);
        const heirs = canFold ? heirsOf(from, to) : undefined;

        if (heirs) {
          gone += move(from, heirs);
          isBusy[from] = 1;
          isBusy[to] = 1;
          for (let term = 0; term < TERMS; term += 1) {
            planes[to * TERMS + term] += planes[from * TERMS + term];
          }
        }
      }
    },
  };
}

/** whether the three corners from `at` on are at three spots */
function isTriangle(corners: Uint32Array, spots: Uint32Array, at: number) {
  const [one, two, three] = [spots[corners[at]], spots[corners[at + 1]], spots[corners[at + 2]]];
  return one !== two && two !== three && three !== one;
}

/** the corner after this one in its triangle */
const nextCorner = (i: number) => (i % 3 === 2 ? i - 2 : i + 1);

const cross = (one: Triple, other: Triple): Triple => [
  one[1] * other[2] - one[2] * other[1],
  one[2] * other[0] - one[0] * other[2],
  one[0] * other[1] - one[1] * other[0],
];
