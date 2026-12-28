// Draws a model with WebGL 2: one shader for the mesh, one for the soft spot under its feet. The joints'
// matrices go to the graphics card in a texture, as some skeletons have more joints than a shader may
// have plain inputs.
import { jointsOf } from "./glb.ts";
import type { Matrix } from "./matrix.ts";
import type { Skeleton } from "./skl.ts";
import type { Mesh, MeshPart } from "./skn.ts";

const MESH_VERTEX = `#version 300 es
in vec3 position;
in vec3 normal;
in vec2 uv;
in uvec4 joints;
in vec4 weights;
uniform mat4 view;
uniform highp sampler2D pose;
out vec3 facing;
out vec2 spot;
mat4 joint(uint i) {
  int row = int(i);
  return mat4(
    texelFetch(pose, ivec2(0, row), 0), texelFetch(pose, ivec2(1, row), 0),
    texelFetch(pose, ivec2(2, row), 0), texelFetch(pose, ivec2(3, row), 0));
}
void main() {
  mat4 skin = joint(joints.x) * weights.x + joint(joints.y) * weights.y
    + joint(joints.z) * weights.z + joint(joints.w) * weights.w;
  facing = mat3(skin) * normal;
  spot = uv;
  gl_Position = view * skin * vec4(position, 1.0);
}`;

// The textures have light and shadow painted in, so the shader adds only a little: a soft light from
// above and in front. The edges of see-through spots are sharpened to about one pixel, so parts need no
// sorting from back to front.
const MESH_FRAGMENT = `#version 300 es
precision highp float;
in vec3 facing;
in vec2 spot;
uniform sampler2D look;
out vec4 color;
void main() {
  vec4 texel = texture(look, spot);
  float edge = clamp((texel.a - 0.5) / max(fwidth(texel.a), 0.001) + 0.5, 0.0, 1.0);
  if (edge < 0.05) discard;
  vec3 normal = normalize(gl_FrontFacing ? facing : -facing);
  float light = 0.86 + 0.2 * dot(normal, normalize(vec3(0.3, 0.8, 0.6)));
  color = vec4(texel.rgb * light, 1.0) * edge;
}`;

const GROUND_VERTEX = `#version 300 es
in vec2 corner;
uniform mat4 view;
uniform vec3 place;
out vec2 at;
void main() {
  at = corner;
  gl_Position = view * vec4(place.x + corner.x * place.z, 0.0, place.y + corner.y * place.z, 1.0);
}`;

const GROUND_FRAGMENT = `#version 300 es
precision mediump float;
in vec2 at;
uniform vec4 tint;
out vec4 color;
void main() {
  float fade = max(0.0, 1.0 - dot(at, at));
  color = tint * fade * fade;
}`;

/** where each input of the shaders comes in */
const INPUTS = { position: 0, normal: 1, uv: 2, joints: 3, weights: 4, corner: 0 };
/** sharper than this costs a lot of drawing for little to see */
const MAX_PIXEL_RATIO = 2;

/** what one picture shows */
export interface Frame {
  parts: MeshPart[];
  /** one matrix a joint (motion.ts); one that changes nothing for a mesh without a skeleton */
  matrices: Float32Array;
  viewProjection: Matrix;
  /** the spot on the ground: where (x, z), how wide, and its colour (red, green, blue, strength) */
  ground: { place: number[]; tint: number[] };
}

export interface Renderer {
  /** the mesh to draw from now on */
  setMesh(mesh: Mesh, skeleton: Skeleton | undefined): void;
  /** a part's texture; a part without one is drawn in grey */
  setTexture(part: MeshPart, image: ImageBitmap | undefined): void;
  draw(frame: Frame): void;
  /** the canvas's width by its height, after fitting its pixels to its size on the page */
  resize(): number;
  dispose(): void;
}

