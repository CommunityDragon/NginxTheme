// The WebGL pieces the 3D views share: shaders, the inputs of a mesh, textures.
import { smallerFilter } from "./card.ts";

/** where each input of the shaders comes in: the same place in every shader, so a mesh put on the card
 *  once can be drawn with any of them */
export const INPUTS = {
  position: 0,
  corner: 0,
  normal: 1,
  uv: 2,
  joints: 3,
  weights: 4,
  shade: 5,
  stillUv: 6,
  multUv: 7,
  spot: 8,
  swatch: 9,
  tint: 10,
  outward: 11,
};

/** a shader program and its uniforms by name */
export interface Shader {
  program: WebGLProgram;
  uniform(name: string): WebGLUniformLocation | null;
}

export function createShader(gl: WebGL2RenderingContext, vertex: string, fragment: string): Shader {
  const program = gl.createProgram();
  const add = (type: number, source: string) => {
    const shader = gl.createShader(type) as WebGLShader;
    gl.shaderSource(shader, `#version 300 es\n${source}`);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  };
  const shaders = [add(gl.VERTEX_SHADER, vertex), add(gl.FRAGMENT_SHADER, fragment)];
  for (const [name, place] of Object.entries(INPUTS)) {
    gl.bindAttribLocation(program, place, name);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    const logs = shaders.map((shader) => gl.getShaderInfoLog(shader)).join("\n");
    throw new Error(`${gl.getProgramInfoLog(program)}\n${logs}`);
  }

  const known = new Map<string, WebGLUniformLocation | null>();
  return {
    program,
    uniform(name) {
      let place = known.get(name);
      if (place === undefined) {
        place = gl.getUniformLocation(program, name);
        known.set(name, place);
      }
      return place;
    },
  };
}

/** a mesh on the graphics card */
export interface MeshBuffers {
  vertices: WebGLVertexArrayObject;
  buffers: WebGLBuffer[];
}

/** collects the inputs of one mesh */
export function createVertices(gl: WebGL2RenderingContext) {
  const vertices = gl.createVertexArray();
  const buffers: WebGLBuffer[] = [];
  gl.bindVertexArray(vertices);
  const upload = (
    target: number,
    values: Float32Array | Uint32Array | Uint16Array | Uint8Array,
  ) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(target, buffer);
    gl.bufferData(target, values, gl.STATIC_DRAW);
    buffers.push(buffer);
  };

  return {
    upload,
    floats(place: number, values: Float32Array, size: number) {
      upload(gl.ARRAY_BUFFER, values);
      gl.enableVertexAttribArray(place);
      gl.vertexAttribPointer(place, size, gl.FLOAT, false, 0, 0);
    },
    done(): MeshBuffers {
      gl.bindVertexArray(null);
      return { vertices, buffers };
    },
  };
}

/** Makes room for so many more indices after those that a mesh has, which must have been put there last: says where the
 *  room begins */
export function growIndices(gl: WebGL2RenderingContext, mesh: MeshBuffers, more: number) {
  const old = mesh.buffers.pop() as WebGLBuffer;
  const grown = gl.createBuffer();
  gl.bindVertexArray(mesh.vertices);
  const size: number = gl.getBufferParameter(gl.ELEMENT_ARRAY_BUFFER, gl.BUFFER_SIZE);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, grown);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, size + more * 4, gl.STATIC_DRAW);
  gl.bindBuffer(gl.COPY_READ_BUFFER, old);
  gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.ELEMENT_ARRAY_BUFFER, 0, 0, size);
  gl.bindBuffer(gl.COPY_READ_BUFFER, null);
  gl.bindVertexArray(null);
  gl.deleteBuffer(old);
  mesh.buffers.push(grown);
  return size / 4;
}

export function dropMesh(gl: WebGL2RenderingContext, { vertices, buffers }: MeshBuffers) {
  gl.deleteVertexArray(vertices);
  for (const buffer of buffers) {
    gl.deleteBuffer(buffer);
  }
}

/** one pixel, for a texture that is missing or still loading */
export function colorTexture(gl: WebGL2RenderingContext, color: number[]) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  const pixel = Uint8Array.from(color);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  return texture;
}

export function imageTexture(gl: WebGL2RenderingContext, image: ImageBitmap) {
  const texture = gl.createTexture();
  fillTexture(gl, texture, image);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, smallerFilter(gl));
  return texture;
}

/** puts a picture in a texture, also in one that had another before */
export function fillTexture(gl: WebGL2RenderingContext, texture: WebGLTexture, image: ImageBitmap) {
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
}

/** fits a canvas to its box, with so many of its pixels in a CSS pixel; how wide it is for its height */
export function fitCanvas(canvas: HTMLCanvasElement, density: number) {
  const width = Math.max(1, Math.round(canvas.clientWidth * density));
  const height = Math.max(1, Math.round(canvas.clientHeight * density));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  return width / height;
}
