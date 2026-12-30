// What is in the .glb of a map: every thing on it once, with all the places it stands at. A map has about two
// thousand things and four times as many places.
import type { GlbFile, GltfNode, GltfPrimitive } from "../../lib/scene/glb-reader.ts";
import { compose, IDENTITY, type Matrix, multiply } from "../../lib/scene/matrix.ts";
import { type Surface, surfaceOf } from "../../lib/scene/surface.ts";

/** what a thing wears */
export interface Look extends Pick<Surface, "look" | "cut"> {
  /** the number of its picture in the file, undefined for one that has only the light on it */
  picture: number | undefined;
}

/** where a thing stands */
export interface Place {
  world: Matrix;
  /** it is one of the houses and hills far behind the map, where nobody plays */
  isDistant: boolean;
}

/** some triangles in one material */
export interface Thing {
  primitive: GltfPrimitive;
  look: Look;
  /** the box around it, before it is put anywhere */
  low: number[];
  high: number[];
  triangles: number;
  places: Place[];
}

/** the makers' word for what is only there to be seen from afar */
const DISTANT = /vista/i;

export function readScene(file: GlbFile): Thing[] {
  const { nodes, meshes, accessors } = file.json;
  const looks = (file.json.materials ?? []).map((material) => lookOf(surfaceOf(file, material)));
  const plain: Look = { picture: undefined, look: "solid", cut: 0 };
  const standing = placesOf(nodes, rootsOf(file));

  return meshes.flatMap(({ primitives }, mesh) => {
    const places = standing.get(mesh) ?? [];
    return primitives.flatMap((primitive) => {
      const { min = [0, 0, 0], max = [0, 0, 0] } = accessors[primitive.attributes.POSITION ?? -1];
      const triangles = accessors[primitive.indices].count / 3;
      const look = looks[primitive.material ?? -1] ?? plain;
      const isThere = places.length > 0 && triangles > 0;
      return isThere ? [{ primitive, look, low: min, high: max, triangles, places }] : [];
    });
  });
}

const lookOf = ({ pictures, look, cut }: Surface): Look => ({
  picture: pictures.colour,
  look,
  cut,
});

/** the nodes that hang on no other */
function rootsOf({ json: { scenes, nodes } }: GlbFile) {
  if (scenes?.[0]) {
    return scenes[0].nodes;
  }
  const hanging = new Set(nodes.flatMap(({ children = [] }) => children));
  return nodes.map((_, node) => node).filter((node) => !hanging.has(node));
}

/** where each mesh stands. The parts of the map are the nodes at the top, and their names tell the distant ones */
function placesOf(nodes: GltfNode[], roots: number[]) {
  const places = new Map<number, Place[]>();

  function visit(node: number, above: Matrix, isDistant: boolean) {
    const { mesh, children = [], ...own } = nodes[node];
    const world = multiply(above, matrixOf(own));
    if (mesh !== undefined) {
      const list = places.get(mesh) ?? [];
      list.push({ world, isDistant });
      places.set(mesh, list);
    }
    for (const child of children) {
      visit(child, world, isDistant);
    }
  }

  for (const root of roots) {
    visit(root, IDENTITY, DISTANT.test(nodes[root].name ?? ""));
  }
  return places;
}

const matrixOf = ({
  translation = [0, 0, 0],
  rotation = [0, 0, 0, 1],
  scale = [1, 1, 1],
}: GltfNode) => compose({ translation, rotation, scale });

/** a ball around a thing at a place: its middle, and how far it reaches from there */
export interface Ball {
  middle: number[];
  radius: number;
}

export function ballOf({ low, high }: Pick<Thing, "low" | "high">, world: Matrix): Ball {
  const [x, y, z] = low.map((value, k) => (value + high[k]) / 2);
  const middle = [0, 1, 2].map(
    (row) => world[row] * x + world[row + 4] * y + world[row + 8] * z + world[row + 12],
  );
  const largest = Math.max(
    ...[0, 4, 8].map((column) => Math.hypot(...world.subarray(column, column + 3))),
  );
  return { middle, radius: Math.hypot(high[0] - x, high[1] - y, high[2] - z) * largest };
}
