// Puts a map together for the card. Drawn one by one its things would take up to ten thousand calls, which is
// too much for any phone. So what stands in one place, and what is so small that copies of it cost nothing, is
// put where it stands and drawn together with its neighbours; what is large and stands in many places stays one
// thing, drawn many times in one call.
import type { GlbFile } from "../../lib/scene/glb-reader.ts";
import { IDENTITY, type Matrix } from "../../lib/scene/matrix.ts";
import type { Box } from "../../lib/scene/sight.ts";
import {
  type Block,
  type Crowd,
  type Lot,
  type Pack,
  PLACE_FLOATS,
  VERTEX_BYTES,
  VERTEX_OFFSETS,
} from "./protocol.ts";
import { type Ball, ballOf, type Place, type Thing } from "./scene.ts";
import type { Stacks } from "./stacks.ts";

/** a thing is copied to its places when the copies have so many triangles together at most */
const FEW_TRIANGLES = 1000;
/** what has more triangles than this has to be larger on the picture than others to be drawn, three times at
 *  most: a small thing with many costs as much as a wall and shows as little as a pebble */
const COSTLY = 300;
const HEAVIEST = 3;
/** neighbours are what stands in the same square of so many metres; far behind the map it is a larger one */
const SQUARE = 32;
const DISTANT_SQUARE = 128;

/** a thing at one of its places */
interface Standing extends Ball {
  thing: Thing;
  place: Place;
}

export function packScene(file: GlbFile, things: Thing[], { slots }: Stacks): Pack {
  const slotOf = ({ look }: Thing) =>
    slots.get(look.picture ?? NO_PICTURE) ?? { stack: 0, layer: 0 };
  const writer = createWriter(file, sizeOf(file, things));
  const crowds: Crowd[] = [];
  const squares = new Map<string, { lot: Lot; standing: Standing[] }>();

  for (const thing of things) {
    const { stack, layer } = slotOf(thing);
    // the distant ones can be left out, so they are apart
    for (const isDistant of [false, true]) {
      const places = thing.places.filter((place) => place.isDistant === isDistant);
      const lot: Lot = { stack, look: thing.look.look, cut: thing.look.cut, isDistant };
      if (places.length > 0 && !isCopied(thing)) {
        const first = writer.size();
        writer.add(thing, IDENTITY, layer);
        const indexCount = writer.size() - first;
        const weight = weightOf(thing);
        crowds.push({ ...lot, firstIndex: first, indexCount, weight, ...crowdAt(thing, places) });
        continue;
      }
      for (const place of places) {
        const standing = { thing, place, ...ballOf(thing, place.world) };
        const key = [stack, lot.look, lot.cut, isDistant, squareOf(standing)].join();
        const square = squares.get(key) ?? { lot, standing: [] };
        square.standing.push(standing);
        squares.set(key, square);
      }
    }
  }

  const blocks: Block[] = [];
  for (const { lot, standing } of squares.values()) {
    const firstIndex = writer.size();
    const ends: number[] = [];
    const sizeIn = ({ radius, thing }: Standing) => radius / weightOf(thing);
    standing.sort((one, other) => sizeIn(other) - sizeIn(one));
    for (const { thing, place } of standing) {
      writer.add(thing, place.world, slotOf(thing).layer);
      ends.push(writer.size() - firstIndex);
    }
    blocks.push({
      ...lot,
      firstIndex,
      sizes: Float32Array.from(standing, sizeIn),
      ends: Uint32Array.from(ends),
      ...boxAround(standing),
    });
  }
  return { ...writer.done(), blocks, crowds };
}

/** stands for the picture of a thing that has none */
export const NO_PICTURE = -1;

const isCopied = ({ places, triangles }: Thing) =>
  places.length === 1 || places.length * triangles <= FEW_TRIANGLES;

const weightOf = ({ triangles }: Thing) =>
  Math.min(HEAVIEST, Math.max(1, Math.sqrt(triangles / COSTLY)));

/** a thing as large as a square is a neighbour of all of them */
function squareOf({ middle: [x, , z], radius, place: { isDistant } }: Standing) {
  const side = isDistant ? DISTANT_SQUARE : SQUARE;
  return radius > side ? "large" : `${Math.floor(x / side)} ${Math.floor(z / side)}`;
}

