// Draws figures with WebGL 2: characters, monsters, turrets. A figure's mesh follows its joints, and each
// part wears its texture, or a shader of its own where the skin says so (materials/).
import { isSoftware } from "../scene/card.ts";
import {
  colorTexture,
  createShader,
  dropMesh,
  fillTexture,
  growIndices,
  imageTexture,
  type MeshBuffers,
} from "../scene/graphics.ts";
import { type Matrix, multiply } from "../scene/matrix.ts";
import { createUnseen, type Show, showAll } from "../scene/unseen.ts";
import type { View } from "../scene/view.ts";
import { type Clearness, clearnessOf, putSolidFirst } from "./clearness.ts";
import type { Situation } from "./drivers.ts";
import type { Figure } from "./figure.ts";
import { createDresser } from "./materials/painter.ts";
import { SKINNING, uploadMesh } from "./rig.ts";
import type { ShortList } from "./shorter.ts";
import type { Mesh, MeshPart } from "./skn.ts";

/** what is as solid as this lets nothing through that could be seen */
export const FULL = 0.96;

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
export const WHOLE = [FULL, 2];
/** what shines through. The game leaves out what is below the first number */
export const CLEAR = [0.3, FULL];
/** the part of it that hides what is behind it, so that a sleeve does not show its own inside */
export const CLEAR_FRONT = [0.5, FULL];

/** what a part wears */
interface Cloth {
  texture: WebGLTexture;
  /** the shader's `cut`, for the triangles that can be seen through */
  cut: number;
  /** how many indices the others have, which come first */
  solidCount: number;
  isOneSided: boolean;
}

/** some of a figure's triangles in its list on the card */
interface Range extends Pick<MeshPart, "firstIndex" | "indexCount"> {
  /** how many indices let nothing through, which come first */
  solidCount: number;
}

/** what is on the card of a figure beside its cloths */
interface Kept {
  mesh: Mesh;
  /** shorter lists, the longest first: where each part is in them */
  lists: Map<MeshPart, Range>[];
  /** how many indices all of them have on the card */
  count: number;
}

/** the grey of a part whose texture is missing or still loading */
export const PLAIN = [140, 140, 146, 255];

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
  /** what the picture may cost, for a painter that can draw the figure in more ways than one */
  effort?: DrawingEffort;
}

export interface DrawingEffort {
  /** so many triangles at most */
  triangles: number;
  /** how many pixels the picture is high */
  high: number;
  isMoving: boolean;
}

export type BodyPainter = ReturnType<typeof createBodyPainter>;