/** draws on the canvas; undefined when the browser has no WebGL 2 */
export function createRenderer(canvas: HTMLCanvasElement): Renderer | undefined {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true });
  if (!gl) {
    return undefined;
  }
  const meshShader = program(gl, MESH_VERTEX, MESH_FRAGMENT);
  const groundShader = program(gl, GROUND_VERTEX, GROUND_FRAGMENT);
  const ground = groundSquare(gl);
  const pose = poseTexture(gl);
  const plain = colorTexture(gl);
  const textures = new Map<MeshPart, WebGLTexture>();
  /** the textures by their picture: several parts often share one */
  const images = new Map<ImageBitmap, WebGLTexture>();
  let vertices: WebGLVertexArrayObject | null = null;
  let buffers: WebGLBuffer[] = [];

  const dropMesh = () => {
    gl.deleteVertexArray(vertices);
    for (const buffer of buffers) {
      gl.deleteBuffer(buffer);
    }
    for (const texture of images.values()) {
      gl.deleteTexture(texture);
    }
    images.clear();
    textures.clear();
    buffers = [];
    vertices = null;
  };

  const drawGround = ({ viewProjection, ground: { place, tint } }: Frame) => {
    gl.useProgram(groundShader);
    gl.uniformMatrix4fv(gl.getUniformLocation(groundShader, "view"), false, viewProjection);
    gl.uniform3fv(gl.getUniformLocation(groundShader, "place"), place);
    gl.uniform4fv(gl.getUniformLocation(groundShader, "tint"), tint);
    gl.bindVertexArray(ground);
    // under everything: it leaves no depth behind
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
  };

  const drawMesh = ({ parts, matrices, viewProjection }: Frame) => {
    gl.useProgram(meshShader);
    gl.uniformMatrix4fv(gl.getUniformLocation(meshShader, "view"), false, viewProjection);
    gl.uniform1i(gl.getUniformLocation(meshShader, "pose"), 1);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, pose);
    const rows = matrices.length / 16;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 4, rows, 0, gl.RGBA, gl.FLOAT, matrices);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(vertices);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const part of parts) {
      gl.bindTexture(gl.TEXTURE_2D, textures.get(part) ?? plain);
      gl.drawElements(gl.TRIANGLES, part.indexCount, gl.UNSIGNED_SHORT, part.firstIndex * 2);
    }
    gl.disable(gl.BLEND);
  };

  return {
    setMesh(mesh, skeleton) {
      dropMesh();
      ({ vertices, buffers } = uploadMesh(gl, mesh, skeleton));
    },
    setTexture(part, image) {
      if (image) {
        const texture = images.get(image) ?? imageTexture(gl, image);
        images.set(image, texture);
        textures.set(part, texture);
      }
    },
    draw(frame) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      drawGround(frame);
      if (vertices) {
        drawMesh(frame);
      }
    },
    resize() {
      const ratio = Math.min(MAX_PIXEL_RATIO, devicePixelRatio);
      const w = Math.max(1, Math.round(canvas.clientWidth * ratio));
      const h = Math.max(1, Math.round(canvas.clientHeight * ratio));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      return w / h;
    },
    dispose() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

function program(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const linked = gl.createProgram();
  const add = (type: number, source: string) => {
    const shader = gl.createShader(type) as WebGLShader;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(linked, shader);
    return shader;
  };
  const shaders = [add(gl.VERTEX_SHADER, vertex), add(gl.FRAGMENT_SHADER, fragment)];
  for (const [name, place] of Object.entries(INPUTS)) {
    gl.bindAttribLocation(linked, place, name);
  }
  gl.linkProgram(linked);
  if (!gl.getProgramParameter(linked, gl.LINK_STATUS) && !gl.isContextLost()) {
    const logs = shaders.map((shader) => gl.getShaderInfoLog(shader)).join("\n");
    throw new Error(`${gl.getProgramInfoLog(linked)}\n${logs}`);
  }
  return linked;
}

function uploadMesh(gl: WebGL2RenderingContext, mesh: Mesh, skeleton: Skeleton | undefined) {
  const vertices = gl.createVertexArray();
  gl.bindVertexArray(vertices);
  const buffers: WebGLBuffer[] = [];
  const upload = (target: number, values: Float32Array | Uint16Array) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(target, buffer);
    gl.bufferData(target, values, gl.STATIC_DRAW);
    buffers.push(buffer);
  };
  const floats = (place: number, values: Float32Array, size: number) => {
    upload(gl.ARRAY_BUFFER, values);
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, size, gl.FLOAT, false, 0, 0);
  };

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
  gl.bindVertexArray(null);
  return { vertices, buffers };
}

function groundSquare(gl: WebGL2RenderingContext) {
  const vertices = gl.createVertexArray();
  gl.bindVertexArray(vertices);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(INPUTS.corner);
  gl.vertexAttribPointer(INPUTS.corner, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  return vertices;
}

function poseTexture(gl: WebGL2RenderingContext) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  return texture;
}

/** one grey pixel, for a part whose texture is missing or still loading */
function colorTexture(gl: WebGL2RenderingContext) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  const pixel = new Uint8Array([140, 140, 146, 255]);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  return texture;
}

function imageTexture(gl: WebGL2RenderingContext, image: ImageBitmap) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  return texture;
}
