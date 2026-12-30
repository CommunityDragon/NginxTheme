// Draws a map or a stage from its .glb: what is solid first, then what has holes, then what one sees through.
// No light falls on anything: how bright a place is lies in the vertices, times the picture there.
import { createShader, dropMesh, fitCanvas, type Shader } from "../../../../lib/scene/graphics.ts";
import { ENCODED } from "../../../../lib/scene/srgb.ts";
import type { View } from "../../../../lib/scene/view.ts";
import {
  type Pack,
  PLACE_FLOATS,
  type Slot,
  type Stack,
  VERTEX_BYTES,
  VERTEX_OFFSETS,
} from "../../../../workers/world/protocol.ts";
import { createChooser, type Detail, type Draw } from "./choice.ts";

const ANISOTROPY = 8;
/** the shape of a map goes to the card in pieces of so many bytes: at once, a phone holds all of it twice more */
const PIECE = 4 << 20;
/** a list that the card still reads cannot be written, so each picture takes the next one of a few */
const PLACE_LISTS = 3;

/** the inputs of the shaders: a place in the map has three rows of a matrix */
const PLACES = { position: 0, uv: 2, light: 5, layer: 8, row: 12 };
const ROW_BYTES = 16;

const VERTEX = `
layout(location = ${PLACES.position}) in vec3 position;
layout(location = ${PLACES.uv}) in vec2 uv;
layout(location = ${PLACES.light}) in vec3 light;
layout(location = ${PLACES.layer}) in float layer;
layout(location = ${PLACES.row}) in vec4 rowX;
layout(location = ${PLACES.row + 1}) in vec4 rowY;
layout(location = ${PLACES.row + 2}) in vec4 rowZ;
uniform mat4 view;
out vec2 at;
out vec3 lit;
flat out float picture;
void main() {
  at = uv;
  lit = light;
  picture = layer;
  vec4 place = vec4(position, 1.0);
  gl_Position = view * vec4(dot(rowX, place), dot(rowY, place), dot(rowZ, place), 1.0);
}`;

const FRAGMENT = `
precision highp float;
precision mediump sampler2DArray;
uniform sampler2DArray pictures;
in vec2 at;
in vec3 lit;
flat in float picture;
out vec4 color;
${ENCODED}`;

/** a shader that leaves nothing out is quicker: the card then need not ask it what is in front */
const SOLID = `${FRAGMENT}
void main() {
  color = vec4(encoded(texture(pictures, vec3(at, picture)).rgb * lit), 1.0);
}`;

/** leaves get thinner in the smaller versions of their picture: they are made fuller by as much */
const CUT = `${FRAGMENT}
uniform float cut;
void main() {
  vec4 base = texture(pictures, vec3(at, picture));
  vec2 pixels = fwidth(at) * vec2(textureSize(pictures, 0).xy);
  float smaller = max(0.0, log2(max(pixels.x, pixels.y)));
  if (base.a * (1.0 + smaller * 0.25) < cut) discard;
  color = vec4(encoded(base.rgb * lit), 1.0);
}`;

const CLEAR = `${FRAGMENT}
void main() {
  vec4 base = texture(pictures, vec3(at, picture));
  color = vec4(encoded(base.rgb * lit), base.a);
}`;

/** what is behind the map: two colours that meet at the horizon */
const SKY_VERTEX = `
uniform mat4 view;
out vec3 far;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0;
  gl_Position = vec4(corner, 0.0, 1.0);
  // the rows of the matrix are where the picture's right, up and depth go
  mat4 rows = transpose(view);
  vec3 across = rows[0].xyz / dot(rows[0].xyz, rows[0].xyz);
  vec3 upward = rows[1].xyz / dot(rows[1].xyz, rows[1].xyz);
  far = rows[3].xyz + corner.x * across + corner.y * upward;
}`;

const SKY = `
precision highp float;
uniform vec3 above;
uniform vec3 horizon;
uniform vec3 below;
in vec3 far;
out vec4 color;
void main() {
  float up = normalize(far).y;
  vec3 sky = mix(horizon, above, smoothstep(0.0, 0.7, up));
  color = vec4(mix(sky, below, smoothstep(0.0, 0.5, -up)), 1.0);
}`;

