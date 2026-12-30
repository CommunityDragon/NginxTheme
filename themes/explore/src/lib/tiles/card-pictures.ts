// The pictures on the graphics card, for maps and models: texture arrays with a fixed number of places for each
// size (stacks.ts), whose memory is asked for once, and one with the small levels of all pictures, which stay.
// places.ts says which picture lies where.
import { isSoftware, sharpen, smallerFilter } from "../scene/card.ts";
import { type BlockKind, SMALLEST_SIDE, TAIL_SIDE, type Tail } from "./protocol.ts";
import type { Stack } from "./stacks.ts";

/** what stands at a slant is sharper with it; it costs a machine without a card too much */
const ANISOTROPY = 8;

export type CardPictures = ReturnType<typeof createCardPictures>;

export function createCardPictures(gl: WebGL2RenderingContext) {
  const blocks = blocksOf(gl);
  /** the stacks, then the tails */
  let textures: WebGLTexture[] = [];
  let stacks: Stack[] = [];

  function stackTexture({ side, hasAlpha, isPlain, count }: Stack) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
    const levels = Math.log2(side / SMALLEST_SIDE) + 1;
    const format = isPlain ? gl.RGBA8 : formatOf(hasAlpha);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, format, side, side, count);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, smallerFilter(gl));
    if (side > TAIL_SIDE) {
      sharpen(gl, gl.TEXTURE_2D_ARRAY, ANISOTROPY);
    }
    return texture;
  }

  function formatOf(hasAlpha: boolean) {
    const { kind, solid, clear: withAlpha } = blocks;
    return kind !== "plain" && hasAlpha ? withAlpha : solid;
  }

  /** some layers of a texture, `levels` from the largest down */
  function fill(
    texture: WebGLTexture,
    { side, hasAlpha, layer, count }: Stack & { layer: number },
    levels: Uint8Array[],
  ) {
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
    const target = gl.TEXTURE_2D_ARRAY;
    levels.forEach((bytes, level) => {
      const size = side >> level;
      if (blocks.kind === "plain") {
        const [format, type] = [gl.RGBA, gl.UNSIGNED_BYTE];
        gl.texSubImage3D(target, level, 0, 0, layer, size, size, count, format, type, bytes);
      } else {
        const format = formatOf(hasAlpha);
        gl.compressedTexSubImage3D(target, level, 0, 0, layer, size, size, count, format, bytes);
      }
    });
  }

  function clear() {
    for (const texture of textures) {
      gl.deleteTexture(texture);
    }
    textures = [];
    stacks = [];
  }

  return {
    blocks: blocks.kind,
    /** a picture takes four bytes for each pixel, however small it is in the file: a processor unpacks it to draw */
    isUnpacked: isSoftware(gl) || blocks.kind === "plain",
    /** the most pictures in a stack */
    layers: gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS) as number,
    /** asks for all the memory of these stacks */
    open(wanted: Stack[]) {
      clear();
      stacks = wanted;
      textures = wanted.map(stackTexture);
    },
    addTails(tails: Tail[]) {
      for (const { hasAlpha, pictures, levels } of tails) {
        const tail = { side: TAIL_SIDE, hasAlpha, count: pictures.length };
        const texture = stackTexture(tail);
        fill(texture, { ...tail, layer: 0 }, levels);
        textures.push(texture);
      }
    },
    /** puts a picture on its place in a stack, unless everything was cleared meanwhile */
    set(texture: number, layer: number, levels: Uint8Array[]) {
      const stack = stacks[texture];
      if (stack) {
        fill(textures[texture], { ...stack, count: 1, layer }, levels);
      }
    },
    /** the same for a picture that the browser has opened, in a stack of plain colours: the card makes its smaller
     *  levels, each from the one before */
    setImage(texture: number, layer: number, image: ImageBitmap) {
      const stack = stacks[texture];
      if (stack) {
        const target = gl.TEXTURE_2D_ARRAY;
        const { width, height } = image;
        const [format, type] = [gl.RGBA, gl.UNSIGNED_BYTE];
        gl.bindTexture(target, textures[texture]);
        gl.texSubImage3D(target, 0, 0, 0, layer, width, height, 1, format, type, image);
        makeLevels(gl, textures[texture], stack.side, layer);
      }
    },
    /** the stacks, then the tails */
    textures: () => textures,
    clear,
  };
}

function makeLevels(
  gl: WebGL2RenderingContext,
  texture: WebGLTexture,
  side: number,
  layer: number,
) {
  const [from, to] = [gl.createFramebuffer(), gl.createFramebuffer()];
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to);
  const point = gl.COLOR_ATTACHMENT0;
  for (let size = side, level = 0; size > SMALLEST_SIDE; size /= 2, level += 1) {
    gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, point, texture, level, layer);
    gl.framebufferTextureLayer(gl.DRAW_FRAMEBUFFER, point, texture, level + 1, layer);
    const half = size / 2;
    gl.blitFramebuffer(0, 0, size, size, 0, 0, half, half, gl.COLOR_BUFFER_BIT, gl.LINEAR);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(from);
  gl.deleteFramebuffer(to);
}

/** the blocks that a card reads, and what it calls them */
function blocksOf(gl: WebGL2RenderingContext): { kind: BlockKind; solid: number; clear: number } {
  const computers = gl.getExtension("WEBGL_compressed_texture_s3tc");
  if (computers) {
    const { COMPRESSED_RGB_S3TC_DXT1_EXT: solid, COMPRESSED_RGBA_S3TC_DXT5_EXT: clear } = computers;
    return { kind: "bc", solid, clear };
  }
  const phones = gl.getExtension("WEBGL_compressed_texture_etc");
  if (phones) {
    const { COMPRESSED_RGB8_ETC2: solid, COMPRESSED_RGBA8_ETC2_EAC: clear } = phones;
    return { kind: "etc", solid, clear };
  }
  return { kind: "plain", solid: gl.RGBA8, clear: gl.RGBA8 };
}
