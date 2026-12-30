// Draws a map from its tiles with WebGL 2. All memory on the card is asked for when a map opens: one long list
// of vertices, stacks of pictures, and two lists of triangles that take turns. While one moves about, only what
// is in them changes.
import { createShader, fitCanvas } from "../../../../lib/scene/graphics.ts";
import type { Matrix } from "../../../../lib/scene/matrix.ts";
import {
  type BlockKind,
  LOOKS,
  type PictureTable,
  type Piece,
  SMALLEST_SIDE,
  TAIL_SIDE,
  type Tail,
  VERTEX_BYTES,
  VERTEX_OFFSETS,
} from "../../../../workers/tiles/protocol.ts";
import { PAGE_VERTICES } from "./choice.ts";
import type { Plan } from "./plan.ts";
import {
  ATTRIBUTES,
  FRAMES_WIDE,
  PICTURES_WIDE,
  SKY_FRAGMENT,
  SKY_VERTEX,
  TILE_FRAGMENTS,
  TILE_VERTEX,
} from "./shaders.ts";
import type { Stack } from "./stacks.ts";

/** the colours behind a map: straight up, at the horizon and straight down, 0 to 1 */
export interface Sky {
  above: number[];
  horizon: number[];
  below: number[];
}

/** what a map gets of the card */
export interface Room {
  /** of PAGE_VERTICES each */
  pages: number;
  /** of one list; there are two */
  triangles: number;
  stacks: Stack[];
}

const PAGE_BYTES = PAGE_VERTICES * VERTEX_BYTES;
/** a list that the card still reads cannot be written: they take turns */
const INDEX_LISTS = 2;
/** what stands at a slant is sharper with it; it costs a machine without a card too much */
const ANISOTROPY = 8;
/** the texture units */
const UNITS = { stack: 0, frames: 1, pictures: 2 };
/** the names of programs that draw without a graphics card */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/** a map on the card */
interface Loaded {
  vertices: WebGLBuffer;
  /** the vertices with each list of triangles */
  arrays: WebGLVertexArrayObject[];
  lists: WebGLBuffer[];
  frames: WebGLTexture;
  pictures: WebGLTexture;
  /** the stacks, then the tails */
  textures: WebGLTexture[];
  stacks: Stack[];
  /** for each picture its layer and how much alpha it needs, two numbers each */
  wear: Uint16Array;
}

export type TileRenderer = NonNullable<ReturnType<typeof createTileRenderer>>;

/** Smooth edges cost a picture that is kept four times. A computer with a graphics card has room for that; when
 *  the first try finds none, the second one does without. */
function contextOf(canvas: HTMLCanvasElement, isSmooth: boolean) {
  const wanted = { alpha: false, powerPreference: "high-performance" } as const;
  const smooth = isSmooth
    ? canvas.getContext("webgl2", {
        ...wanted,
        antialias: true,
        failIfMajorPerformanceCaveat: true,
      })
    : undefined;
  return smooth ?? canvas.getContext("webgl2", { ...wanted, antialias: false });
}

