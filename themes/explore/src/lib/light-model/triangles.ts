// The shape of a light model on the graphics card: the vertices that all lists of triangles share, and the lists as
// they come.
import { INPUTS } from "../scene/graphics.ts";
import { type LightModel, type LightShape, VERTEX_BYTES, VERTEX_OFFSETS } from "./protocol.ts";

/** a list of triangles with the vertices, ready to be drawn */
interface List {
  array: WebGLVertexArrayObject;
  buffer: WebGLBuffer;
  type: number;
  /** of an index */
  bytes: number;
}

export type Triangles = ReturnType<typeof createTriangles>;

export function createTriangles(gl: WebGL2RenderingContext, model: LightModel) {
  const hasJoints = model.joints.length > 0;
  const stride = hasJoints ? VERTEX_BYTES.jointed : VERTEX_BYTES.still;
  const lists: List[] = [];
  // room for all of them: the vertices of a longer list go behind those of the shorter ones
  const vertices = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  const { vertices: most } = model.lists[model.lists.length - 1];
  gl.bufferData(gl.ARRAY_BUFFER, most * stride, gl.STATIC_DRAW);

  function setInputs() {
    const { place, outward, spot, normal, joints, weights } = VERTEX_OFFSETS;
    const input = (at: number, size: number, type: number, offset: number) => {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, type, true, stride, offset);
    };
    input(INPUTS.position, 3, gl.UNSIGNED_SHORT, place);
    input(INPUTS.outward, 2, gl.BYTE, outward);
    input(INPUTS.uv, 2, gl.UNSIGNED_SHORT, spot);
    input(INPUTS.normal, 2, gl.SHORT, normal);
    if (hasJoints) {
      gl.enableVertexAttribArray(INPUTS.joints);
      gl.vertexAttribIPointer(INPUTS.joints, 4, gl.UNSIGNED_SHORT, stride, joints);
      input(INPUTS.weights, 4, gl.UNSIGNED_BYTE, weights);
    }
  }

  return {
    /** how many of the lists are there */
    count: () => lists.length,
    /** puts the next list on the card */
    add({ list, vertices: more, indices }: LightShape) {
      const known = list > 0 ? model.lists[list - 1].vertices : 0;
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
      gl.bufferSubData(gl.ARRAY_BUFFER, known * stride, more);

      const array = gl.createVertexArray();
      const buffer = gl.createBuffer();
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      setInputs();
      gl.bindVertexArray(null);
      const type = indices instanceof Uint16Array ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT;
      lists[list] = { array, buffer, type, bytes: indices.BYTES_PER_ELEMENT };
    },
    /** draws some triangles of a list */
    draw(list: number, first: number, count: number) {
      const { array, type, bytes } = lists[list];
      gl.bindVertexArray(array);
      gl.drawElements(gl.TRIANGLES, count, type, first * bytes);
    },
    clear() {
      gl.deleteBuffer(vertices);
      for (const { array, buffer } of lists.splice(0)) {
        gl.deleteVertexArray(array);
        gl.deleteBuffer(buffer);
      }
    },
  };
}
