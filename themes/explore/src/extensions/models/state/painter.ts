// Draws the models of the games whose parts have surfaces (surface.ts), in the colour the model has on. The
// units of Teamfight Tactics are drawn as League's champions are (lib/character/body).
import type { Stance } from "../../../lib/character/body.ts";
import { uploadMesh } from "../../../lib/character/rig.ts";
import type { MeshPart } from "../../../lib/character/skn.ts";
import { sharpen, smallerFilter } from "../../../lib/scene/card.ts";
import {
  colorTexture,
  createShader,
  dropMesh,
  INPUTS,
  type MeshBuffers,
  type Shader,
} from "../../../lib/scene/graphics.ts";
import type { PictureUse, Surface } from "../../../lib/scene/surface.ts";
import type { View } from "../../../lib/scene/view.ts";
import type { Painter } from "../../../lib/viewer/renderer.ts";
import { outwardOf } from "./contours.ts";
import type { WholeModel } from "./figure.ts";
import type { Outfit, Worn } from "./outfit.ts";
import {
  CONTOUR_FRAGMENT,
  CONTOUR_VERTEX,
  LIT_FRAGMENT,
  PAINTED_FRAGMENT,
  SURFACE_VERTEX,
  UNITS,
} from "./surface-shaders.ts";

/** what stands in for a picture that a part does not have: it changes nothing */
const BLANKS: Record<PictureUse, number[]> = {
  colour: [255, 255, 255, 255],
  metal: [255, 255, 255, 255],
  relief: [128, 128, 255, 255],
  shade: [255, 255, 255, 255],
  glow: [255, 255, 255, 255],
};

const USES = Object.keys(BLANKS) as PictureUse[];

/** what stands at a slant is read so many times at most */
const ANISOTROPY = 4;

/** these are colours, and the others are numbers */
const COLOURS: PictureUse[] = ["colour", "glow"];

/** a contour is this thick, in centimetres, and at least and at most this share of what the camera sees */
export const LINE = [0.42, 0.0009, 0.0022];

/** what a model has on the card */
interface Figure {
  outfit: Outfit | undefined;
  body: MeshBuffers;
}

