// A shorter list of triangles for a mesh, for a figure that is small in the picture or on a machine that can draw few of
// them. Edges are folded (folding.ts) as long as that keeps the shape. When too many triangles are left even so, as in a
// tree of single leaves, everything in the same small box of space becomes one spot, and the triangles that have no size
// any more go. How large the boxes are is tried out, until few enough triangles are left.
import { foldEdges } from "./folding.ts";
import type { Mesh, MeshPart } from "./skn.ts";

/** boxes along the longest side of the mesh at most: a number of a box has to fit in 10 bits */
const FINEST = 1000;
const TRIES = 6;
/** so many times the triangles that were asked for are few enough, when they still have the right shape */
const NEARLY = 1.75;
/** a picture has so many places each way that stay apart: what wears its left and its right side does not wear what
 *  is between them */
const PLACES = 8;

/** The mesh with at most so many triangles in its parts, which stay in their order, and without the vertices that no
 *  part has */
export function shorten(mesh: Mesh, most: number): Mesh {
  const all = compact(mesh, everything(mesh));
  if (all.indices.length / 3 <= most) {
    return all;
  }
  const whole = compact(all, folded(all, most));
  let count = whole.indices.length / 3;
  if (count <= most * NEARLY) {
    return whole;
  }

  let fine = Math.min(FINEST, Math.sqrt(most) * 1.5);
  let found = joinIn(whole, fine);
  for (let i = 1; i < TRIES; i += 1) {
    count = found.indices.length / 3;
    if (count <= most) {
      break;
    }
    fine *= Math.min(0.9, Math.sqrt(most / count));
    found = joinIn(whole, fine);
  }
  return compact(whole, found);
}

/** triangles of a mesh, by the numbers of its vertices: its parts are in the mesh's order */
export type ShortList = Pick<Mesh, "indices" | "parts">;

/** Shorter and shorter lists of triangles over the vertices that the mesh has, so that a card needs only the lists beside
 *  it. `most` are the triangles of each. The folding stops where no edge can go any more */
export function* shorterLists(mesh: Mesh, most: number[]): Generator<ShortList> {
  let last = mesh;
  for (const count of most) {
    const { indices, parts } = folded(last, count);
    last = { ...mesh, indices: Uint32Array.from(indices), parts };
    yield { indices: last.indices, parts };
  }
}

/** the triangles that are left, by the numbers of the vertices of the whole mesh */
interface Joined {
  indices: number[];
  parts: MeshPart[];
  /** the vertex whose place each vertex takes */
  spots: Uint32Array;
}

/** all the triangles of its parts */
function everything(mesh: Mesh): Joined {
  const indices: number[] = [];
  const parts = mesh.parts.map((part) => {
    const firstIndex = indices.length;
    for (const index of mesh.indices.subarray(part.firstIndex, part.firstIndex + part.indexCount)) {
      indices.push(index);
    }
    return { ...part, firstIndex };
  });
  return { indices, parts, spots: ownSpots(mesh) };
}

/** the triangles that are left when its edges are folded */
function folded(mesh: Mesh, most: number): Joined {
  const { corners, isLeft } = foldEdges(mesh, most);
  const indices: number[] = [];
  const parts = mesh.parts.map((part) => {
    const firstIndex = indices.length;
    for (let i = part.firstIndex; i < part.firstIndex + part.indexCount; i += 3) {
      if (isLeft[i / 3] === 1) {
        indices.push(corners[i], corners[i + 1], corners[i + 2]);
      }
    }
    return { ...part, firstIndex, indexCount: indices.length - firstIndex };
  });
  return { indices, parts, spots: ownSpots(mesh) };
}

/** every vertex stays where it is */
const ownSpots = ({ positions }: Mesh) =>
  Uint32Array.from({ length: positions.length / 3 }, (_, vertex) => vertex);

function joinIn(mesh: Mesh, fine: number): Joined {
  const boxes = boxesOf(mesh.positions, fine);
  const spots = spotsOf(mesh.positions, boxes);
  const looks = looksOf(mesh.uvs, spots);
  const indices: number[] = [];
  const parts = mesh.parts.map((part) => {
    const firstIndex = indices.length;
    const seen = new Set<number>();
    for (let i = part.firstIndex; i < part.firstIndex + part.indexCount; i += 3) {
      const corners = [mesh.indices[i], mesh.indices[i + 1], mesh.indices[i + 2]];
      const key = keyOf([spots[corners[0]], spots[corners[1]], spots[corners[2]]], spots.length);
      if (key >= 0 && !seen.has(key)) {
        seen.add(key);
        indices.push(looks[corners[0]], looks[corners[1]], looks[corners[2]]);
      }
    }
    return { ...part, firstIndex, indexCount: indices.length - firstIndex };
  });
  return { indices, parts, spots };
}

