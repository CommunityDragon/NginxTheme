// Draws a map from its tiles with WebGL 2. All memory on the card is asked for when a map opens: one long list
// of vertices, stacks of pictures, and two lists of triangles that take turns. While one moves about, only what
// is in them changes.
import { isSoftware, openCard } from "../scene/card.ts";
import { createCorner } from "../scene/corner.ts";
import { createShader } from "../scene/graphics.ts";
import type { Matrix } from "../scene/matrix.ts";
import { createCardPictures } from "./card-pictures.ts";
import { PAGE_VERTICES } from "./choice.ts";
import { createPlan, type Plan } from "./plan.ts";
import {
  LOOKS,
  type PictureTable,
  type Piece,
  type Tree,
  VERTEX_BYTES,
  VERTEX_OFFSETS,
} from "./protocol.ts";
import {
  ATTRIBUTES,
  FRAMES_WIDE,
  PICTURES_WIDE,
  SKY_FRAGMENT,
  SKY_VERTEX,
  TILE_FRAGMENTS,
  TILE_VERTEX,
} from "./shaders.ts";
import type { Shelf } from "./shelf.ts";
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
/** the texture units */
const UNITS = { stack: 0, frames: 1, pictures: 2 };

/** a map on the card */
interface Loaded {
  vertices: WebGLBuffer;
  /** the vertices with each list of triangles */
  arrays: WebGLVertexArrayObject[];
  lists: WebGLBuffer[];
  frames: WebGLTexture;
  pictures: WebGLTexture;
  /** for each picture its layer and how much alpha it needs, two numbers each */
  wear: Uint16Array;
}

export type TileRenderer = NonNullable<ReturnType<typeof createTileRenderer>>;

/** what the canvas of a map is like */
export interface CanvasLook {
  /** edges are drawn smooth */
  isSmooth: boolean;
  /** what the page has behind the canvas shows where there is nothing of the map */
  isClear?: boolean;
}

/** undefined for a browser without WebGL 2 */
export function createTileRenderer(
  canvas: HTMLCanvasElement,
  { isSmooth, isClear = false }: CanvasLook,
) {
  const context = openCard(canvas, {
    alpha: isClear,
    antialias: isSmooth,
    powerPreference: "high-performance",
  });
  if (!context) {
    return undefined;
  }
  const gl = context;
  const shaders = LOOKS.map((look) => createShader(gl, TILE_VERTEX, TILE_FRAGMENTS[look]));
  const backdrop = createShader(gl, SKY_VERTEX, SKY_FRAGMENT);
  const nothing = gl.createVertexArray();
  const stacked = createCardPictures(gl);
  let map: Loaded | undefined;
  /** which list of triangles is drawn */
  let turn = 0;
  const corner = createCorner(canvas);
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
    stacked.open(stacks);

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

  function clear() {
    if (!map) {
      return;
    }
    const { vertices, lists, arrays, frames, pictures } = map;
    for (const buffer of [vertices, ...lists]) {
      gl.deleteBuffer(buffer);
    }
    for (const array of arrays) {
      gl.deleteVertexArray(array);
    }
    gl.deleteTexture(frames);
    gl.deleteTexture(pictures);
    stacked.clear();
    map = undefined;
  }

  // ---- filling it ----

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

  function drawLook(look: number, plan: Plan, matrix: Matrix) {
    const shader = shaders[look];
    let isReady = false;
    stacked.textures().forEach((texture, i) => {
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
    blocks: stacked.blocks,
    isSoftware: isSoftware(gl),
    isUnpacked: stacked.isUnpacked,
    layers: stacked.layers,
    open,
    addTails: stacked.addTails,
    setPiece,
    setPicture: stacked.set,
    createPlan: (shelf: Shelf, triangles: number, _: Tree, textures: number) =>
      createPlan(shelf, triangles, textures),
    setPlan,
    /** without a plan there is only the sky */
    draw(plan: Plan | undefined, matrix: Matrix, sky: Sky) {
      gl.viewport(0, 0, corner.wide(), corner.high());
      gl.scissor(0, 0, corner.wide(), corner.high());
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (map && plan) {
        gl.activeTexture(gl.TEXTURE0 + UNITS.frames);
        gl.bindTexture(gl.TEXTURE_2D, map.frames);
        gl.activeTexture(gl.TEXTURE0 + UNITS.pictures);
        gl.bindTexture(gl.TEXTURE_2D, map.pictures);
        gl.activeTexture(gl.TEXTURE0 + UNITS.stack);
        gl.bindVertexArray(map.arrays[turn]);
        drawLook(LOOKS.indexOf("solid"), plan, matrix);
        drawLook(LOOKS.indexOf("cut"), plan, matrix);
      }
      if (!isClear) {
        drawSky(matrix, sky);
      }

      if (map && plan) {
        // what one sees through does not hide what is behind it
        gl.enable(gl.BLEND);
        gl.depthMask(false);
        gl.bindVertexArray(map.arrays[turn]);
        drawLook(LOOKS.indexOf("clear"), plan, matrix);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
      gl.bindVertexArray(null);
    },
    /** makes the picture so many pixels large for a CSS pixel (corner.ts); how many it is high, and whether that is
     *  another size now */
    resize(density: number, most: number) {
      const isNew = corner.resize(density, most);
      return { height: corner.high(), isNew };
    },
    clear,
    dispose() {
      clear();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