function boxAround(balls: Ball[]): Box {
  const edge = (side: 1 | -1) =>
    [0, 1, 2].map(
      (k) => side * Math.max(...balls.map(({ middle, radius }) => side * middle[k] + radius)),
    );
  return { low: edge(-1), high: edge(1) };
}

function crowdAt(thing: Thing, standing: Place[]) {
  const places = new Float32Array(standing.length * PLACE_FLOATS);
  const balls = new Float32Array(standing.length * 4);
  standing.forEach(({ world }, i) => {
    places.set(rowsOf(world), i * PLACE_FLOATS);
    const { middle, radius } = ballOf(thing, world);
    balls.set([...middle, radius], i * 4);
  });
  return { places, balls };
}

const rowsOf = (world: Matrix) =>
  [0, 1, 2].flatMap((row) => [0, 4, 8, 12].map((column) => world[column + row]));

/** how many vertices and indices there will be at most. A material often has only some of the vertices that a
 *  mesh lists, so the room for them is counted by both */
function sizeOf({ json: { accessors } }: GlbFile, things: Thing[]) {
  let [vertices, indices] = [0, 0];
  for (const { primitive, triangles, places, ...thing } of things) {
    const listed = accessors[primitive.attributes.POSITION ?? -1].count;
    // a crowd has one copy near and one far
    const copies = isCopied({ primitive, triangles, places, ...thing }) ? places.length : 2;
    vertices += Math.min(listed, triangles * 3) * copies;
    indices += triangles * 3 * copies;
  }
  return { vertices, indices };
}

/** collects the vertices and indices of all things in two long lists */
function createWriter(file: GlbFile, room: { vertices: number; indices: number }) {
  const buffer = new ArrayBuffer(room.vertices * VERTEX_BYTES);
  const floats = new Float32Array(buffer);
  const bytes = new Uint8Array(buffer);
  const indices = new Uint32Array(room.indices);
  let vertexCount = 0;
  let indexCount = 0;

  /** the numbers of the thing that was added last: its copies follow each other */
  let last: { thing: Thing; mesh: ReturnType<typeof readMesh> } | undefined;
  /** where the vertices of the thing went, counted from 1 */
  let written = new Uint32Array(0);

  /** adds a thing where `world` puts it, with the picture `layer` of its stack */
  function add(thing: Thing, world: Matrix, layer: number) {
    if (last?.thing !== thing) {
      last = { thing, mesh: readMesh(file, thing) };
    }
    const { positions, uvs, lights, corners } = last.mesh;
    const count = positions.length / 3;
    if (written.length < count) {
      written = new Uint32Array(count);
    } else {
      written.fill(0, 0, count);
    }

    // hot: three million vertices in a large map
    for (let i = 0; i < corners.length; i += 1) {
      const corner = corners[i];
      if (written[corner] === 0) {
        const [x, y, z] = [
          positions[corner * 3],
          positions[corner * 3 + 1],
          positions[corner * 3 + 2],
        ];
        const at = (vertexCount * VERTEX_BYTES) / 4;
        floats[at] = world[0] * x + world[4] * y + world[8] * z + world[12];
        floats[at + 1] = world[1] * x + world[5] * y + world[9] * z + world[13];
        floats[at + 2] = world[2] * x + world[6] * y + world[10] * z + world[14];
        floats[at + 3] = uvs ? uvs[corner * 2] : 0;
        floats[at + 4] = uvs ? uvs[corner * 2 + 1] : 0;
        const byte = at * 4 + VERTEX_OFFSETS.light;
        for (let k = 0; k < 3; k += 1) {
          bytes[byte + k] = lights ? Math.round(lights[corner * 4 + k] * 255) : 255;
        }
        bytes[byte + 3] = layer;
        vertexCount += 1;
        written[corner] = vertexCount;
      }
      indices[indexCount + i] = written[corner] - 1;
    }
    indexCount += corners.length;
  }

  return {
    add,
    /** how many indices there are so far */
    size: () => indexCount,
    done: () => ({
      vertices: bytes.subarray(0, vertexCount * VERTEX_BYTES),
      indices: indices.subarray(0, indexCount),
    }),
  };
}

function readMesh(file: GlbFile, { primitive: { attributes, indices } }: Thing) {
  const { POSITION = -1, TEXCOORD_0: places, COLOR_0: light } = attributes;
  return {
    positions: file.numbers(POSITION),
    uvs: places === undefined ? undefined : file.numbers(places),
    lights: light === undefined ? undefined : file.numbers(light),
    corners: file.numbers(indices),
  };
}
