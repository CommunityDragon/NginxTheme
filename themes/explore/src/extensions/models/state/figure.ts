// A .glb as the player shows it (lib/viewer/player): one mesh of all its parts, its nodes as joints, and its
// pictures. The files are in metres and the viewer's measures are League's, where a champion is about 200
// high, so everything is made a hundred times larger on the way.
import { type ClipList, NO_CLIPS } from "../../../lib/character/clips.ts";
import type { Texture } from "../../../lib/character/figure.ts";
import type { Motion } from "../../../lib/character/motion.ts";
import { bareLook } from "../../../lib/character/skin.ts";
import type { Joint, Skeleton } from "../../../lib/character/skl.ts";
import type { Mesh, MeshPart } from "../../../lib/character/skn.ts";
import {
  type GlbFile,
  type GltfNode,
  type GltfPrimitive,
  openPicture,
  readGlb,
} from "../../../lib/scene/glb-reader.ts";
import { compose, IDENTITY, type Matrix, multiply } from "../../../lib/scene/matrix.ts";
import type { StagedFigure } from "../../../lib/viewer/player.ts";
import { FROM_THE_PLAYER, partsInTheWay } from "./arena.ts";
import { motionOf } from "./motion.ts";
import { createOutfit, type Outfit } from "./outfit.ts";
import { paintsOf } from "./paints.ts";

/** the game's units are centimetres */
const SCALE = 100;
const NO_MOVE = [0, 0, 0];
const NO_TURN = [0, 0, 0, 1];
const NO_SCALE = [1, 1, 1];

/** what is on the stage, whichever files it is from: its light ones (light.ts) or the .glb */
export interface Model extends StagedFigure {
  /** puts a colour on, once its pictures are there */
  wear(colour: string): Promise<unknown>;
  /** makes a colour ready that may be next */
  prepare(colour: string): Promise<unknown>;
  /** the paints that tell some of its colours apart, by their ids */
  paintsOf(colours: string[]): Promise<Map<string, string[]>>;
  /** the animation of that name */
  loadMotion(name: string): Promise<Motion>;
}

/** what the animations with these names are on the page */
export type ClipsOf = (names: string[]) => ClipList;

/** a model from its .glb, with all of it in the page's memory */
export interface WholeModel extends Model {
  file: GlbFile;
  /** what each part is in the file */
  primitives: Map<MeshPart, GltfPrimitive>;
  /** what its parts are made of, for a game whose models come in several colours */
  outfit?: Outfit;
}

/** the model in a .glb */
export async function openModel(bytes: ArrayBuffer, clipsOf: ClipsOf): Promise<WholeModel> {
  const { pictures, ...figure } = readFigure(bytes);
  const images = await imagesOf(figure.file, new Set(pictures.values()));
  const textures = new Map<MeshPart, Texture>();
  for (const [part, picture] of pictures) {
    textures.set(part, { image: images.get(picture) });
  }
  return {
    ...figure,
    textures,
    clips: figure.skeleton ? clipsOf(namesIn(figure)) : NO_CLIPS,
    // it has one colour, which it has on
    wear: async () => {},
    prepare: async () => {},
    paintsOf: async () => new Map(),
    loadMotion: loaderOf(figure),
  };
}

/** the same for a model with surfaces and colours; it comes in `colour` */
export async function openDressed(
  bytes: ArrayBuffer,
  clipsOf: ClipsOf,
  colour: string,
): Promise<WholeModel> {
  const { pictures: _, ...figure } = readFigure(bytes, NO_JOINTS);
  const outfit = createOutfit(figure.file, figure.primitives);
  await outfit.wear(colour);
  const { wear, prepare } = outfit;
  return {
    ...figure,
    outfit,
    isWhole: true,
    textures: new Map(),
    clips: clipsOf(namesIn(figure)),
    wear,
    prepare,
    paintsOf: (colours) => paintsOf({ ...figure, colours }),
    loadMotion: loaderOf(figure),
  };
}

const namesIn = ({ file }: Pick<WholeModel, "file">) =>
  (file.json.animations ?? []).flatMap(({ name }) => name ?? []);

const loaderOf =
  ({ file, skeleton }: Pick<WholeModel, "file" | "skeleton">): Model["loadMotion"] =>
  async (name) => {
    const animation = file.json.animations?.find((one) => one.name === name);
    if (!animation || !skeleton) {
      throw new Error(`no animation ${name}`);
    }
    return motionOf(file, animation, skeleton.joints);
  };

