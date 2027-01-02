// What draws a canvas: a graphics card, or the processor where there is none or where it is not to be used. The
// processor needs far longer for a pixel, so it gets what costs least for each of them.

/** the names of programs that draw without a graphics card */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;

const known = new WeakMap<WebGL2RenderingContext, boolean>();

/** whether a card draws here, once somebody has asked */
let isThere: boolean | undefined;

/** The WebGL 2 of a canvas. Smooth edges (`antialias`) cost a picture that is kept four times, which is half of the
 *  time that the processor needs for one: only a graphics card makes them. Undefined for a browser that has no
 *  WebGL 2, or that takes it back in the same moment: Safari does, once its graphics have given up */
export function openCard(
  canvas: HTMLCanvasElement,
  options: WebGLContextAttributes,
): WebGL2RenderingContext | undefined {
  const smooth =
    options.antialias && hasCard()
      ? canvas.getContext("webgl2", { ...options, failIfMajorPerformanceCaveat: true })
      : undefined;
  const gl = smooth ?? canvas.getContext("webgl2", { ...options, antialias: false });
  return gl && !gl.isContextLost() ? gl : undefined;
}

/** Whether there is a card that draws. Some browsers say so when there is none, and others only have a name for what
 *  draws. A canvas keeps the first context it gets, so another one is asked */
export function hasCard() {
  if (isThere === undefined) {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    isThere = gl !== null && !gl.isContextLost() && !isSoftware(gl);
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  return isThere;
}

/** whether the processor draws */
export function isSoftware(gl: WebGL2RenderingContext) {
  let isIt = known.get(gl);
  if (isIt === undefined) {
    const details = gl.getExtension("WEBGL_debug_renderer_info");
    const name = gl.getParameter(details ? details.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    isIt = SOFTWARE.test(String(name));
    known.set(gl, isIt);
  }
  return isIt;
}

/** How a picture is read where it is drawn smaller than it is: from the two of its small copies that fit best, or
 *  from one of them, which takes half as long */
export const smallerFilter = (gl: WebGL2RenderingContext) =>
  isSoftware(gl) ? gl.LINEAR_MIPMAP_NEAREST : gl.LINEAR_MIPMAP_LINEAR;

/** has the texture that is bound read more often where it stands at a slant, which keeps it sharp there. The
 *  processor would need most of its time for that */
export function sharpen(gl: WebGL2RenderingContext, target: number, most: number) {
  const filter = isSoftware(gl) ? null : gl.getExtension("EXT_texture_filter_anisotropic");
  if (filter) {
    const limit = gl.getParameter(filter.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
    gl.texParameterf(target, filter.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(most, limit));
  }
}
