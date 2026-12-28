// Reads a .mapgeo, the shape of a League map: its vertices, its triangles and the meshes made of them.
// The vertices stay the bytes they are in the file. The graphics card reads them as they lie there, so a
// map of 90 MB is there at once. Places are the game's own, left-handed: the camera mirrors the picture.
//
// Versions 13 to 18 are read: the ones the patches online have. What differs between them is marked.
import { ByteReader, FormatError } from "../../../lib/scene/bytes.ts";
import type { Matrix } from "../../../lib/scene/matrix.ts";

const MAGIC = "OEGM";
/** how the path of a picture starts */
const PICTURES = "ASSETS/";
const [OLDEST, NEWEST] = [13, 18];
/** a vertex layout has room for this many values, used or not */
const LAYOUT_ROOM = 15;

/** how a value is stored: floats of 32 or 16 bits, or a colour's four bytes, blue first */
export type Format = "float2" | "float3" | "half2" | "half4" | "color";

/** the file's numbers for them, and their sizes in bytes */
const FORMATS: Record<number, { format: Format; size: number }> = {
  1: { format: "float2", size: 8 },
  2: { format: "float3", size: 12 },
  4: { format: "color", size: 4 },
  7: { format: "half2", size: 4 },
  8: { format: "half4", size: 8 },
};

/** what a value of a vertex is for; the others a file may have are left out */
export type Use = "position" | "normal" | "color" | "uv" | "lightUv";

const USES: Record<number, Use> = {
  0: "position",
  2: "normal",
  4: "color",
  7: "uv",
  14: "lightUv",
};

/** where one value of a mesh's vertices is */
export interface VertexInput {
  use: Use;
  format: Format;
  /** the vertex buffer it is in */
  buffer: number;
  offset: number;
  stride: number;
}

/** some triangles in one material */
export interface MapDraw {
  material: string;
  firstIndex: number;
  indexCount: number;
}

/** a picture laid over a mesh: which, and where it goes (scale, then shift) */
export interface Cover {
  file: string;
  scale: number[];
  shift: number[];
}

export interface MapMesh {
  inputs: VertexInput[];
  /** the index buffer its triangles are in */
  indices: number;
  draws: MapDraw[];
  /** the box around it in the world: its lowest and its highest corner */
  low: number[];
  high: number[];
  world: Matrix;
  /** the layers it is in, a bit each: on Summoner's Rift what each dragon makes of the map */
  layers: number;
  /** what it does when the layer changes (layers.ts) */
  change: number;
  /** the hash of what else decides whether it shows (layers.ts), 0 for nothing */
  rule: number;
  /** the graphics settings it shows with, a bit each */
  quality: number;
  /** a bit each: see the names in renderer.ts */
  flags: number;
  isTwoSided: boolean;
  /** the light and shadow painted for this mesh, undefined for one without */
  light: Cover | undefined;
}

/** a map as its file has it */
export interface MapGeometry {
  vertexBuffers: Uint8Array[];
  /** 16 bits an index */
  indexBuffers: Uint8Array[];
  meshes: MapMesh[];
}

/** a value's place in a vertex */
interface LayoutValue {
  use: Use | undefined;
  format: Format;
  offset: number;
}

/** the values of a vertex, one after another */
interface Layout {
  values: LayoutValue[];
  stride: number;
}

/** throws a FormatError for anything but a map this code knows */
export function parseMapGeometry(buffer: ArrayBuffer): MapGeometry {
  const reader = new MapReader(buffer);
  if (reader.text(4) !== MAGIC) {
    throw new FormatError("not a .mapgeo");
  }
  const version = reader.uint32();
  if (version < OLDEST || version > NEWEST) {
    throw new FormatError(`.mapgeo version ${version}`);
  }

  // the shaders' names for the pictures painted for a map
  if (version >= 17) {
    reader.list(() => [reader.int32(), reader.string()]);
  } else {
    reader.string();
    reader.string();
  }
  const layouts = reader.list(() => readLayout(reader));
  const vertexBuffers = reader.list(() => reader.buffer());
  const indexBuffers = reader.list(() => reader.buffer());
  const meshes = reader.list(() => readMesh(reader, version, layouts));
  // the rest of the file is for finding the ground under a champion
  return { vertexBuffers, indexBuffers, meshes };
}