/** undefined for a browser without WebGL 2; `isSmooth` asks for smooth edges */
export function createTileRenderer(canvas: HTMLCanvasElement, isSmooth: boolean) {
  const context = contextOf(canvas, isSmooth);
  if (!context) {
    return undefined;
  }
  const gl = context;
  const shaders = LOOKS.map((look) => createShader(gl, TILE_VERTEX, TILE_FRAGMENTS[look]));
  const backdrop = createShader(gl, SKY_VERTEX, SKY_FRAGMENT);
  const nothing = gl.createVertexArray();
  const blocks = blocksOf(gl);
  const isSoftware = SOFTWARE.test(cardName(gl));
  let map: Loaded | undefined;
  /** which list of triangles is drawn */
  let turn = 0;
  /** the part of the canvas that is drawn, from its lower left corner */
  let wide = 0;
  let high = 0;
  setUp();

  function setUp() {
    for (const shader of shaders) {
      gl.useProgram(shader.program);
      gl.uniform1i(shader.uniform("stack"), UNITS.stack);
      gl.uniform1i(shader.uniform("frames"), UNITS.frames);
      gl.uniform1i(shader.uniform("pictures"), UNITS.pictures);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.SCISSOR_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  // ---- memory ----

  /** asks for all the memory that a map gets */
  function open({ pages, triangles, stacks }: Room, { sides, cuts }: PictureTable) {
    clear();
    const vertices = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    gl.bufferData(gl.ARRAY_BUFFER, pages * PAGE_BYTES, gl.DYNAMIC_DRAW);
    const lists = Array.from({ length: INDEX_LISTS }, () => gl.createBuffer());
    const arrays = lists.map((list) => {
      const array = gl.createVertexArray();
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, list);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triangles * 3 * 4, gl.DYNAMIC_DRAW);
      setInputs();
      return array;
    });
    gl.bindVertexArray(null);

    const wear = new Uint16Array(Math.ceil((sides.length + 1) / PICTURES_WIDE) * PICTURES_WIDE * 2);
    cuts.forEach((cut, picture) => {
      wear[picture * 2 + 1] = cut;
    });
    map = {
      vertices,
      arrays,
      lists,
      frames: numberTexture(gl.RGBA32F, FRAMES_WIDE * 2, Math.ceil(pages / FRAMES_WIDE)),
      pictures: numberTexture(gl.RG16UI, PICTURES_WIDE, wear.length / PICTURES_WIDE / 2),
      textures: stacks.map(({ side, hasAlpha, count }) => stackTexture(side, hasAlpha, count)),
      stacks,
      wear,
    };
  }

  /** what a vertex is made of */
  function setInputs() {
    for (const input of Object.values(ATTRIBUTES)) {
      gl.enableVertexAttribArray(input);
    }
    // whole numbers: some cards would keep a second list for them as fractions
    const { place, uv: onPicture, light } = ATTRIBUTES;
    const offsets = VERTEX_OFFSETS;
    gl.vertexAttribIPointer(place, 4, gl.UNSIGNED_SHORT, VERTEX_BYTES, offsets.place);
    gl.vertexAttribPointer(onPicture, 2, gl.UNSIGNED_SHORT, true, VERTEX_BYTES, offsets.uv);
    gl.vertexAttribPointer(light, 4, gl.UNSIGNED_BYTE, true, VERTEX_BYTES, offsets.light);
  }

  /** a table for the shaders to look numbers up in */
  function numberTexture(format: number, width: number, height: number) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return texture;
  }

  function stackTexture(side: number, hasAlpha: boolean, count: number) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
    const levels = Math.log2(side / SMALLEST_SIDE) + 1;
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, formatOf(hasAlpha), side, side, count);
    // between two sizes of a picture a card mixes both, which is twice the work
    const smaller = isSoftware ? gl.LINEAR_MIPMAP_NEAREST : gl.LINEAR_MIPMAP_LINEAR;
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, smaller);
    const filter = isSoftware ? null : gl.getExtension("EXT_texture_filter_anisotropic");
    if (filter && side > TAIL_SIDE) {
      const most = gl.getParameter(filter.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
      const sharp = Math.min(ANISOTROPY, most);
      gl.texParameterf(gl.TEXTURE_2D_ARRAY, filter.TEXTURE_MAX_ANISOTROPY_EXT, sharp);
    }
    return texture;
  }

  function formatOf(hasAlpha: boolean) {
    const { kind, solid, clear: withAlpha } = blocks;
    return kind !== "plain" && hasAlpha ? withAlpha : solid;
  }

  function clear() {
    if (!map) {
      return;
    }
    const { vertices, lists, arrays, frames, pictures, textures } = map;
    for (const buffer of [vertices, ...lists]) {
      gl.deleteBuffer(buffer);
    }
    for (const array of arrays) {
      gl.deleteVertexArray(array);
    }
    for (const texture of [frames, pictures, ...textures]) {
      gl.deleteTexture(texture);
    }
    map = undefined;
  }

  // ---- filling it ----

  /** some layers of a texture, `levels` from the largest down */
  function fillLayers(
    texture: WebGLTexture,
    { side, hasAlpha, layer, count }: Stack & { layer: number },
    levels: Uint8Array[],
  ) {
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
    const target = gl.TEXTURE_2D_ARRAY;
    levels.forEach((bytes, level) => {
      const size = side >> level;
      if (blocks.kind === "plain") {
        const [format, type] = [gl.RGBA, gl.UNSIGNED_BYTE];
        gl.texSubImage3D(target, level, 0, 0, layer, size, size, count, format, type, bytes);
      } else {
        const format = formatOf(hasAlpha);
        gl.compressedTexSubImage3D(target, level, 0, 0, layer, size, size, count, format, bytes);
      }
    });
  }

  /** the vertices of a piece go to its pages, and with each page how to read them */
  function setPiece({ vertices, frame }: Piece, pages: number[]) {
    if (!map) {
      return;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, map.vertices);
    gl.bindTexture(gl.TEXTURE_2D, map.frames);
    pages.forEach((page, i) => {
      const from = i * PAGE_BYTES;
      const size = Math.min(PAGE_BYTES, vertices.length - from);
      if (size <= 0) {
        // a piece with more triangles than vertices has pages only for those
        return;
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, page * PAGE_BYTES, vertices, from, size);
      const [x, y] = [(page % FRAMES_WIDE) * 2, Math.floor(page / FRAMES_WIDE)];
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, 2, 1, gl.RGBA, gl.FLOAT, frame);
    });
  }

  function setPlan(plan: Plan, layers: Uint16Array) {
    if (!map) {
      return;
    }
    turn = (turn + 1) % INDEX_LISTS;
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, map.lists[turn]);
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, plan.indices, 0, plan.total());

    const { wear } = map;
    for (let picture = 0; picture < layers.length; picture += 1) {
      wear[picture * 2] = layers[picture];
    }
    const height = wear.length / PICTURES_WIDE / 2;
    const [format, type] = [gl.RG_INTEGER, gl.UNSIGNED_SHORT];
    gl.bindTexture(gl.TEXTURE_2D, map.pictures);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, PICTURES_WIDE, height, format, type, wear);
  }

  // ---- drawing ----

  function drawLook(look: number, { textures }: Loaded, plan: Plan, matrix: Matrix) {
    const shader = shaders[look];
    let isReady = false;
    textures.forEach((texture, i) => {
      const count = plan.countOf(look, i);
      if (count === 0) {
        return;
      }
      if (!isReady) {
        gl.useProgram(shader.program);
        gl.uniformMatrix4fv(shader.uniform("view"), false, matrix);
        isReady = true;
      }
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, plan.startOf(look, i) * 4);
    });
  }

  /** only where nothing is in front of it */
  function drawSky(matrix: Matrix, sky: Sky) {
    gl.useProgram(backdrop.program);
    gl.uniformMatrix4fv(backdrop.uniform("view"), false, matrix);
    gl.uniform3fv(backdrop.uniform("above"), sky.above);
    gl.uniform3fv(backdrop.uniform("horizon"), sky.horizon);
    gl.uniform3fv(backdrop.uniform("below"), sky.below);
    gl.bindVertexArray(nothing);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  return {
    blocks: blocks.kind,
    isSoftware,
    /** a picture takes four bytes for each pixel, however small it is in the file: a processor unpacks it to draw */
    isUnpacked: isSoftware || blocks.kind === "plain",
    /** the most pictures in a stack */
    layers: gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS) as number,
    open,
    addTails(tails: Tail[]) {
      for (const { hasAlpha, pictures, levels } of tails) {
        const count = pictures.length;
        const texture = stackTexture(TAIL_SIDE, hasAlpha, count);
        fillLayers(texture, { side: TAIL_SIDE, hasAlpha, count, layer: 0 }, levels);
        map?.textures.push(texture);
      }
    },
    setPiece,
    setPicture(texture: number, layer: number, levels: Uint8Array[]) {
      if (map) {
        fillLayers(map.textures[texture], { ...map.stacks[texture], count: 1, layer }, levels);
      }
    },
    setPlan,
    /** without a plan there is only the sky */
    draw(plan: Plan | undefined, matrix: Matrix, sky: Sky) {
      gl.viewport(0, 0, wide, high);
      gl.scissor(0, 0, wide, high);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (map && plan) {
        gl.activeTexture(gl.TEXTURE0 + UNITS.frames);
        gl.bindTexture(gl.TEXTURE_2D, map.frames);
        gl.activeTexture(gl.TEXTURE0 + UNITS.pictures);
        gl.bindTexture(gl.TEXTURE_2D, map.pictures);
        gl.activeTexture(gl.TEXTURE0 + UNITS.stack);
        gl.bindVertexArray(map.arrays[turn]);
        drawLook(LOOKS.indexOf("solid"), map, plan, matrix);
        drawLook(LOOKS.indexOf("cut"), map, plan, matrix);
      }
      drawSky(matrix, sky);

      if (map && plan) {
        // what one sees through does not hide what is behind it
        gl.enable(gl.BLEND);
        gl.depthMask(false);
        gl.bindVertexArray(map.arrays[turn]);
        drawLook(LOOKS.indexOf("clear"), map, plan, matrix);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
      gl.bindVertexArray(null);
    },
    /** Makes the picture so many pixels large for a CSS pixel; it is never going to be more than `most`. Says how
     *  many it is high, and whether that is another size now: then it has to be drawn. The canvas itself always has
     *  room for `most`, and a smaller picture is drawn into its corner and shown larger: for a canvas of another
     *  size a page has to wait until the card has drawn all that it was given before. */
    resize(density: number, most: number) {
      const [lastWide, lastHigh, lastCanvas] = [wide, high, canvas.width * canvas.height];
      fitCanvas(canvas, most);
      const { width, height } = canvas;
      wide = Math.max(2, Math.round((width * density) / most));
      high = Math.max(2, Math.round((height * density) / most));

      const isNew = wide !== lastWide || high !== lastHigh || width * height !== lastCanvas;
      if (isNew) {
        // the last pixel stays out of sight: it would be mixed with what is beside it
        const isWhole = wide === width && high === height;
        const scale = `scale(${width / (wide - 1)}, ${height / (high - 1)})`;
        canvas.style.transform = isWhole ? "" : scale;
      }
      return { height: high, isNew };
    },
    clear,
    dispose() {
      clear();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

/** the blocks that a card reads, and what it calls them */
function blocksOf(gl: WebGL2RenderingContext): { kind: BlockKind; solid: number; clear: number } {
  const computers = gl.getExtension("WEBGL_compressed_texture_s3tc");
  if (computers) {
    const { COMPRESSED_RGB_S3TC_DXT1_EXT: solid, COMPRESSED_RGBA_S3TC_DXT5_EXT: clear } = computers;
    return { kind: "bc", solid, clear };
  }
  const phones = gl.getExtension("WEBGL_compressed_texture_etc");
  if (phones) {
    const { COMPRESSED_RGB8_ETC2: solid, COMPRESSED_RGBA8_ETC2_EAC: clear } = phones;
    return { kind: "etc", solid, clear };
  }
  return { kind: "plain", solid: gl.RGBA8, clear: gl.RGBA8 };
}

function cardName(gl: WebGL2RenderingContext) {
  const details = gl.getExtension("WEBGL_debug_renderer_info");
  return String(gl.getParameter(details ? details.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
}
