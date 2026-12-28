// Writes what shows of a map as one .glb file, for Blender and other 3D programs. The light painted for the
// map and the colour of its bushes go into its vertices: glTF has no other place for them. Glows and
// shadows that only change what is behind them are left out, as are skies with a colour laid over them.
import {
  addValues,
  addView,
  type Draft,
  INDEX_DATA,
  type Json,
  METRES,
  newDraft,
  packGlb,
  VERTEX_DATA,
} from "../../../lib/scene/glb-file.ts";
import { colorReader, type Pixels } from "./colors.ts";
import type { MapGeometry, MapMesh } from "./mapgeo.ts";
import { type MapMaterial, NO_OVERLAY } from "./materials.ts";
import { Flag, type Piece } from "./renderer.ts";
import type { Bounds, Light } from "./settings.ts";
import { placeReader, valueReader } from "./vertices.ts";

/** what goes into the file */
export interface MapGlbSource {
  name: string;
  geometry: MapGeometry;
  /** what shows now */
  pieces: Piece[];
  light: Light;
  bounds: Bounds;
  /** the path of the picture with the bushes' colours */
  grass: string | undefined;
  /** a picture's PNG, undefined for a missing one */
  pngOf(path: string): Uint8Array<ArrayBuffer> | undefined;
  /** the pixels of a picture with light or with the bushes' colours */
  pixelsOf(path: string): Pixels | undefined;
}

/** a stain lies this much above the ground, in centimetres: without it the two would flicker */
const DECAL_HEIGHT = 1;
/** glTF's colours grow with the light, those of the game with what the eye sees */
const GAMMA = 2.2;
const UINT16_MAX = 65535;
/** glTF's numbers for how a picture goes on past its edges */
const REPEAT = 10497;
const CLAMP = 33071;

/** whether glTF can say how a piece is drawn */
export const canBeSaved = ({ material: { blend, overlay, picture } }: Piece) =>
  (blend === "solid" || blend === "alpha") && overlay === NO_OVERLAY && picture !== "";

/** the file; at least one of the pieces has to fit in it */
export function writeMapGlb(source: MapGlbSource): Blob {
  const draft = newDraft();
  const looks = createLooks(draft, source);
  const byMesh = new Map<MapMesh, Piece[]>();
  for (const piece of source.pieces.filter(canBeSaved)) {
    byMesh.set(piece.mesh, [...(byMesh.get(piece.mesh) ?? []), piece]);
  }
  const meshes = [...byMesh].map(([mesh, pieces]) => ({
    name: wordOf(pieces[0].name),
    primitives: writeMesh(draft, source, mesh, pieces).map((primitive, i) => ({
      ...primitive,
      material: looks.materialOf(pieces[i]),
    })),
  }));

  const file: Json = {
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [
      { name: source.name, children: meshes.map((_, i) => i + 1) },
      ...meshes.map(({ name }, mesh) => ({ name, mesh })),
    ],
    meshes,
    materials: looks.materials,
  };
  if (looks.images.length > 0) {
    Object.assign(file, {
      images: looks.images,
      textures: looks.textures,
      samplers: SAMPLERS.map(([across, up]) => ({
        magFilter: 9729,
        minFilter: 9987,
        wrapS: across ? REPEAT : CLAMP,
        wrapT: up ? REPEAT : CLAMP,
      })),
    });
  }
  return packGlb(file, draft);
}

/** "Maps/KitPieces/TFT/Materials/Base/Bench_A_MAT" as "Bench_A_MAT" */
const wordOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);

// ---- the materials ----

/** the four ways a picture can go on past its edges */
const SAMPLERS: Piece["repeats"][] = [
  [false, false],
  [true, false],
  [false, true],
  [true, true],
];

/** the materials, pictures and textures of the file, each written when a piece first needs it */
function createLooks(draft: Draft, { pngOf }: MapGlbSource) {
  const materials: Json[] = [];
  const images: Json[] = [];
  const textures: Json[] = [];
  const places = new Map<string, number>();
  /** the place of something in its list, where `add` puts it the first time */
  const once = (key: string, list: Json[], add: () => Json) => {
    const place = places.get(key) ?? list.push(add()) - 1;
    places.set(key, place);
    return place;
  };

  const textureOf = ({ material: { picture }, repeats }: Piece) => {
    const png = pngOf(picture);
    if (!png) {
      return undefined;
    }
    const image = once(picture, images, () => ({
      name: wordOf(picture).replace(/\.\w+$/, ""),
      mimeType: "image/png",
      bufferView: addView(draft, png),
    }));
    const sampler = SAMPLERS.findIndex(([x, y]) => x === repeats[0] && y === repeats[1]);
    return once(`${picture} ${sampler}`, textures, () => ({ source: image, sampler }));
  };

  const materialOf = (piece: Piece) => {
    const { name, material, mesh, repeats } = piece;
    const isTwoSided = mesh.isTwoSided || material.isTwoSided;
    return once(`${name} ${repeats} ${isTwoSided}`, materials, () => {
      const index = textureOf(piece);
      return {
        name: wordOf(name),
        pbrMetallicRoughness: {
          ...(index !== undefined && { baseColorTexture: { index } }),
          baseColorFactor: factorOf(material),
          metallicFactor: 0,
          roughnessFactor: 1,
        },
        ...alphaOf(material),
        doubleSided: isTwoSided,
      };
    });
  };
  return { materials, images, textures, materialOf };
}