/** the pictures that the parts wear */
async function imagesOf(file: GlbFile, wanted: Set<number>) {
  const images = new Map<number, ImageBitmap | undefined>();
  const work = [...wanted].map(async (image) => {
    images.set(image, await openPicture(file, image));
  });
  await Promise.all(work);
  return images;
}

/** the joints that move the vertices of a mesh */
interface Skin {
  joints: number[];
  /** the accessor with the place of each joint as the mesh was made */
  inverseBindMatrices?: number;
}

/** what a thing without joints has: it hangs on its nodes */
const NO_JOINTS: Skin = { joints: [] };

/** everything of the model but its textures: `pictures` has the number of each part's. A file without joints
 *  is a place to look around in, unless `jointless` says what it has instead */
export function readFigure(bytes: ArrayBuffer, jointless?: Skin) {
  const file = readGlb(bytes);
  const { nodes, meshes, skins = [] } = file.json;
  const [skin = jointless] = skins;
  const parents = parentsOf(nodes);
  const mesh = createMesh();
  const paints = new Map<MeshPart, Paint>();
  const all = new Map<MeshPart, GltfPrimitive>();
  /** the nodes with a mesh that has no joints of its own: a magazine hangs on one of the gun's */
  const hangers = skin ? nodes.flatMap((node, i) => (isHanger(node) ? [i] : [])) : [];

  for (const [index, { primitives }] of meshes.entries()) {
    const places = nodes.flatMap((node, i) => (node.mesh === index ? [i] : []));
    const copies = skin ? undefined : places.map((node) => placeOf(node, nodes, parents));
    const hanger = hangers.indexOf(places[0]);
    const influence = hanger < 0 ? 0 : (skin?.joints.length ?? 0) + hanger;
    for (const primitive of places.length > 0 ? primitives : []) {
      const part = mesh.add(file, primitive, influence);
      part.copies = copies;
      all.set(part, primitive);

      paints.set(part, paintOf(file, primitive));
    }
  }

  const skeleton = skin && skeletonOf(file, nodes, parents, skin, hangers);
  return {
    file,
    bin: {},
    look: skeleton ? bareLook("", "") : { ...bareLook("", ""), hidden: partsInTheWay(file) },
    looks: [],
    mesh: mesh.whole(),
    skeleton,
    /** what each part is in the file */
    primitives: all,
    ...sorted(paints),
    dresses: new Map(),
    states: [],
    outlook: skeleton ? undefined : FROM_THE_PLAYER,
  };
}

type Paint = ReturnType<typeof paintOf>;

/** what League's painter needs to know about a part */
function paintOf(
  { json: { materials = [], textures = [] } }: GlbFile,
  { material }: GltfPrimitive,
) {
  const { pbrMetallicRoughness, alphaMode, alphaCutoff, doubleSided } =
    materials[material ?? -1] ?? {};
  const texture = pbrMetallicRoughness?.baseColorTexture?.index;
  return {
    picture: texture === undefined ? undefined : textures[texture].source,
    cut: alphaMode === "MASK" ? (alphaCutoff ?? 0.5) : undefined,
    isSolid: (alphaMode ?? "OPAQUE") === "OPAQUE",
    isOneSided: !doubleSided,
  };
}

/** the same as that painter takes it: the parts of each kind */
function sorted(paints: Map<MeshPart, Paint>) {
  const parts = [...paints];
  const partsWith = (key: "isSolid" | "isOneSided") =>
    new Set(parts.filter(([, paint]) => paint[key]).map(([part]) => part));
  const valuesOf = (key: "picture" | "cut") =>
    new Map(
      parts.flatMap(([part, { [key]: value }]) => (value === undefined ? [] : [[part, value]])),
    );
  return {
    pictures: valuesOf("picture"),
    cuts: valuesOf("cut"),
    solid: partsWith("isSolid"),
    oneSided: partsWith("isOneSided"),
  };
}

const isHanger = ({ mesh, skin }: GltfNode) => mesh !== undefined && skin === undefined;

/** each node's parent, -1 for one without */
function parentsOf(nodes: GltfNode[]) {
  const parents = nodes.map(() => -1);
  for (const [parent, { children = [] }] of nodes.entries()) {
    for (const child of children) {
      parents[child] = parent;
    }
  }
  return parents;
}

const restOf = ({ translation = NO_MOVE, rotation = NO_TURN, scale = NO_SCALE }: GltfNode) => ({
  translation,
  rotation,
  scale,
});

const TO_UNITS = compose({ translation: NO_MOVE, rotation: NO_TURN, scale: [SCALE, SCALE, SCALE] });