export function createBodyPainter(gl: WebGL2RenderingContext) {
  const shader = createShader(gl, VERTEX, FRAGMENT);
  const plain = colorTexture(gl, PLAIN);
  const dresser = createDresser(gl);
  const cloths = new Map<MeshPart, Cloth>();
  /** the textures by their picture: several parts often share one */
  const images = new Map<ImageBitmap, WebGLTexture>();
  const clearness = new WeakMap<ImageBitmap, Clearness>();
  const bodies = new Map<MeshBuffers, Kept>();
  const unseen = new Map(
    [WHOLE, CLEAR_FRONT, CLEAR].map((range) => [range, createUnseen<MeshPart>(gl)]),
  );

  /** what a part wears whose texture is missing or still loading */
  const bare = ({ indexCount }: MeshPart): Cloth => ({
    texture: plain,
    cut: 0,
    solidCount: indexCount,
    isOneSided: false,
  });

  /** Sorts the triangles of a part by whether they can be seen through; how many indices the solid ones have */
  function sortTriangles(mesh: Mesh, part: MeshPart, image: ImageBitmap) {
    const squares = clearness.get(image) ?? clearnessOf(image);
    if (!squares) {
      return 0;
    }
    clearness.set(image, squares);
    return putSolidFirst(mesh.indices, part, mesh.uvs, squares);
  }

  const imageOf = (texture: WebGLTexture) =>
    [...images].find(([, candidate]) => candidate === texture)?.[0];

  /** the triangles of the parts that wear a texture sorted anew, for a picture that shows more of what is clear */
  function sortAgain(texture: WebGLTexture, image: ImageBitmap) {
    for (const [body, { mesh }] of bodies) {
      gl.bindVertexArray(body.vertices);
      for (const part of mesh.parts) {
        const cloth = cloths.get(part);
        if (cloth?.texture === texture && cloth.cut < 0) {
          const indices = mesh.indices.slice(part.firstIndex, part.firstIndex + part.indexCount);
          const own = { ...mesh, indices };
          cloth.solidCount = sortTriangles(own, { ...part, firstIndex: 0 }, image);
          gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, part.firstIndex * 4, indices);
        }
      }
      gl.bindVertexArray(null);
    }
  }

  /** the list for a picture that may have so many triangles: the longest that has no more, else the shortest */
  function listFor(body: MeshBuffers, parts: MeshPart[], most: number) {
    const lists = bodies.get(body)?.lists ?? [];
    const countIn = (list: Map<MeshPart, Range> | undefined) =>
      parts.reduce((sum, part) => sum + (list?.get(part) ?? part).indexCount / 3, 0);
    if (lists.length === 0 || countIn(undefined) <= most) {
      return undefined;
    }
    return lists.find((list) => countIn(list) <= most) ?? lists.at(-1);
  }

  function forgetUnseen() {
    for (const calls of unseen.values()) {
      calls.clear();
    }
  }

  /** While a figure moves, the processor does not draw what shows nothing */
  const showing = ({ effort }: Stance, range: number[]): Show<MeshPart> => {
    const isThrifty = effort?.isMoving && isSoftware(gl);
    return (isThrifty && unseen.get(range)?.draw) || showAll;
  };

  /** the parts that have a texture and no more, as far as they are this solid */
  function drawPlain(stance: Stance, { body, list }: Drawn, range: number[]) {
    const { parts, view, world } = stance;
    const show = showing(stance, range);
    gl.useProgram(shader.program);
    gl.uniformMatrix4fv(shader.uniform("view"), false, view.viewProjection);
    gl.uniform1i(shader.uniform("pose"), 1);
    gl.uniform2fv(shader.uniform("range"), range);
    gl.bindVertexArray(body.vertices);

    for (const part of parts.filter((candidate) => !dresser.has(candidate))) {
      const cloth = cloths.get(part) ?? bare(part);
      const { texture, isOneSided } = cloth;
      const { solidCount, ...place } = list?.get(part) ?? { ...part, ...cloth };
      const shown = { ...part, ...place };
      gl.bindTexture(gl.TEXTURE_2D, texture);
      if (isOneSided) {
        gl.enable(gl.CULL_FACE);
      }
      if (range === WHOLE) {
        gl.uniform1f(shader.uniform("cut"), Math.max(0, cloth.cut));
        drawCopies({ ...shown, indexCount: solidCount }, world);
      }
      if (solidCount < shown.indexCount) {
        gl.uniform1f(shader.uniform("cut"), cloth.cut);
        show(part, () => drawCopies(clearOf(shown, solidCount), world));
      }
      gl.disable(gl.CULL_FACE);
    }
  }

  /** the part everywhere it stands */
  function drawCopies({ firstIndex, indexCount, copies }: MeshPart, world: Matrix) {
    if (indexCount === 0) {
      return;
    }
    for (const place of copies?.map((copy) => multiply(world, copy)) ?? [world]) {
      gl.uniformMatrix4fv(shader.uniform("world"), false, place);
      gl.frontFace(isMirrored(place) ? gl.CW : gl.CCW);
      gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_INT, firstIndex * 4);
    }
    gl.frontFace(gl.CCW);
  }

  return {
    /** puts a figure on the card */
    add(figure: Figure): MeshBuffers {
      const { mesh, skeleton, textures, solid, cuts, oneSided, dresses, solidCounts } = figure;
      // the file's own order stays as it is, for who saves the model
      const sorted = { ...mesh, indices: mesh.indices.slice() };
      for (const [part, { image }] of textures) {
        if (image) {
          const texture = images.get(image) ?? imageTexture(gl, image);
          images.set(image, texture);
          const cut = solid.has(part) ? 0 : (cuts?.get(part) ?? -1);
          const solidCount =
            cut < 0
              ? (solidCounts?.get(part) ?? sortTriangles(sorted, part, image))
              : part.indexCount;
          cloths.set(part, { texture, cut, solidCount, isOneSided: oneSided?.has(part) ?? false });
        }
      }

      const body = uploadMesh(gl, sorted, skeleton);
      bodies.set(body, { mesh, lists: [], count: mesh.indices.length });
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

    /** puts another list of its triangles on the card, shorter than those before */
    addList(body: MeshBuffers, { indices, parts }: ShortList) {
      const kept = bodies.get(body);
      if (!kept) {
        return;
      }
      const { mesh, lists, count: first } = kept;
      const sorted = { ...mesh, indices: indices.slice() };
      kept.count += sorted.indices.length;
      growIndices(gl, body, { old: first, now: kept.count });

      const list = new Map<MeshPart, Range>();
      parts.forEach((place, i) => {
        const part = mesh.parts[i];
        const { firstIndex, indexCount } = place;
        const cloth = cloths.get(part);
        const image = cloth && imageOf(cloth.texture);
        const isSorted = cloth !== undefined && cloth.cut < 0 && image !== undefined;
        const solidCount = isSorted ? sortTriangles(sorted, place, image) : indexCount;
        list.set(part, { firstIndex: first + firstIndex, indexCount, solidCount });
      });
      gl.bindVertexArray(body.vertices);
      gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, first * 4, sorted.indices);
      gl.bindVertexArray(null);
      lists.push(list);
    },

    /** where a part's triangles are for a picture that may have so many in all */
    placesFor(body: MeshBuffers, { parts, effort }: Pick<Stance, "parts" | "effort">) {
      const list = effort && listFor(body, parts, effort.triangles);
      return (part: MeshPart): MeshPart => ({ ...part, ...list?.get(part) });
    },

    /** another picture takes the place of one they wear, such as a sharper one */
    change(old: ImageBitmap, image: ImageBitmap) {
      gl.activeTexture(gl.TEXTURE0);
      const texture = images.get(old);
      if (texture) {
        fillTexture(gl, texture, image);
        images.delete(old);
        images.set(image, texture);
        sortAgain(texture, image);
      }
      dresser.change(old, image);
    },

    /** takes one of them off the card, with the pictures that no other wears */
    remove({ textures }: Pick<Figure, "textures">, body: MeshBuffers) {
      for (const part of textures.keys()) {
        cloths.delete(part);
      }
      const worn = new Set([...cloths.values()].map(({ texture }) => texture));
      for (const { image } of textures.values()) {
        const texture = image && images.get(image);
        if (texture && !worn.has(texture)) {
          gl.deleteTexture(texture);
          images.delete(image);
        }
      }
      bodies.delete(body);
      dropMesh(gl, body);
      forgetUnseen();
    },

    /** first what is solid, then what shines through: it needs what is behind it */
    draw(body: MeshBuffers, stance: Stance) {
      const list = stance.effort && listFor(body, stance.parts, stance.effort.triangles);
      const drawn = { body, list };
      const placeOf = (part: MeshPart) => list?.get(part) ?? part;
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, stance.pose);
      gl.activeTexture(gl.TEXTURE0);
      drawPlain(stance, drawn, WHOLE);
      dresser.drawSolid({ ...stance, placeOf }, body);

      gl.colorMask(false, false, false, false);
      drawPlain(stance, drawn, CLEAR_FRONT);
      gl.colorMask(true, true, true, true);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthFunc(gl.LEQUAL);
      drawPlain(stance, drawn, CLEAR);
      gl.depthFunc(gl.LESS);
      dresser.drawClear({ ...stance, placeOf, show: showing(stance, CLEAR) }, body);
      gl.disable(gl.BLEND);
    },

    /** takes all of them off the card */
    clear() {
      for (const body of bodies.keys()) {
        dropMesh(gl, body);
      }
      bodies.clear();
      for (const texture of images.values()) {
        gl.deleteTexture(texture);
      }
      images.clear();
      cloths.clear();
      dresser.clear();
      forgetUnseen();
    },
  };
}

/** a figure on the card, and which of its lists a picture is drawn from: undefined for all triangles */
interface Drawn {
  body: MeshBuffers;
  list: Map<MeshPart, Range> | undefined;
}

/** the triangles of a part after its solid ones */
const clearOf = (part: MeshPart, solidCount: number): MeshPart => ({
  ...part,
  firstIndex: part.firstIndex + solidCount,
  indexCount: part.indexCount - solidCount,
});

/** whether left is right in it: a front is a back then */
function isMirrored([rightX, rightY, rightZ, , upX, upY, upZ, , backX, backY, backZ]: Matrix) {
  const volume =
    rightX * (upY * backZ - upZ * backY) +
    rightY * (upZ * backX - upX * backZ) +
    rightZ * (upX * backY - upY * backX);
  return volume < 0;
}