function alphaOf({ blend, cut }: MapMaterial): Json {
  if (blend === "alpha") {
    return { alphaMode: "BLEND" };
  }
  return cut > 0 ? { alphaMode: "MASK", alphaCutoff: cut } : { alphaMode: "OPAQUE" };
}

const factorOf = ({ tint }: MapMaterial) => [
  ...tint.slice(0, 3).map(toLinear),
  Math.min(1, tint[3]),
];

/** glTF has nothing brighter than 1 */
const toLinear = (value: number) => Math.min(1, Math.max(0, value)) ** GAMMA;

// ---- the meshes ----

/** a mesh's pieces, which share its vertices. The game is left-handed and glTF is not: x goes the other
 *  way, and with it the corners of the triangles */
function writeMesh(draft: Draft, source: MapGlbSource, mesh: MapMesh, pieces: Piece[]): Json[] {
  const bytes = source.geometry.indexBuffers[mesh.indices];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const runs = pieces.map(({ firstIndex, indexCount }) =>
    Uint16Array.from({ length: indexCount }, (_, i) => view.getUint16((firstIndex + i) * 2, true)),
  );
  // only the vertices these pieces use
  let [first, last] = [UINT16_MAX, 0];
  for (const run of runs) {
    for (const vertex of run) {
      first = Math.min(first, vertex);
      last = Math.max(last, vertex);
    }
  }

  const attributes = writeVertices(draft, source, mesh, pieces, [first, last]);
  return runs.map((run) => {
    const corners = run.map((_, i) => run[i - (i % 3) + (2 - (i % 3))] - first);
    return {
      attributes,
      indices: addValues(draft, corners, { type: "SCALAR", target: INDEX_DATA }),
    };
  });
}

function writeVertices(
  draft: Draft,
  source: MapGlbSource,
  mesh: MapMesh,
  pieces: Piece[],
  [first, last]: [number, number],
): Json {
  const count = last - first + 1;
  const [positions, normals] = [new Float32Array(count * 3), new Float32Array(count * 3)];
  const uvs = new Float32Array(count * 2);
  const colors = new Uint16Array(count * 4).fill(UINT16_MAX);
  const placeOf = placeReader(source.geometry, mesh);
  const uvOf = valueReader(source.geometry, mesh, "uv");
  const facingOf = facingReader(source.geometry, mesh);
  const colorOf = colorReader(source, mesh, pieces);
  const height = (mesh.flags & Flag.decal) !== 0 ? DECAL_HEIGHT : 0;

  for (let i = 0; i < count; i += 1) {
    const [x, y, z] = placeOf?.(first + i) ?? [0, 0, 0];
    positions.set([-x * METRES, (y + height) * METRES, z * METRES], i * 3);
    const facing = facingOf(first + i);
    normals.set([-facing[0], facing[1], facing[2]], i * 3);
    if (uvOf) {
      uvs.set([uvOf(first + i, 0), uvOf(first + i, 1)], i * 2);
    }
    if (colorOf) {
      const color = colorOf(first + i, [x, z], facing);
      colors.set(
        color.map((part) => Math.round(toLinear(part) * UINT16_MAX)),
        i * 4,
      );
    }
  }

  const target = VERTEX_DATA;
  return {
    POSITION: addValues(draft, positions, { type: "VEC3", target, bounds: true }),
    NORMAL: addValues(draft, normals, { type: "VEC3", target }),
    TEXCOORD_0: addValues(draft, uvs, { type: "VEC2", target }),
    ...(colorOf && {
      COLOR_0: addValues(draft, colors, { type: "VEC4", target, normalized: true }),
    }),
  };
}

/** reads where a vertex faces in the world, one long; up for a mesh that does not say */
function facingReader(geometry: MapGeometry, mesh: MapMesh) {
  const read = valueReader(geometry, mesh, "normal");
  const { world } = mesh;
  return (vertex: number) => {
    const [x, y, z] = read ? [read(vertex, 0), read(vertex, 1), read(vertex, 2)] : [0, 1, 0];
    const facing = [0, 1, 2].map((k) => world[k] * x + world[k + 4] * y + world[k + 8] * z);
    const length = Math.hypot(...facing);
    return length > 0 ? facing.map((part) => part / length) : [0, 1, 0];
  };
}