/** where a node is, in the viewer's measures */
function placeOf(node: number, nodes: GltfNode[], parents: number[]): Matrix {
  let place: Matrix = compose(restOf(nodes[node]));
  for (let parent = parents[node]; parent >= 0; parent = parents[parent]) {
    place = multiply(compose(restOf(nodes[parent])), place);
  }
  return multiply(TO_UNITS, place);
}

/** a joint for every node, and one over all of them that brings them to the viewer's measures */
function skeletonOf(
  file: GlbFile,
  nodes: GltfNode[],
  parents: number[],
  skin: Skin,
  hangers: number[],
): Skeleton {
  const { joints: moving, inverseBindMatrices } = skin;
  const matrices =
    inverseBindMatrices === undefined
      ? new Float32Array()
      : (file.numbers(inverseBindMatrices) as Float32Array);
  const top = nodes.length;
  const joints: Joint[] = nodes.map((node, i) => {
    const place = moving.indexOf(i);
    return {
      name: node.name ?? "",
      parent: parents[i] < 0 ? top : parents[i],
      rest: restOf(node),
      inverseBind: place < 0 ? IDENTITY : matrices.slice(place * 16, place * 16 + 16),
    };
  });
  const rest = { translation: NO_MOVE, rotation: NO_TURN, scale: [SCALE, SCALE, SCALE] };
  joints.push({ name: "", parent: -1, rest, inverseBind: IDENTITY });
  return { joints, influences: Uint16Array.from([...moving, ...hangers]) };
}

/** puts the parts of a file together to one mesh; those that share their vertices do so in it too */
function createMesh() {
  const parts: MeshPart[] = [];
  const lists = { indices: [], positions: [], normals: [], uvs: [], influences: [], weights: [] };
  const { indices, positions, normals, uvs, influences, weights } = lists as Record<
    keyof typeof lists,
    ArrayLike<number>[]
  >;
  /** the first vertex of what is in already, by the number of its positions */
  const starts = new Map<number, number>();
  let vertexCount = 0;
  let indexCount = 0;

  function addVertices(file: GlbFile, { attributes }: GltfPrimitive, influence: number) {
    const {
      POSITION = 0,
      NORMAL,
      TEXCOORD_0: texel,
      JOINTS_0: joints,
      WEIGHTS_0: weight,
    } = attributes;
    const known = starts.get(POSITION);
    if (known !== undefined) {
      return known;
    }
    const start = vertexCount;
    starts.set(POSITION, start);
    const places = file.numbers(POSITION);
    const count = places.length / 3;
    vertexCount += count;

    const listOf = (accessor: number | undefined, width: number) =>
      accessor === undefined ? new Float32Array(count * width) : file.numbers(accessor);
    positions.push(places);
    normals.push(listOf(NORMAL, 3));
    uvs.push(listOf(texel, 2));
    // what has no joints follows the one it hangs on
    influences.push(
      joints === undefined ? new Uint16Array(count * 4).fill(influence) : file.numbers(joints),
    );
    weights.push(
      weight === undefined
        ? Float32Array.from({ length: count * 4 }, (_, i) => (i % 4 === 0 ? 1 : 0))
        : file.numbers(weight),
    );
    return start;
  }

  return {
    /** `influence` is what moves a part without joints of its own */
    add(file: GlbFile, primitive: GltfPrimitive, influence: number) {
      const start = addVertices(file, primitive, influence);
      const own = file.numbers(primitive.indices).map((vertex) => vertex + start);
      const part: MeshPart = {
        name: primitive.extras?.part ?? "",
        firstIndex: indexCount,
        indexCount: own.length,
      };
      indices.push(own);
      indexCount += own.length;
      parts.push(part);
      return part;
    },
    whole: (): Mesh => ({
      parts,
      indices: joined(indices, new Uint32Array(indexCount)),
      positions: joined(positions, new Float32Array(vertexCount * 3)),
      normals: joined(normals, new Float32Array(vertexCount * 3)),
      uvs: joined(uvs, new Float32Array(vertexCount * 2)),
      influences: joined(influences, new Uint16Array(vertexCount * 4)),
      weights: joined(weights, new Float32Array(vertexCount * 4)),
    }),
  };
}

function joined<T extends Uint32Array | Float32Array | Uint16Array>(
  lists: ArrayLike<number>[],
  whole: T,
): T {
  let start = 0;
  for (const list of lists) {
    whole.set(list, start);
    start += list.length;
  }
  return whole;
}
