// Fewer triangles for a mesh by folding its edges: one end of an edge goes to where the other is, and the triangles
// between them are gone. The folds that change the shape least come first, so flat ground goes long before a nose.
// What a vertex wears of the picture stays right: an end goes along a seam of the picture, and across one only where
// both sides wear nearly the same. And a mesh that moves keeps what it has at its joints, or an elbow would not bend.
import type { Mesh } from "./skn.ts";

/** every round folds edges all over the mesh; a figure takes about ten of them */
const ROUNDS = 40;
/** a triangle may turn so far, as the cosine of the angle, before it counts as turned over */
const TURN = 0.2;
/** how much more an edge of the mesh, or of a piece of the picture, counts than the ground beside it */
const RIM = 2;
/** An edge whose ends follow other joints counts as if one end were off by this share of its length: about what it is
 *  when a limb bends */
const BEND = 0.5;
/** a part keeps so many triangles, if it has them: eyes are small, and one sees when they are gone */
const FEWEST = 60;
/** How much a small thing counts beside a large one that is as far off: by its size at 0, the same at 1. A face is small
 *  too, but all look at it */
const DETAIL = 0.75;
/** weights that share so much are the same */
const ALIKE = 0.99;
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
  const owners = ownersOf(mesh);
  // half of them at most, so that there are always others that can go
  const fewest = Math.min(FEWEST, most / 2 / owners.count);
  const isThere = (at: number) => isTriangle(corners, spots, at);

  let left = Array.from({ length: corners.length / 3 }, (_, i) => i * 3).filter(isThere);
  for (let round = 0; round < ROUNDS && left.length > most; round += 1) {
    const sizes = new Uint32Array(owners.count);
    for (const at of left) {
      sizes[owners.of[at / 3]] += 1;
    }
    const canGo = left.filter((at) => sizes[owners.of[at / 3]] > fewest);
    shape.fold(left, canGo, left.length - most);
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

/** the place of each triangle's part among the parts, and the one after the last for what no part has */
function ownersOf({ indices, parts }: Mesh) {
  const of = new Uint16Array(indices.length / 3).fill(parts.length);
  parts.forEach(({ firstIndex, indexCount }, part) => {
    of.fill(part, firstIndex / 3, (firstIndex + indexCount) / 3);
  });
  return { of, count: parts.length + 1 };
}

/** A number for each group of `size` values, the same for those that are the same. It finds them in a table with twice
 *  the room they need, at a place that comes from the values, or at the next one that is free */
function numbersOf(values: Float32Array | Uint32Array, size: number) {
  const numbers = new Uint32Array(values.length / size);
  const table = new Uint32Array(2 ** Math.ceil(Math.log2(numbers.length * 2 + 1)));
  /** the first group with each number */
  const groups = new Uint32Array(numbers.length);
  const bits = new Uint32Array(1);
  const number = new Float32Array(bits.buffer);
  let count = 0;

  for (let group = 0; group < numbers.length; group += 1) {
    let place = placeFor(group);
    while (table[place] !== 0 && !isSame(groups[table[place] - 1], group)) {
      place = (place + 1) % table.length;
    }
    if (table[place] === 0) {
      groups[count] = group;
      count += 1;
      table[place] = count;
    }
    numbers[group] = table[place] - 1;
  }
  return numbers;

  function placeFor(group: number) {
    let mixed = 0;
    for (let i = group * size; i < (group + 1) * size; i += 1) {
      // there are two zeros, which are the same number
      number[0] = values[i] + 0;
      mixed = Math.imul(mixed ^ bits[0], 0x9e3779b1);
      mixed ^= mixed >>> 15;
    }
    return (mixed >>> 0) % table.length;
  }

  function isSame(one: number, other: number) {
    for (let k = 0; k < size; k += 1) {
      if (values[one * size + k] !== values[other * size + k]) {
        return false;
      }
    }
    return true;
  }
}

/** The corners of all triangles, with one vertex for all that are at the same spot and wear the same: some files give
 *  every triangle vertices of its own. The two sides of a leaf keep their own, or one would be as dark as the other */
function joinSame({ indices, uvs, normals }: Mesh, spots: Uint32Array) {
  const worn = numbersOf(uvs, 2);
  const pairs = Uint32Array.from({ length: worn.length * 2 }, (_, i) =>
    i % 2 === 0 ? spots[i / 2] : worn[(i - 1) / 2],
  );
  const looks = numbersOf(pairs, 2);
  /** the first vertex that stands for each look, and the one after each: 1 more than it, and 0 for none */
  const [firsts, nexts] = [new Uint32Array(worn.length), new Uint32Array(worn.length)];

  return indices.map((vertex) => {
    let last = 0;
    for (let other = firsts[looks[vertex]]; other !== 0; other = nexts[other - 1]) {
      if (isOneSide(normals, vertex, other - 1)) {
        return other - 1;
      }
      last = other;
    }
    if (last === 0) {
      firsts[looks[vertex]] = vertex + 1;
    } else {
      nexts[last - 1] = vertex + 1;
    }
    return vertex;
  });
}

/** whether two vertices do not face opposite ways */
const isOneSide = (normals: Float32Array, one: number, other: number) =>
  normals[one * 3] * normals[other * 3] +
    normals[one * 3 + 1] * normals[other * 3 + 1] +
    normals[one * 3 + 2] * normals[other * 3 + 2] >=
  0;

/** says whether some triangle has an edge from one vertex to another, in that direction */
function edgesOf(corners: Uint32Array, vertices: number) {
  const numberOf = (from: number, to: number) => from * vertices + to;
  // a sorted list takes a small part of the memory of a set
  const edges = Float64Array.from(corners, (from, i) => numberOf(from, corners[nextCorner(i)]));
  edges.sort();
  return (from: number, to: number) => {
    const wanted = numberOf(from, to);
    let [low, high] = [0, edges.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (edges[middle] < wanted) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    return edges[low] === wanted;
  };
}

interface Form {
  mesh: Mesh;
  /** changes as edges are folded */
  corners: Uint32Array;
  spots: Uint32Array;
}

function createShape({ mesh, corners, spots }: Form) {
  const { positions, uvs, normals } = mesh;
  const spotCount = spots.reduce((most, spot) => Math.max(most, spot + 1), 0);
  const planes = new Float64Array(spotCount * TERMS);
  /** the triangles at each spot, by their first corners: those of spot 5 are from firsts[5] to firsts[6] */
  const firsts = new Uint32Array(spotCount + 1);
  const around = new Uint32Array(corners.length);
  const costs = new Float64Array(corners.length);
  /** a triangle as it is and as it would be, and where the two face */
  const [now, then] = [new Uint32Array(3), new Uint32Array(3)];
  const [facingNow, facingThen] = [new Float64Array(3), new Float64Array(3)];
  /** a plane: where it faces, and how far it is from the middle of all */
  const four = new Float64Array(4);
  /** room for the edges of a round and what they cost */
  const room = { edges: new Uint32Array(corners.length), sorted: new Float64Array(corners.length) };
  addPlanes();

  /** gives every spot the planes of the triangles around it, and those that stand on the rims */
  function addPlanes() {
    const hasEdge = edgesOf(corners, spots.length);
    for (let at = 0; at < corners.length; at += 3) {
      for (let k = 0; k < 3; k += 1) {
        now[k] = corners[at + k];
      }
      const size = face(now, facingNow);
      if (size === 0) {
        continue;
      }
      const up: Triple = [facingNow[0] / size, facingNow[1] / size, facingNow[2] / size];
      for (let i = at; i < at + 3; i += 1) {
        const [from, to] = [corners[i], corners[nextCorner(i)]];
        addPlane(from, up, { through: from, weight: size / 2 });
        // the triangle at the other side has the same edge the other way round, if there is one that wears the same
        if (!hasEdge(to, from)) {
          addRim(from, to, up);
        }
      }
    }
  }

  /** the plane that stands on an edge of a triangle that faces `up` */
  function addRim(from: number, to: number, up: Triple) {
    const alongOf = (k: number) => positions[to * 3 + k] - positions[from * 3 + k];
    const along: Triple = [alongOf(0), alongOf(1), alongOf(2)];
    const length = Math.hypot(...along);
    const aside = cross(along, up).map((value) => value / length) as Triple;
    const weight = length * length * RIM;
    addPlane(from, aside, { through: from, weight });
    addPlane(to, aside, { through: from, weight });
  }

  /** adds the plane that faces `up` and goes through a vertex to the spot of another one */
  function addPlane(
    vertex: number,
    up: Triple,
    { through, weight }: { through: number; weight: number },
  ) {
    const place = through * 3;
    four[0] = up[0];
    four[1] = up[1];
    four[2] = up[2];
    four[3] = -(
      up[0] * positions[place] +
      up[1] * positions[place + 1] +
      up[2] * positions[place + 2]
    );
    let term = spots[vertex] * TERMS;
    for (let row = 0; row < 4; row += 1) {
      for (let column = row; column < 4; column += 1) {
        planes[term] += four[row] * four[column] * weight;
        term += 1;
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
    // the planes stand at right angles, so this is the size of all that is around the spot
    const size = planes[at] + planes[at + 4] + planes[at + 7];
    const share = size > 0 ? size ** -DETAIL : 0;
    const off = Math.max(0, squares + 2 * (pairs + singles) + planes[at + 9]) * share;
    const apart = jointsApart(mesh, from, to);
    if (apart === 0) {
      return off;
    }

    const [alongX, alongY, alongZ] = [
      x - positions[from * 3],
      y - positions[from * 3 + 1],
      z - positions[from * 3 + 2],
    ];
    const length = alongX * alongX + alongY * alongY + alongZ * alongZ;
    return off + size * share * length * (apart * BEND) ** 2;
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
    const edges = room.edges.subarray(0, left.length * 3);
    const sorted = room.sorted.subarray(0, left.length * 3);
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

  /** the vertex at a spot that wears nearly the same as another one, on the same side */
  function likestAt(spot: number, vertex: number) {
    let least = NEAR;
    let likest: number | undefined;
    for (let i = firsts[spot]; i < firsts[spot + 1]; i += 1) {
      for (let k = around[i]; k < around[i] + 3; k += 1) {
        const other = corners[k];
        const away =
          Math.abs(uvs[other * 2] - uvs[vertex * 2]) +
          Math.abs(uvs[other * 2 + 1] - uvs[vertex * 2 + 1]);
        if (spots[other] === spot && away < least && isOneSide(normals, vertex, other)) {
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
    /** Folds edges until about so many of the triangles that are left are gone too, or no more in this round. Only
     *  edges of those that can go are folded */
    fold(left: number[], canGo: number[], surplus: number) {
      lookAround(left);
      const isBusy = new Uint8Array(spotCount);
      let gone = 0;

      // a fold takes two triangles away. Some of the cheap ones are in each other's way and wait for the next round
      for (const edge of foldsOf(canGo, surplus)) {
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

/** how much of two vertices follows other joints, 0 to 1 */
function jointsApart({ influences, weights }: Mesh, one: number, other: number) {
  let [all, shared] = [0, 0];
  for (let i = one * 4; i < one * 4 + 4; i += 1) {
    let left = weights[i];
    all += left;
    for (let k = other * 4; k < other * 4 + 4 && left > 0; k += 1) {
      if (influences[k] === influences[i]) {
        shared += Math.min(left, weights[k]);
        left = 0;
      }
    }
  }
  return shared >= all * ALIKE ? 0 : 1 - shared / all;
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