class MapReader extends ByteReader {
  /** a count and that many of something */
  list<Item>(read: () => Item): Item[] {
    const count = this.uint32();
    if (count > this.view.byteLength) {
      throw new FormatError(`a list of ${count}`);
    }
    return Array.from({ length: count }, read);
  }

  string() {
    const size = this.uint32();
    if (size > this.view.byteLength - this.at) {
      throw new FormatError(`a text of ${size}`);
    }
    return this.text(size);
  }

  floats(count: number) {
    return Array.from({ length: count }, () => this.float32());
  }

  /** the layers it is used in, its size and its bytes */
  buffer() {
    this.at += 1;
    const size = this.uint32();
    const bytes = new Uint8Array(this.view.buffer, this.at, size);
    this.at += size;
    return bytes;
  }

  cover(): Cover {
    return { file: this.string(), scale: this.floats(2), shift: this.floats(2) };
  }

  /** whether a cover can start here: with no picture, or with the path of one */
  isAtCover() {
    const start = this.at;
    const size = this.uint32();
    const isCover = size === 0 || this.text(PICTURES.length) === PICTURES;
    this.at = start;
    return isCover;
  }
}

function readLayout(reader: MapReader): Layout {
  // how the buffer is used
  reader.uint32();
  const count = reader.uint32();
  const pairs = Array.from({ length: LAYOUT_ROOM }, () => [reader.uint32(), reader.uint32()]);
  let stride = 0;
  const values = pairs.slice(0, count).map(([use, number]): LayoutValue => {
    const known = FORMATS[number];
    if (!known) {
      throw new FormatError(`a vertex value of format ${number}`);
    }
    const offset = stride;
    stride += known.size;
    return { use: USES[use], format: known.format, offset };
  });
  return { values, stride };
}

function readMesh(reader: MapReader, version: number, layouts: Layout[]): MapMesh {
  // how many vertices
  reader.uint32();
  const bufferCount = reader.uint32();
  const firstLayout = reader.uint32();
  const inputs = Array.from({ length: bufferCount }, (_, i) => {
    const buffer = reader.uint32();
    const { values, stride } = layouts[firstLayout + i];
    return values.flatMap(({ use, format, offset }) =>
      use ? [{ use, format, offset, stride, buffer }] : [],
    );
  }).flat();
  // how many indices: the draws say it too
  reader.uint32();
  const indices = reader.uint32();
  const layers = reader.uint8();
  if (version >= 18) {
    // a name of its own, for a few meshes a script moves
    reader.uint32();
  }
  const rule = version >= 15 ? reader.uint32() : 0;

  const draws = reader.list(() => readDraw(reader));
  const isTwoSided = reader.uint8() !== 0;
  const low = reader.vector();
  const high = reader.vector();
  const world = Float32Array.from(reader.floats(16));
  const quality = reader.uint8();
  const change = version >= 14 ? reader.uint8() : 0;
  const flags = version >= 16 ? reader.uint16() : reader.uint8();

  const light = reader.cover();
  // the carousel of TFT's set 16 has a mesh that stops here, the only one in all maps
  if (light.file || reader.isAtCover()) {
    skipOtherCovers(reader, version);
  }
  return {
    inputs,
    indices,
    draws,
    low,
    high,
    world,
    layers,
    change,
    rule,
    quality,
    flags,
    isTwoSided,
    light: light.file ? light : undefined,
  };
}

function skipOtherCovers(reader: MapReader, version: number) {
  // light that does not change with the time of day
  reader.cover();
  if (version >= 17) {
    // pictures of its own instead of its material's, and where they go
    reader.list(() => [reader.uint32(), reader.string()]);
    reader.floats(4);
  } else {
    reader.cover();
  }
}

function readDraw(reader: MapReader): MapDraw {
  // the material's hash
  reader.uint32();
  const material = reader.string();
  const [firstIndex, indexCount] = [reader.uint32(), reader.uint32()];
  // its lowest and highest vertex
  reader.uint32();
  reader.uint32();
  return { material, firstIndex, indexCount };
}