/** the same number for a triangle whichever corner it begins with, and -1 for one without a size */
function keyOf([one, two, three]: number[], count: number) {
  if (one === two || two === three || three === one) {
    return -1;
  }
  const least = Math.min(one, two, three);
  if (least === one) {
    return (one * count + two) * count + three;
  }
  return least === two ? (two * count + three) * count + one : (three * count + one) * count + two;
}

/** the box each vertex is in, `fine` of them along the longest side */
function boxesOf(positions: Float32Array, fine: number) {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 1) {
    low[i % 3] = Math.min(low[i % 3], positions[i]);
    high[i % 3] = Math.max(high[i % 3], positions[i]);
  }
  const side = Math.max(...high.map((value, k) => value - low[k])) / fine || 1;
  const boxes = new Uint32Array(positions.length / 3);
  for (let i = 0; i < positions.length; i += 1) {
    const place = Math.floor((positions[i] - low[i % 3]) / side);
    boxes[Math.floor(i / 3)] = (boxes[Math.floor(i / 3)] << 10) | place;
  }
  return boxes;
}

/** for each vertex the one that stands for its box: what is nearest to the middle of all in it */
function spotsOf(positions: Float32Array, boxes: Uint32Array) {
  /** the sum of the places in each box, and how many those are */
  const sums = new Map<number, Float64Array>();
  boxes.forEach((box, vertex) => {
    const sum = sums.get(box) ?? new Float64Array(4);
    sum[0] += positions[vertex * 3];
    sum[1] += positions[vertex * 3 + 1];
    sum[2] += positions[vertex * 3 + 2];
    sum[3] += 1;
    sums.set(box, sum);
  });

  const nearest = new Map<number, number>();
  const distances = new Map<number, number>();
  boxes.forEach((box, vertex) => {
    const [x, y, z, count] = sums.get(box) ?? [0, 0, 0, 1];
    const away =
      Math.abs(positions[vertex * 3] - x / count) +
      Math.abs(positions[vertex * 3 + 1] - y / count) +
      Math.abs(positions[vertex * 3 + 2] - z / count);
    if (away < (distances.get(box) ?? Infinity)) {
      distances.set(box, away);
      nearest.set(box, vertex);
    }
  });
  return boxes.map((box, vertex) => nearest.get(box) ?? vertex);
}

/** for each vertex the one whose place in the picture it takes: at the same spot, and near it in the picture too */
function looksOf(uvs: Float32Array, spots: Uint32Array) {
  const first = new Map<number, number>();
  return spots.map((spot, vertex) => {
    const across = Math.floor(uvs[vertex * 2] * PLACES);
    const down = Math.floor(uvs[vertex * 2 + 1] * PLACES);
    // a picture that repeats has places outside of 0 to 1, and hardly ever this many
    const key = (spot * 1024 + (across & 1023)) * 1024 + (down & 1023);
    const found = first.get(key) ?? vertex;
    first.set(key, found);
    return found;
  });
}

/** only the vertices that are left: where each stands is from its spot, and what it wears is its own */
function compact(mesh: Mesh, { indices, parts, spots }: Joined): Mesh {
  const used = [...new Set(indices)];
  const places = new Map(used.map((vertex, place) => [vertex, place]));
  const pick = <List extends Float32Array | Uint16Array>(
    from: List,
    size: number,
    of: (vertex: number) => number,
  ) => {
    const kind = from.constructor as new (length: number) => List;
    const picked = new kind(used.length * size);
    used.forEach((vertex, place) => {
      picked.set(from.subarray(of(vertex) * size, (of(vertex) + 1) * size), place * size);
    });
    return picked;
  };

  const own = (vertex: number) => vertex;
  const spot = (vertex: number) => spots[vertex];
  return {
    parts,
    indices: Uint32Array.from(indices, (vertex) => places.get(vertex) ?? 0),
    positions: pick(mesh.positions, 3, spot),
    normals: pick(mesh.normals, 3, own),
    uvs: pick(mesh.uvs, 2, own),
    influences: pick(mesh.influences, 4, spot),
    weights: pick(mesh.weights, 4, spot),
  };
}
