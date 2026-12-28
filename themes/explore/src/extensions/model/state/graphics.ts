// The WebGL pieces the model (renderer.ts) and the effects (effects/painter.ts) share: shaders, a mesh
// with its joints on the graphics card, textures.
import { jointsOf } from "./glb.ts";
import type { Skeleton } from "./skl.ts";
import type { Mesh } from "./skn.ts";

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
};

/** the floor effects do not shine through is this far under the feet, as many of them lie flat on the
 *  ground */
export const FLOOR_HEIGHT = -4;

/** the shader code that moves a vertex along with its joints. Their matrices are in a texture, as some
 *  skeletons have more joints than a shader may have plain inputs */
export const SKINNING = `
in uvec4 joints;
in vec4 weights;
uniform highp sampler2D pose;
mat4 joint(uint i) {
  int row = int(i);
  return mat4(
    texelFetch(pose, ivec2(0, row), 0), texelFetch(pose, ivec2(1, row), 0),
    texelFetch(pose, ivec2(2, row), 0), texelFetch(pose, ivec2(3, row), 0));
}
mat4 skinning() {
  return joint(joints.x) * weights.x + joint(joints.y) * weights.y
    + joint(joints.z) * weights.z + joint(joints.w) * weights.w;
}`;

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

export function uploadMesh(
  gl: WebGL2RenderingContext,
  mesh: Mesh,
  skeleton: Skeleton | undefined,
): MeshBuffers {
  const { floats, upload, done } = createVertices(gl);
  floats(INPUTS.position, mesh.positions, 3);
  floats(INPUTS.normal, mesh.normals, 3);
  floats(INPUTS.uv, mesh.uvs, 2);
  // without a skeleton every vertex follows the one matrix there is
  const rig = skeleton
    ? jointsOf(mesh, skeleton)
    : { joints: new Uint16Array(mesh.influences.length), weights: mesh.weights };
  floats(INPUTS.weights, rig.weights, 4);
  upload(gl.ARRAY_BUFFER, rig.joints);
  gl.enableVertexAttribArray(INPUTS.joints);
  gl.vertexAttribIPointer(INPUTS.joints, 4, gl.UNSIGNED_SHORT, 0, 0);
  upload(gl.ELEMENT_ARRAY_BUFFER, mesh.indices);
  return done();
}

export function dropMesh(gl: WebGL2RenderingContext, { vertices, buffers }: MeshBuffers) {
  gl.deleteVertexArray(vertices);
  for (const buffer of buffers) {
    gl.deleteBuffer(buffer);
  }
}

/** the texture the joints' matrices go in, a row each */
export function createPose(gl: WebGL2RenderingContext) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  return texture;
}

/** puts the joints' matrices (motion.ts skinMatrices) in the texture bound now */
export function setPose(gl: WebGL2RenderingContext, matrices: Float32Array) {
  const rows = matrices.length / 16;
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 4, rows, 0, gl.RGBA, gl.FLOAT, matrices);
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
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  return texture;
}
