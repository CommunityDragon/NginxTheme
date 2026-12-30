// Draws a model with WebGL 2: the figure itself (lib/character/body.ts), the soft spot under its feet, and
// the effects round it, when there are any, in the places the game draws them.

import type { Stance } from "../character/body.ts";
import type { Situation } from "../character/drivers.ts";
import type { Figure } from "../character/figure.ts";
import { createPose, setPose } from "../character/rig.ts";
import type { MeshPart } from "../character/skn.ts";
import { createShader, createVertices, INPUTS, type MeshBuffers } from "../scene/graphics.ts";
import { IDENTITY } from "../scene/matrix.ts";
import type { View } from "../scene/view.ts";
import { FLOOR_HEIGHT } from "./bounds.ts";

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
  /** the spot on the ground: where (x, z), how wide, and its colour (red, green, blue, strength); none
   *  under a place with a ground of its own */
  ground: { place: number[]; tint: number[] } | undefined;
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

/** draws the model itself: League's champions are drawn by lib/character/body.ts */
export interface Painter<Model> {
  /** puts a model on the card */
  add(model: Model): MeshBuffers;
  draw(body: MeshBuffers, stance: Stance): void;
  /** takes everything off the card */
  clear(): void;
}

export interface Renderer<Model> {
  gl: WebGL2RenderingContext;
  /** the model to draw from now on */
  setModel(model: Model): void;
  draw(frame: Frame): void;
  /** the canvas's width by its height, after fitting its pixels to its size on the page */
  resize(): number;
  dispose(): void;
}

/** draws on the canvas; undefined when the browser has no WebGL 2 */
export function createRenderer<Model extends Figure>(
  canvas: HTMLCanvasElement,
  createPainter: (gl: WebGL2RenderingContext) => Painter<Model>,
): Renderer<Model> | undefined {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, stencil: true });
  if (!gl) {
    return undefined;
  }
  const groundShader = createShader(gl, GROUND_VERTEX, GROUND_FRAGMENT);
  const square = groundSquare(gl);
  const pose = createPose(gl);
  const body = createPainter(gl);
  let model: MeshBuffers | undefined;

  const drawSquare = ({ view }: Frame, place: number[], tint: number[]) => {
    gl.useProgram(groundShader.program);
    gl.uniformMatrix4fv(groundShader.uniform("view"), false, view.viewProjection);
    gl.uniform4fv(groundShader.uniform("place"), place);
    gl.uniform4fv(groundShader.uniform("tint"), tint);
    gl.bindVertexArray(square);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const drawSpot = (frame: Frame) => {
    if (!frame.ground) {
      return;
    }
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

  return {
    gl,
    setModel(figure) {
      body.clear();
      model = body.add(figure);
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
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, pose);
        setPose(gl, matrices);
        body.draw(model, { parts, pose, world: IDENTITY, view, now: frame.now });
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
