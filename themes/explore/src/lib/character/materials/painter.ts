// Draws the parts that have a material: what is solid of each, and what shines through, which comes after
// all that is solid. Both in the order the game draws them.

import {
  colorTexture,
  createShader,
  fillTexture,
  imageTexture,
  type MeshBuffers,
  type Shader,
} from "../../scene/graphics.ts";
import type { Matrix } from "../../scene/matrix.ts";
import { type Show, showAll } from "../../scene/unseen.ts";
import type { View } from "../../scene/view.ts";
import type { Condition, Situation } from "../drivers.ts";
import { SKINNING } from "../rig.ts";
import type { MeshPart } from "../skn.ts";
import { type Dress, fragmentOf, picturesOf, type Value, valuesOf } from "./shader.ts";

const VERTEX = `
in vec3 position;
in vec3 normal;
in vec2 uv;
uniform mat4 view;
uniform mat4 world;
out vec3 facing;
out vec3 place;
out vec2 spot;
${SKINNING}
void main() {
  mat4 skin = world * skinning();
  facing = mat3(skin) * normal;
  place = (skin * vec4(position, 1.0)).xyz;
  spot = uv;
  gl_Position = view * vec4(place, 1.0);
}`;

/** a dress on the graphics card */
interface Coat extends Pick<Dress, "turn"> {
  shader: Shader;
  isTwoSided: boolean;
  isInsideOut: boolean;
  textures: { name: string; sources: { holds: Condition; texture: WebGLTexture }[] }[];
  values: Value[];
}

/** what the coats need to know of the picture */
export interface Scene {
  parts: MeshPart[];
  view: View;
  /** where the figure stands */
  world: Matrix;
  /** what the champion does; the looks move by its clock */
  now: Situation;
  /** where a part's triangles are */
  placeOf(part: MeshPart): Pick<MeshPart, "firstIndex" | "indexCount">;
  /** leaves out what would show nothing; without it all is drawn */
  show?: Show<MeshPart>;
}

export function createDresser(gl: WebGL2RenderingContext) {
  const shaders = new Map<string, Shader>();
  const images = new Map<ImageBitmap, WebGLTexture>();
  const white = colorTexture(gl, [255, 255, 255, 255]);
  const black = colorTexture(gl, [0, 0, 0, 255]);
  let coats = new Map<MeshPart, Coat>();

  const shaderOf = (source: string) => {
    const shader = shaders.get(source) ?? createShader(gl, VERTEX, source);
    shaders.set(source, shader);
    return shader;
  };
  const textureOf = (image: ImageBitmap) => {
    const texture = images.get(image) ?? imageTexture(gl, image);
    images.set(image, texture);
    return texture;
  };

  const wear = (coat: Coat, { view, world, now }: Scene) => {
    const { shader, textures, values } = coat;
    gl.useProgram(shader.program);
    gl.uniformMatrix4fv(shader.uniform("view"), false, view.viewProjection);
    gl.uniformMatrix4fv(shader.uniform("world"), false, world);
    gl.uniform3fv(shader.uniform("eye"), view.eye);
    gl.uniform3fv(shader.uniform("right"), view.right);
    gl.uniform3fv(shader.uniform("up"), view.up);
    const { left, low, high } = view.piece ?? { left: 0, low: 0, high: gl.canvas.height };
    gl.uniform3f(shader.uniform("canvas"), left, low, high);
    gl.uniform1f(shader.uniform("seconds"), now.clock);
    // the joints' matrices are where the renderer put them
    gl.uniform1i(shader.uniform("pose"), 1);
    for (const { name, at } of values) {
      gl.uniform4fv(shader.uniform(name), at(now));
    }
    textures.forEach(({ name, sources }, i) => {
      const unit = i === 0 ? 0 : i + 1;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, sources.find(({ holds }) => holds(now))?.texture ?? black);
      gl.uniform1i(shader.uniform(name), unit);
    });

    gl.cullFace(coat.isInsideOut ? gl.FRONT : gl.BACK);
    if (coat.isTwoSided) {
      gl.disable(gl.CULL_FACE);
    } else {
      gl.enable(gl.CULL_FACE);
    }
  };

  const drawAll = (scene: Scene, { vertices }: MeshBuffers, isSolid: number) => {
    const { show = showAll } = scene;
    const worn = scene.parts
      .flatMap((part) => {
        const coat = coats.get(part);
        return coat ? [{ part, coat }] : [];
      })
      .sort((a, b) => a.coat.turn - b.coat.turn);
    gl.bindVertexArray(vertices);
    for (const { part, coat } of worn) {
      wear(coat, scene);
      gl.uniform1f(coat.shader.uniform("isSolid"), isSolid);
      const { firstIndex, indexCount } = scene.placeOf(part);
      show(part, () => gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_INT, firstIndex * 4));
    }
    gl.disable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.activeTexture(gl.TEXTURE0);
  };

  return {
    has: (part: MeshPart) => coats.has(part),

    dress(part: MeshPart, { material, look, images: loaded, turn }: Dress) {
      coats.set(part, {
        turn,
        shader: shaderOf(fragmentOf(look, material)),
        isTwoSided: material.isTwoSided,
        isInsideOut: material.isInsideOut,
        values: valuesOf(look, material),
        textures: picturesOf(look, material).map(({ name, sources }) => ({
          name,
          sources: sources.map(({ holds, path, isWhite }) => {
            const image = loaded.get(path);
            const spare = isWhite ? white : black;
            return { holds, texture: image ? textureOf(image) : spare };
          }),
        })),
      });
    },

    /** another picture takes the place of one of them */
    change(old: ImageBitmap, image: ImageBitmap) {
      const texture = images.get(old);
      if (texture) {
        fillTexture(gl, texture, image);
        images.delete(old);
        images.set(image, texture);
      }
    },

    drawSolid(scene: Scene, model: MeshBuffers) {
      drawAll(scene, model, 1);
    },

    /** blending is the caller's to turn on */
    drawClear(scene: Scene, model: MeshBuffers) {
      // what shines through hides nothing that comes later
      gl.depthMask(false);
      drawAll(scene, model, 0);
      gl.depthMask(true);
    },

    clear() {
      for (const texture of images.values()) {
        gl.deleteTexture(texture);
      }
      images.clear();
      coats = new Map();
    },
  };
}
