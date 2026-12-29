// Draws figures with WebGL 2: characters, monsters, turrets. A figure's mesh follows its joints, and each
// part wears its texture, or a shader of its own where the skin says so (materials/).
import {
  colorTexture,
  createShader,
  dropMesh,
  imageTexture,
  type MeshBuffers,
} from "../scene/graphics.ts";
import { type Matrix, multiply } from "../scene/matrix.ts";
import type { View } from "../scene/view.ts";
import type { Situation } from "./drivers.ts";
import type { Figure } from "./figure.ts";
import { createDresser } from "./materials/painter.ts";
import { SKINNING, uploadMesh } from "./rig.ts";
import type { MeshPart } from "./skn.ts";

/** what is as solid as this lets nothing through that could be seen */
const FULL = 0.96;

const VERTEX = `
in vec3 position;
in vec3 normal;
in vec2 uv;
uniform mat4 view;
uniform mat4 world;
out vec3 facing;
out vec2 spot;
${SKINNING}
void main() {
  mat4 skin = world * skinning();
  facing = mat3(skin) * normal;
  spot = uv;
  gl_Position = view * skin * vec4(position, 1.0);
}`;

// The textures have light and shadow painted in, so the shader adds only a little: a soft light from
// above and in front.
const FRAGMENT = `
precision highp float;
const float FULL = ${FULL};
in vec3 facing;
in vec2 spot;
uniform sampler2D look;
/** from how much alpha on the part is there, 0 for all of it; -1 when alpha is how solid it is */
uniform float cut;
/** what to draw now: from how solid to how solid */
uniform vec2 range;
out vec4 color;
void main() {
  vec4 texel = texture(look, spot);
  float solid = cut < 0.0 ? texel.a : step(cut, texel.a);
  if (solid < range.x || solid >= range.y) discard;
  if (solid >= FULL) solid = 1.0;
  vec3 normal = normalize(gl_FrontFacing ? facing : -facing);
  float light = 0.86 + 0.2 * dot(normal, normalize(vec3(0.3, 0.8, 0.6)));
  color = vec4(texel.rgb * light, 1.0) * solid;
}`;

/** how solid the parts are that are drawn in one go: what is solid */
const WHOLE = [FULL, 2];
/** what shines through. The game leaves out what is below the first number */
const CLEAR = [0.3, FULL];
/** the part of it that hides what is behind it, so that a sleeve does not show its own inside */
const CLEAR_FRONT = [0.5, FULL];

/** what a part wears (the shader's `cut`) */
interface Cloth {
  texture: WebGLTexture;
  cut: number;
  isOneSided: boolean;
}

/** the grey of a part whose texture is missing or still loading */
const PLAIN = [140, 140, 146, 255];

/** a figure as it is in one picture */
export interface Stance {
  parts: MeshPart[];
  /** its joints' matrices (rig.ts) */
  pose: WebGLTexture;
  /** where it stands */
  world: Matrix;
  view: View;
  /** what it does; flames and running patterns move by its clock */
  now: Situation;
}

export type BodyPainter = ReturnType<typeof createBodyPainter>;

export function createBodyPainter(gl: WebGL2RenderingContext) {
  const shader = createShader(gl, VERTEX, FRAGMENT);
  const plain = colorTexture(gl, PLAIN);
  const dresser = createDresser(gl);
  const cloths = new Map<MeshPart, Cloth>();
  /** the textures by their picture: several parts often share one */
  const images = new Map<ImageBitmap, WebGLTexture>();
  const bodies: MeshBuffers[] = [];

  /** the parts that have a texture and no more, as far as they are this solid */
  function drawPlain({ parts, view, world }: Stance, body: MeshBuffers, range: number[]) {
    gl.useProgram(shader.program);
    gl.uniformMatrix4fv(shader.uniform("view"), false, view.viewProjection);
    gl.uniform1i(shader.uniform("pose"), 1);
    gl.uniform2fv(shader.uniform("range"), range);
    gl.bindVertexArray(body.vertices);
    for (const part of parts.filter((candidate) => !dresser.has(candidate))) {
      const { texture, cut, isOneSided } = cloths.get(part) ?? {
        texture: plain,
        cut: 0,
        isOneSided: false,
      };
      gl.uniform1f(shader.uniform("cut"), cut);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      if (isOneSided) {
        gl.enable(gl.CULL_FACE);
      }
      drawCopies(part, world);
      gl.disable(gl.CULL_FACE);
    }
  }

  /** the part everywhere it stands */
  function drawCopies({ firstIndex, indexCount, copies }: MeshPart, world: Matrix) {
    for (const place of copies?.map((copy) => multiply(world, copy)) ?? [world]) {
      gl.uniformMatrix4fv(shader.uniform("world"), false, place);
      gl.frontFace(isMirrored(place) ? gl.CW : gl.CCW);
      gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_INT, firstIndex * 4);
    }
    gl.frontFace(gl.CCW);
  }

  return {
    /** puts a figure on the card */
    add({ mesh, skeleton, textures, solid, cuts, oneSided, dresses }: Figure): MeshBuffers {
      const body = uploadMesh(gl, mesh, skeleton);
      bodies.push(body);
      for (const [part, { image }] of textures) {
        if (image) {
          const texture = images.get(image) ?? imageTexture(gl, image);
          images.set(image, texture);
          const cut = solid.has(part) ? 0 : (cuts?.get(part) ?? -1);
          cloths.set(part, { texture, cut, isOneSided: oneSided?.has(part) ?? false });
        }
      }
      for (const [part, dress] of dresses) {
        try {
          dresser.dress(part, dress);
        } catch (error) {
          // the part keeps its texture
          console.error(dress.material.shader, error);
        }
      }
      return body;
    },

    /** first what is solid, then what shines through: it needs what is behind it */
    draw(body: MeshBuffers, stance: Stance) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, stance.pose);
      gl.activeTexture(gl.TEXTURE0);
      drawPlain(stance, body, WHOLE);
      dresser.drawSolid(stance, body);

      gl.colorMask(false, false, false, false);
      drawPlain(stance, body, CLEAR_FRONT);
      gl.colorMask(true, true, true, true);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthFunc(gl.LEQUAL);
      drawPlain(stance, body, CLEAR);
      gl.depthFunc(gl.LESS);
      dresser.drawClear(stance, body);
      gl.disable(gl.BLEND);
    },

    /** takes all of them off the card */
    clear() {
      for (const body of bodies.splice(0)) {
        dropMesh(gl, body);
      }
      for (const texture of images.values()) {
        gl.deleteTexture(texture);
      }
      images.clear();
      cloths.clear();
      dresser.clear();
    },
  };
}

/** whether left is right in it: a front is a back then */
function isMirrored([rightX, rightY, rightZ, , upX, upY, upZ, , backX, backY, backZ]: Matrix) {
  const volume =
    rightX * (upY * backZ - upZ * backY) +
    rightY * (upZ * backX - upX * backZ) +
    rightZ * (upX * backY - upY * backX);
  return volume < 0;
}
