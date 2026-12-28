// Draws a model with WebGL 2: one shader for the mesh, one for the soft spot under its feet, and the
// effects round it, when there are any, in the places the game draws them.

import type { Situation } from "../../../lib/character/drivers.ts";
import { createPose, SKINNING, setPose, uploadMesh } from "../../../lib/character/rig.ts";
import type { Skeleton } from "../../../lib/character/skl.ts";
import type { Mesh, MeshPart } from "../../../lib/character/skn.ts";
import {
  colorTexture,
  createShader,
  createVertices,
  dropMesh,
  INPUTS,
  imageTexture,
  type MeshBuffers,
} from "../../../lib/scene/graphics.ts";
import type { View } from "../../../lib/scene/view.ts";
import { FLOOR_HEIGHT } from "./bounds.ts";
import { createDresser, type Dress } from "./materials/painter.ts";

/** what is as solid as this lets nothing through that could be seen */
const FULL = 0.96;

const MESH_VERTEX = `
in vec3 position;
in vec3 normal;
in vec2 uv;
uniform mat4 view;
out vec3 facing;
out vec2 spot;
${SKINNING}
void main() {
  mat4 skin = skinning();
  facing = mat3(skin) * normal;
  spot = uv;
  gl_Position = view * skin * vec4(position, 1.0);
}`;

// The textures have light and shadow painted in, so the shader adds only a little: a soft light from
// above and in front.
const MESH_FRAGMENT = `
precision highp float;
const float FULL = ${FULL};
in vec3 facing;
in vec2 spot;
uniform sampler2D look;
/** the texture's alpha has another use */
uniform bool isSolid;
/** what to draw now: from how solid to how solid */
uniform vec2 range;
out vec4 color;
void main() {
  vec4 texel = texture(look, spot);
  float solid = isSolid ? 1.0 : texel.a;
  if (solid < range.x || solid >= range.y) discard;
  if (solid >= FULL) solid = 1.0;
  vec3 normal = normalize(gl_FrontFacing ? facing : -facing);
  float light = 0.86 + 0.2 * dot(normal, normalize(vec3(0.3, 0.8, 0.6)));
  color = vec4(texel.rgb * light, 1.0) * solid;
}`;

const GROUND_VERTEX = `
in vec2 corner;
uniform mat4 view;
/** x, z, how wide, and how high */
uniform vec4 place;
out vec2 at;
void main() {
  at = corner;
  vec2 spot = place.xy + corner * place.z;
  gl_Position = view * vec4(spot.x, place.w, spot.y, 1.0);
}`;

const GROUND_FRAGMENT = `
precision mediump float;
in vec2 at;
uniform vec4 tint;
out vec4 color;
void main() {
  float fade = max(0.0, 1.0 - dot(at, at));
  color = tint * fade * fade;
}`;

/** how solid the parts are that are drawn in one go: what is solid */
const WHOLE = [FULL, 2];
/** what shines through. The game leaves out what is below the first number */
const CLEAR = [0.3, FULL];
/** the part of it that hides what is behind it, so that a sleeve does not show its own inside */
const CLEAR_FRONT = [0.5, FULL];

/** the grey of a part whose texture is missing or still loading */
const PLAIN = [140, 140, 146, 255];
/** how wide the floor is that nothing shows through */
const FLOOR_WIDTH = 20000;
/** sharper than this costs a lot of drawing for little to see */
const MAX_PIXEL_RATIO = 2;

/** what one picture shows */
export interface Frame {
  parts: MeshPart[];
  /** false leaves the model out, for a look at its effects alone */
  isModelShown: boolean;
  /** whether the ground hides what the model has below it: an animation keeps things there for later */
  isGrounded: boolean;
  /** one matrix a joint (motion.ts); one that changes nothing for a mesh without a skeleton */
  matrices: Float32Array;
  view: View;
  effects: EffectLayers | undefined;
  /** what the champion does; flames and running patterns move by its clock */
  now: Situation;
  /** the spot on the ground: where (x, z), how wide, and its colour (red, green, blue, strength) */
  ground: { place: number[]; tint: number[] };
}

/** draws the effects: the ones on the ground before the model, all others after it */
export interface EffectLayers {
  drawGround(picture: Picture): void;
  drawAir(picture: Picture): void;
}

/** the model as it is on the graphics card, for the effects that draw it once more */
export interface Picture extends Pick<Frame, "parts" | "matrices" | "view"> {
  model: MeshBuffers | undefined;
}

export interface PartTexture {
  image: ImageBitmap | undefined;
  /** whatever the picture's alpha says */
  isSolid: boolean;
}

