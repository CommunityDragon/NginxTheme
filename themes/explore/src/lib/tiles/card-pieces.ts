// The pieces on the graphics card: one long list of vertices cut into pages, a table that says how to read each
// page, and two lists of triangles that take turns. All of it is asked for once, and only what is in it changes.
import { PAGE_VERTICES } from "./choice.ts";
import type { Piece } from "./protocol.ts";
import { FRAMES_WIDE } from "./shaders.ts";

/** a list that the card still reads cannot be written: they take turns */
const INDEX_LISTS = 2;

interface Room {
  /** of PAGE_VERTICES each */
  pages: number;
  /** of one list; there are two */
  triangles: number;
  vertexBytes: number;
}

interface Loaded extends Room {
  vertices: WebGLBuffer;
  /** the vertices with each list of triangles */
  arrays: WebGLVertexArrayObject[];
  lists: WebGLBuffer[];
  frames: WebGLTexture;
}

/** a table for the shaders to look numbers up in */
export function numberTexture(
  gl: WebGL2RenderingContext,
  format: number,
  [width, height]: [number, number],
) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  return texture;
}

/** `setInputs` tells the card what a vertex is made of */
export function createCardPieces(gl: WebGL2RenderingContext, setInputs: (bytes: number) => void) {
  let card: Loaded | undefined;
  /** which list of triangles is drawn */
  let turn = 0;

  function clear() {
    if (!card) {
      return;
    }
    for (const buffer of [card.vertices, ...card.lists]) {
      gl.deleteBuffer(buffer);
    }
    for (const array of card.arrays) {
      gl.deleteVertexArray(array);
    }
    gl.deleteTexture(card.frames);
    card = undefined;
  }

  return {
    /** asks for all the memory */
    open(room: Room) {
      clear();
      const { pages, triangles, vertexBytes } = room;
      const vertices = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
      gl.bufferData(gl.ARRAY_BUFFER, pages * PAGE_VERTICES * vertexBytes, gl.DYNAMIC_DRAW);
      const lists = Array.from({ length: INDEX_LISTS }, () => gl.createBuffer());
      const arrays = lists.map((list) => {
        const array = gl.createVertexArray();
        gl.bindVertexArray(array);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, list);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triangles * 3 * 4, gl.DYNAMIC_DRAW);
        setInputs(vertexBytes);
        return array;
      });
      gl.bindVertexArray(null);
      const size: [number, number] = [FRAMES_WIDE * 2, Math.ceil(pages / FRAMES_WIDE)];
      card = { ...room, vertices, lists, arrays, frames: numberTexture(gl, gl.RGBA32F, size) };
    },
    /** the vertices of a piece go to its pages, and with each page how to read them */
    setPiece({ vertices, frame }: Piece, pages: number[]) {
      if (!card) {
        return;
      }
      const pageBytes = PAGE_VERTICES * card.vertexBytes;
      gl.bindBuffer(gl.ARRAY_BUFFER, card.vertices);
      gl.bindTexture(gl.TEXTURE_2D, card.frames);
      pages.forEach((page, i) => {
        const from = i * pageBytes;
        const size = Math.min(pageBytes, vertices.length - from);
        // a piece with more triangles than vertices has pages only for those
        if (size > 0) {
          gl.bufferSubData(gl.ARRAY_BUFFER, page * pageBytes, vertices, from, size);
          const [x, y] = [(page % FRAMES_WIDE) * 2, Math.floor(page / FRAMES_WIDE)];
          gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, 2, 1, gl.RGBA, gl.FLOAT, frame);
        }
      });
    },
    /** the triangles of the next pictures */
    setTriangles(indices: Uint32Array, count: number) {
      if (card) {
        turn = (turn + 1) % INDEX_LISTS;
        gl.bindVertexArray(null);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, card.lists[turn]);
        gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, indices, 0, count);
      }
    },
    /** what is drawn next is drawn with them */
    bind: () => gl.bindVertexArray(card?.arrays[turn] ?? null),
    frames: () => card?.frames,
    clear,
  };
}
