// Draws what is on the stage on something nobody sees, in pieces: a phone has no room for a large picture with smooth
// edges at once. Each piece is drawn twice as wide and high as it is needed, and then made smaller, which smooths
// what is finer than a pixel.
import { isSoftware } from "../scene/card.ts";
import type { View } from "../scene/view.ts";
import type { LentStage } from "../viewer/player.ts";
import type { Sheet } from "../viewer/renderer.ts";
import { type Cutout, partOf, type Size, sizeOf, viewOf } from "./cutout.ts";

/** a piece is drawn so many times wider and higher */
const FINER = 2;
/** the card draws so many spots of each pixel where it is on an edge. A processor has no time for that */
const SPOTS = 4;
/** the card is asked after so many ms whether it is done */
const LOOKS_AGAIN = 3;

/** what a picture shows */
export interface Shot {
  view: View;
  cutout: Cutout;
  size: Size;
  /** the stage's width by its height */
  aspect: number;
  /** A small picture is drawn from fewer triangles, and the figure is a little thinner in it. This one gets those of
   *  a picture whose longer side has so many pixels */
  asLargeAs?: number;
}

/** where a piece goes in the picture, from its left and from below. The bytes are good until the next piece */
export type OnPiece = (pixels: Uint8ClampedArray, place: Size & { x: number; y: number }) => void;

export type Studio = ReturnType<typeof createStudio>;

/** `side` is how wide and high a piece may be */
export function createStudio({ renderer, sceneNow, triangles }: LentStage, side: number) {
  const { gl } = renderer;
  const large = { width: side * FINER, height: side * FINER };
  const spots = isSoftware(gl) ? 0 : Math.min(SPOTS, gl.getParameter(gl.MAX_SAMPLES));
  const drawn = createSheet(gl, large, { spots, hasDepth: true });
  const smooth = spots > 0 ? createSheet(gl, large) : drawn;
  const small = createSheet(gl, { width: side, height: side });
  const bytes = gl.createBuffer();
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, bytes);
  gl.bufferData(gl.PIXEL_PACK_BUFFER, side * side * 4, gl.STREAM_READ);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  const pixels = new Uint8ClampedArray(side * side * 4);

  /** the scene, seen through a cutout, in the lower left corner of the sheet */
  function drawPiece(shot: Shot, { width, height }: Size) {
    const { view, cutout, size, aspect, asLargeAs } = shot;
    const { height: tall } = asLargeAs ? sizeOf(cutout, aspect, asLargeAs) : size;
    const high = (tall * FINER * 2) / (cutout.high - cutout.low);
    renderer.draw({
      ...sceneNow(),
      view: viewOf(view, cutout, { width: high * aspect, height: high }),
      effort: { triangles, isMoving: false },
      sheet: { ...drawn, width, height },
    });
  }

  /** from one sheet to another */
  function copy(from: Sheet, to: Sheet, [size, into]: [Size, Size], filter: number) {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.framebuffer);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.framebuffer);
    const all = [0, 0, size.width, size.height, 0, 0, into.width, into.height] as const;
    gl.blitFramebuffer(...all, gl.COLOR_BUFFER_BIT, filter);
  }

  async function read({ width, height }: Size) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, small.framebuffer);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, bytes);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    await allDrawn(gl);
    const read = pixels.subarray(0, width * height * 4);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, bytes);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, read);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    return read;
  }

  return {
    /** Draws a picture and hands on its pixels as the card has them, piece by piece. The page has its turn in between,
     *  and may draw on the canvas */
    async draw(shot: Shot, onPiece: OnPiece) {
      const { cutout, size } = shot;
      for (let y = 0; y < size.height; y += side) {
        for (let x = 0; x < size.width; x += side) {
          const piece = {
            width: Math.min(side, size.width - x),
            height: Math.min(side, size.height - y),
          };
          const twice = { width: piece.width * FINER, height: piece.height * FINER };
          const box = { left: x, low: y, right: x + piece.width, high: y + piece.height };
          const part = { ...shot, cutout: partOf(cutout, size, box), size: piece };
          drawPiece(part, twice);
          if (smooth !== drawn) {
            copy(drawn, smooth, [twice, twice], gl.NEAREST);
          }
          copy(smooth, small, [twice, piece], gl.LINEAR);
          onPiece(await read(piece), { x, y, ...piece });
        }
      }
    },
    /** Draws it all as one small piece, but as sharp as if it were large: what is missing for that is then on its way */
    prepare(shot: Shot) {
      const { width, height } = shot.size;
      const share = Math.min(1, side / Math.max(width, height));
      drawPiece(shot, { width: Math.ceil(width * share), height: Math.ceil(height * share) });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return !renderer.isWaiting();
    },
    clear() {
      for (const { clear } of new Set([drawn, smooth, small])) {
        clear();
      }
      gl.deleteBuffer(bytes);
    },
  };
}

interface Making {
  spots: number;
  hasDepth: boolean;
}

function createSheet(
  gl: WebGL2RenderingContext,
  { width, height }: Size,
  { spots, hasDepth }: Making = { spots: 0, hasDepth: false },
) {
  const framebuffer = gl.createFramebuffer();
  const stores: WebGLRenderbuffer[] = [];
  const add = (attachment: number, format: number) => {
    const store = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, store);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, spots, format, width, height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, attachment, gl.RENDERBUFFER, store);
    stores.push(store);
  };

  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  add(gl.COLOR_ATTACHMENT0, gl.RGBA8);
  if (hasDepth) {
    add(gl.DEPTH_STENCIL_ATTACHMENT, gl.DEPTH24_STENCIL8);
  }
  const isWhole = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (!isWhole) {
    throw new Error("nothing to draw on");
  }
  return {
    framebuffer,
    width,
    height,
    clear() {
      gl.deleteFramebuffer(framebuffer);
      for (const store of stores) {
        gl.deleteRenderbuffer(store);
      }
    },
  };
}

/** waits until the card has done all it was asked for, without holding up the page */
async function allDrawn(gl: WebGL2RenderingContext) {
  const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  do {
    await new Promise((resolve) => setTimeout(resolve, LOOKS_AGAIN));
    if (!done || gl.isContextLost()) {
      throw new Error("the graphics card is gone");
    }
  } while (gl.getSyncParameter(done, gl.SYNC_STATUS) !== gl.SIGNALED);
  gl.deleteSync(done);
}