export interface Renderer {
  gl: WebGL2RenderingContext;
  /** the mesh to draw from now on */
  setMesh(mesh: Mesh, skeleton: Skeleton | undefined): void;
  /** a part's texture; a part without one is drawn in grey */
  setTexture(part: MeshPart, texture: PartTexture): void;
  /** what a part is drawn with instead of its texture */
  setDress(part: MeshPart, dress: Dress): void;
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
  const meshShader = createShader(gl, MESH_VERTEX, MESH_FRAGMENT);
  const groundShader = createShader(gl, GROUND_VERTEX, GROUND_FRAGMENT);
  const square = groundSquare(gl);
  const pose = createPose(gl);
  const plain = colorTexture(gl, PLAIN);
  const dresser = createDresser(gl);
  const textures = new Map<MeshPart, { texture: WebGLTexture; isSolid: boolean }>();
  /** the textures by their picture: several parts often share one */
  const images = new Map<ImageBitmap, WebGLTexture>();
  let model: MeshBuffers | undefined;

  const dropModel = () => {
    if (model) {
      dropMesh(gl, model);
    }
    for (const texture of images.values()) {
      gl.deleteTexture(texture);
    }
    images.clear();
    textures.clear();
    dresser.clear();
    model = undefined;
  };

  const drawSquare = ({ view }: Frame, place: number[], tint: number[]) => {
    gl.useProgram(groundShader.program);
    gl.uniformMatrix4fv(groundShader.uniform("view"), false, view.viewProjection);
    gl.uniform4fv(groundShader.uniform("place"), place);
    gl.uniform4fv(groundShader.uniform("tint"), tint);
    gl.bindVertexArray(square);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const drawSpot = (frame: Frame) => {
    // under everything: it leaves no depth behind
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    drawSquare(frame, [...frame.ground.place, 0], frame.ground.tint);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
  };

  /** a floor nobody sees: it only keeps what is below from showing through the ground */
  const drawFloor = (frame: Frame) => {
    if (frame.view.eye[1] <= FLOOR_HEIGHT) {
      // from below there is no floor in the way
      return;
    }
    gl.colorMask(false, false, false, false);
    drawSquare(frame, [0, 0, FLOOR_WIDTH, FLOOR_HEIGHT], [0, 0, 0, 0]);
    gl.colorMask(true, true, true, true);
  };

  /** the parts that have a texture and no more, as far as they are this solid */
  const drawPlain = ({ parts, view }: Frame, model: MeshBuffers, range: number[]) => {
    gl.useProgram(meshShader.program);
    gl.uniformMatrix4fv(meshShader.uniform("view"), false, view.viewProjection);
    gl.uniform1i(meshShader.uniform("pose"), 1);
    gl.uniform2fv(meshShader.uniform("range"), range);
    gl.bindVertexArray(model.vertices);
    for (const part of parts.filter((candidate) => !dresser.has(candidate))) {
      const { texture, isSolid } = textures.get(part) ?? { texture: plain, isSolid: true };
      gl.uniform1i(meshShader.uniform("isSolid"), Number(isSolid));
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.drawElements(gl.TRIANGLES, part.indexCount, gl.UNSIGNED_INT, part.firstIndex * 4);
    }
  };

  /** first what is solid, then what shines through: it needs what is behind it */
  const drawMesh = (frame: Frame, model: MeshBuffers) => {
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, pose);
    setPose(gl, frame.matrices);
    gl.activeTexture(gl.TEXTURE0);
    drawPlain(frame, model, WHOLE);
    dresser.drawSolid(frame, model);

    gl.colorMask(false, false, false, false);
    drawPlain(frame, model, CLEAR_FRONT);
    gl.colorMask(true, true, true, true);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthFunc(gl.LEQUAL);
    drawPlain(frame, model, CLEAR);
    gl.depthFunc(gl.LESS);
    dresser.drawClear(frame, model);
    gl.disable(gl.BLEND);
  };

  return {
    gl,
    setMesh(mesh, skeleton) {
      dropModel();
      model = uploadMesh(gl, mesh, skeleton);
    },
    setTexture(part, { image, isSolid }) {
      if (image) {
        const texture = images.get(image) ?? imageTexture(gl, image);
        images.set(image, texture);
        textures.set(part, { texture, isSolid });
      }
    },
    setDress(part, dress) {
      try {
        dresser.dress(part, dress);
      } catch (error) {
        // the part keeps its texture
        console.error(dress.material.shader, error);
      }
    },
    draw(frame) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const { effects, isModelShown, isGrounded, parts, matrices, view } = frame;
      const picture = { model, parts, matrices, view };
      if (isModelShown) {
        drawSpot(frame);
      }
      effects?.drawGround(picture);
      if (isGrounded) {
        drawFloor(frame);
      }
      if (model && isModelShown) {
        drawMesh(frame, model);
      }
      if (effects) {
        drawFloor(frame);
        effects.drawAir(picture);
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

function groundSquare(gl: WebGL2RenderingContext) {
  const { floats, done } = createVertices(gl);
  floats(INPUTS.corner, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2);
  return done().vertices;
}