/** `hasContours` is for a game that draws a line around what is painted */
export function createSurfacePainter(
  gl: WebGL2RenderingContext,
  { hasContours }: { hasContours: boolean },
): Painter<WholeModel> {
  const lit = createShader(gl, SURFACE_VERTEX, LIT_FRAGMENT);
  const painted = createShader(gl, SURFACE_VERTEX, PAINTED_FRAGMENT);
  const contour = createShader(gl, CONTOUR_VERTEX, CONTOUR_FRAGMENT);
  const blanks = Object.fromEntries(
    USES.map((use) => [use, colorTexture(gl, BLANKS[use])]),
  ) as Record<PictureUse, WebGLTexture>;

  let figure: Figure | undefined;
  let shown: Worn | undefined;
  const textures = new Map<ImageBitmap, WebGLTexture>();

  for (const shader of [lit, painted, contour]) {
    gl.useProgram(shader.program);
    gl.uniform1i(shader.uniform("pose"), 1);
    for (const use of USES) {
      gl.uniform1i(shader.uniform(use), UNITS[use]);
    }
  }

  function textureOf(image: ImageBitmap, use: PictureUse) {
    const known = textures.get(image);
    if (known) {
      return known;
    }
    const texture = gl.createTexture();
    const format = COLOURS.includes(use) ? gl.SRGB8_ALPHA8 : gl.RGBA8;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, format, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, smallerFilter(gl));
    sharpen(gl, gl.TEXTURE_2D, ANISOTROPY);
    textures.set(image, texture);
    return texture;
  }

  /** the pictures of the last colour make room for those of the next */
  function changeTo(worn: Worn) {
    shown = worn;
    const kept = new Set(worn.images.values());
    for (const [image, texture] of textures) {
      if (!kept.has(image)) {
        gl.deleteTexture(texture);
        textures.delete(image);
      }
    }
  }

  function bind({ pictures }: Surface, { images }: Worn, uses: PictureUse[]) {
    for (const use of uses) {
      const image = images.get(pictures[use] ?? -1);
      gl.activeTexture(gl.TEXTURE0 + UNITS[use]);
      gl.bindTexture(gl.TEXTURE_2D, image ? textureOf(image, use) : blanks[use]);
    }
  }

  const drawPart = ({ firstIndex, indexCount }: MeshPart) =>
    gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_INT, firstIndex * 4);

  function drawSurface(part: MeshPart, surface: Surface, worn: Worn, { view }: Stance) {
    const { tint, rough, metal, relief, glow, isPainted, look, cut, isOneSided } = surface;
    const shader = isPainted ? painted : lit;
    startWith(shader, view.viewProjection);
    gl.uniform4fv(shader.uniform("tint"), tint);
    gl.uniform1f(shader.uniform("cut"), { solid: 0, cut, clear: -1 }[look]);
    if (!isPainted) {
      gl.uniform3f(shader.uniform("body"), rough, metal, relief);
      gl.uniform3fv(shader.uniform("glowing"), lampOf(glow));
      gl.uniform3fv(shader.uniform("eye"), view.eye);
      gl.uniformMatrix3fv(shader.uniform("stand"), false, standOf(view));
    }

    bind(surface, worn, isPainted ? ["colour"] : USES);
    if (isOneSided) {
      gl.enable(gl.CULL_FACE);
    }
    drawPart(part);
    gl.disable(gl.CULL_FACE);
  }

  /** a line around every part that is painted */
  function drawContours(parts: [MeshPart, Surface][], worn: Worn, { view }: Stance) {
    startWith(contour, view.viewProjection);
    gl.uniform3fv(contour.uniform("line"), LINE);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT);
    for (const [part, surface] of parts) {
      bind(surface, worn, ["colour"]);
      drawPart(part);
    }
    gl.cullFace(gl.BACK);
    gl.disable(gl.CULL_FACE);
  }

  function startWith({ program, uniform }: Shader, viewProjection: Float32Array) {
    gl.useProgram(program);
    gl.uniformMatrix4fv(uniform("view"), false, viewProjection);
  }

  return {
    add({ mesh, skeleton, outfit }) {
      const body = uploadMesh(gl, mesh, skeleton);
      const surfaces = [...(outfit?.now().surfaces.values() ?? [])];
      if (hasContours && surfaces.some(({ isPainted }) => isPainted)) {
        addOutward(gl, body, outwardOf(mesh));
      }
      figure = { outfit, body };
      return body;
    },

    /** first what is solid, then what shines through: it needs what is behind it */
    draw(body, stance) {
      const worn = figure?.outfit?.now();
      if (!worn) {
        return;
      }
      if (worn !== shown) {
        changeTo(worn);
      }
      const dressed = stance.parts.flatMap((part): [MeshPart, Surface][] => {
        const surface = worn.surfaces.get(part);
        return surface ? [[part, surface]] : [];
      });
      gl.bindVertexArray(body.vertices);

      const solid = dressed.filter(([, { look }]) => look !== "clear");
      for (const [part, surface] of solid) {
        drawSurface(part, surface, worn, stance);
      }
      const inked = solid.filter(
        ([, { isPainted, look }]) => hasContours && isPainted && look === "solid",
      );
      if (inked.length > 0) {
        drawContours(inked, worn, stance);
      }

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      for (const [part, surface] of dressed.filter(([, { look }]) => look === "clear")) {
        drawSurface(part, surface, worn, stance);
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE0);
    },

    clear() {
      if (figure) {
        dropMesh(gl, figure.body);
      }
      changeTo({ surfaces: new Map(), images: new Map() });
      figure = undefined;
      shown = undefined;
    },
  };
}

function addOutward(gl: WebGL2RenderingContext, body: MeshBuffers, outward: Float32Array) {
  const buffer = gl.createBuffer();
  gl.bindVertexArray(body.vertices);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, outward, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(INPUTS.outward);
  gl.vertexAttribPointer(INPUTS.outward, 3, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  body.buffers.push(buffer);
}

/** how strong a lamp of the game is drawn: its eyes are used to the dark, and here it would be white */
const dimmed = (strength: number) => (strength > 1 ? 1 + Math.log2(strength) * 0.4 : strength);

/** the light of what glows */
export function lampOf(glow: number[]) {
  const strongest = Math.max(...glow);
  return glow.map((share) => (strongest && share / strongest) * dimmed(strongest));
}

/** the camera's right, up and back, one after the other: the studio stands still before it */
export const standOf = ({ right, up }: View) => [...right, ...up, ...cross(right, up)];

const cross = ([x, y, z]: number[], [otherX, otherY, otherZ]: number[]) => [
  y * otherZ - z * otherY,
  z * otherX - x * otherZ,
  x * otherY - y * otherX,
];