/** the colours behind a map: straight up, at the horizon and straight down, 0 to 1 */
export interface Sky {
  above: number[];
  horizon: number[];
  below: number[];
}

/** a map on the card */
interface Shown {
  /** its vertices as they are drawn once, and as they are drawn in many places */
  alone: WebGLVertexArrayObject;
  together: WebGLVertexArrayObject;
  /** the places that are seen: a list for each of the last pictures */
  places: WebGLBuffer[];
  buffers: WebGLBuffer[];
  choose: ReturnType<typeof createChooser>;
}

/** what is drawn now */
export interface WorldScene extends Detail {
  view: View;
  sky: Sky;
}

export type WorldRenderer = NonNullable<ReturnType<typeof createWorldRenderer>>;

/** undefined for a browser without WebGL 2; `isSmooth` asks for smooth edges */
export function createWorldRenderer(canvas: HTMLCanvasElement, isSmooth: boolean) {
  const context = canvas.getContext("webgl2", {
    antialias: isSmooth,
    alpha: false,
    powerPreference: "high-performance",
  });
  if (!context) {
    return undefined;
  }
  const gl = context;
  const shaders: Record<Draw["lot"]["look"], Shader> = {
    solid: createShader(gl, VERTEX, SOLID),
    cut: createShader(gl, VERTEX, CUT),
    clear: createShader(gl, VERTEX, CLEAR),
  };
  const backdrop = createShader(gl, SKY_VERTEX, SKY);
  const nothing = gl.createVertexArray();
  const filter = gl.getExtension("EXT_texture_filter_anisotropic");
  let world: Shown | undefined;
  let stacks: WebGLTexture[] = [];
  let pictures = 0;

  /** fills the buffer that is bound, piece by piece */
  function fill(target: GLenum, values: Uint8Array | Uint32Array) {
    const bytes = new Uint8Array(values.buffer, values.byteOffset, values.byteLength);
    gl.bufferData(target, bytes.length, gl.STATIC_DRAW);
    for (let start = 0; start < bytes.length; start += PIECE) {
      gl.bufferSubData(target, start, bytes.subarray(start, start + PIECE));
    }
  }

  function uploadPack(pack: Pack): Shown {
    const [vertices, indices] = [gl.createBuffer(), gl.createBuffer()];
    // what stands in one place is drawn without a list of places
    const [alone, together] = [gl.createVertexArray(), gl.createVertexArray()];
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    fill(gl.ARRAY_BUFFER, pack.vertices);

    for (const array of [alone, together]) {
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
      const add = (place: number, size: number, type: number, isShare: boolean, offset: number) => {
        gl.enableVertexAttribArray(place);
        gl.vertexAttribPointer(place, size, type, isShare, VERTEX_BYTES, offset);
      };
      add(PLACES.position, 3, gl.FLOAT, false, VERTEX_OFFSETS.position);
      add(PLACES.uv, 2, gl.FLOAT, false, VERTEX_OFFSETS.uv);
      add(PLACES.light, 3, gl.UNSIGNED_BYTE, true, VERTEX_OFFSETS.light);
      add(PLACES.layer, 1, gl.UNSIGNED_BYTE, false, VERTEX_OFFSETS.light + 3);
    }
    fill(gl.ELEMENT_ARRAY_BUFFER, pack.indices);

    for (const row of [0, 1, 2]) {
      gl.enableVertexAttribArray(PLACES.row + row);
      gl.vertexAttribDivisor(PLACES.row + row, 1);
    }
    gl.bindVertexArray(null);

    const placeBytes = pack.crowds.reduce((sum, crowd) => sum + crowd.places.byteLength, 0);
    const places = Array.from({ length: PLACE_LISTS }, () => {
      const list = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, list);
      gl.bufferData(gl.ARRAY_BUFFER, placeBytes, gl.DYNAMIC_DRAW);
      return list;
    });
    const buffers = [vertices, indices, ...places];
    return { alone, together, places, buffers, choose: createChooser(pack) };
  }

  function createStack({ side, count }: Stack) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
    const levels = Math.log2(side) + 1;
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.SRGB8_ALPHA8, side, side, count);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (filter) {
      const most = gl.getParameter(filter.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
      const sharp = Math.min(ANISOTROPY, most);
      gl.texParameterf(gl.TEXTURE_2D_ARRAY, filter.TEXTURE_MAX_ANISOTROPY_EXT, sharp);
    }
    return texture;
  }

  function clear() {
    if (world) {
      const { alone, together, buffers } = world;
      dropMesh(gl, { vertices: alone, buffers });
      gl.deleteVertexArray(together);
    }
    for (const texture of stacks) {
      gl.deleteTexture(texture);
    }
    world = undefined;
    stacks = [];
  }

  function drawSky({ view: { viewProjection }, sky }: WorldScene) {
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(backdrop.program);
    gl.uniformMatrix4fv(backdrop.uniform("view"), false, viewProjection);
    for (const [name, color] of Object.entries(sky)) {
      gl.uniform3fv(backdrop.uniform(name), color);
    }
    gl.bindVertexArray(nothing);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
  }

  /** where the places of a crowd start in the list */
  function setPlaces(first: number) {
    for (const row of [0, 1, 2]) {
      const offset = first * PLACE_FLOATS * 4 + row * ROW_BYTES;
      gl.vertexAttribPointer(PLACES.row + row, 4, gl.FLOAT, false, PLACE_FLOATS * 4, offset);
    }
  }

  function drawWorld({ alone, together, places, choose }: Shown, scene: WorldScene) {
    const choice = choose(scene.view, scene);
    pictures += 1;
    gl.bindBuffer(gl.ARRAY_BUFFER, places[pictures % PLACE_LISTS]);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, choice.places);
    for (const row of [0, 1, 2]) {
      // the rows of a matrix that changes nothing
      gl.vertexAttrib4fv(
        PLACES.row + row,
        [0, 1, 2, 3].map((k) => (k === row ? 1 : 0)),
      );
    }

    let look: Draw["lot"]["look"] | undefined;
    let stack = -1;
    let cut = -1;
    for (const { lot, firstIndex, indexCount, places: at } of choice.draws) {
      const shader = shaders[lot.look];
      if (look !== lot.look) {
        look = lot.look;
        gl.useProgram(shader.program);
        gl.uniformMatrix4fv(shader.uniform("view"), false, scene.view.viewProjection);
        // what one sees through does not hide what is behind it
        gl.depthMask(look !== "clear");
        if (look === "clear") {
          gl.enable(gl.BLEND);
        }
      }
      if (stack !== lot.stack) {
        stack = lot.stack;
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, stacks[stack]);
      }
      if (look === "cut" && cut !== lot.cut) {
        cut = lot.cut;
        gl.uniform1f(shader.uniform("cut"), cut);
      }
      const start = firstIndex * 4;
      gl.bindVertexArray(at ? together : alone);
      if (at) {
        setPlaces(at.first);
        gl.drawElementsInstanced(gl.TRIANGLES, indexCount, gl.UNSIGNED_INT, start, at.count);
      } else {
        gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_INT, start);
      }
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }

  return {
    /** the shape of a map; its pictures come one by one after it */
    setWorld(pack: Pack, sizes: Stack[]) {
      clear();
      world = uploadPack(pack);
      stacks = sizes.map(createStack);
    },
    setPicture({ stack, layer }: Slot, image: ImageBitmap) {
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, stacks[stack]);
      const { width, height } = image;
      const [target, format, type] = [gl.TEXTURE_2D_ARRAY, gl.RGBA, gl.UNSIGNED_BYTE];
      gl.texSubImage3D(target, 0, 0, 0, layer, width, height, 1, format, type, image);
    },
    /** makes the smaller versions of the pictures, once all of them are there */
    finish() {
      for (const texture of stacks) {
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
        gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      }
    },
    draw(scene: WorldScene) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      drawSky(scene);
      if (world) {
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        drawWorld(world, scene);
      }
    },
    /** fits the canvas to its box; `density` is how many of its pixels are in a CSS pixel */
    resize: (density: number) => fitCanvas(canvas, density),
    clear,
    dispose() {
      clear();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
