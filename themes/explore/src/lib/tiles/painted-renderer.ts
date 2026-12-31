// Draws a painted map from its tiles with WebGL 2: like renderer.ts, for maps whose light is a picture, whose pictures
// are worn in many ways, and where one sees through more than glass. What the lists are made of is in painted-plan.ts.
import { isSoftware, openCard, smallerFilter } from "../scene/card.ts";
import { createCorner } from "../scene/corner.ts";
import { createShader, type Shader } from "../scene/graphics.ts";
import type { Matrix } from "../scene/matrix.ts";
import { createCardPictures } from "./card-pictures.ts";
import { createCardPieces, numberTexture } from "./card-pieces.ts";
import {
  createPaintedPlan,
  type DrawList,
  type PaintedPlan,
  SHADER_BITS,
  Style,
  shadersFor,
} from "./painted-plan.ts";
import {
  BACKDROP_FRAGMENT,
  BACKDROP_VERTEX,
  PAINTED_ATTRIBUTES,
  paintedShader,
} from "./painted-shaders.ts";
import {
  PAINTED_OFFSETS,
  type Painted,
  type PictureTable,
  type Tree,
  VERTEX_BYTES,
  VERTEX_OFFSETS,
} from "./protocol.ts";
import type { CanvasLook, Room } from "./renderer.ts";
import { PICTURES_WIDE } from "./shaders.ts";

/** the texture units: the pictures, their light, the colours of the ground, and the tables */
const UNITS = { stack: 0, paint: 1, earth: 2, frames: 3, pictures: 4, colors: 5 };
/** for each picture its layer, how much alpha it needs, and its row of colours */
const WEAR_NUMBERS = 4;
/** what stands at a slant is sharper with it */
const ANISOTROPY = 8;
/** a decal is this much nearer than what it lies on: a step for how steep that is, and some for its place */
const DECAL = { slope: -1, steps: -2 };
/** and what hides something nearer than its own soft edges */
const NEARER = { slope: 0, steps: -1 };

/** the colours of the ground, which bushes take */
export interface GroundColors {
  /** the picture of the whole ground from above */
  picture: number;
  /** what the place on the map, x and z in metres, is multiplied with, and then what is added: that is where it is
   *  on the picture */
  place: number[];
}

/** what a picture has besides the map */
export interface PaintedLook {
  /** the colours behind the map, 0 to 1: over the middle and at the edges */
  backdrop: { middle: number[]; edge: number[] };
  ground?: GroundColors;
  /** draws what stands on the map: after what one does not see through, and before the rest */
  drawFigures?(): void;
  /** draws what plays over it all */
  drawEffects?(): void;
}

export type PaintedRenderer = NonNullable<ReturnType<typeof createPaintedRenderer>>;

/** undefined for a browser without WebGL 2 */
export function createPaintedRenderer(
  canvas: HTMLCanvasElement,
  { isSmooth, isClear = false }: CanvasLook,
) {
  const context = openCard(canvas, {
    alpha: isClear,
    antialias: isSmooth,
    // some effects draw into it where others show
    stencil: true,
    powerPreference: "high-performance",
  });
  if (!context) {
    return undefined;
  }
  const gl = context;
  const backdrop = createShader(gl, BACKDROP_VERTEX, BACKDROP_FRAGMENT);
  const nothing = gl.createVertexArray();
  const stacked = createCardPictures(gl);
  const pieces = createCardPieces(gl, setInputs);
  const corner = createCorner(canvas);
  const shaders = new Map<number, Shader>();
  const samplers = new Map<number, WebGLSampler>();
  let map: (Painted & { table: WebGLTexture; rows: WebGLTexture; wear: Uint16Array }) | undefined;

  function shaderFor(style: number) {
    const known = shaders.get(style & SHADER_BITS);
    if (known) {
      return known;
    }
    const { vertex, fragment } = paintedShader(style);
    const shader = createShader(gl, vertex, fragment);
    gl.useProgram(shader.program);
    for (const [name, unit] of Object.entries(UNITS)) {
      gl.uniform1i(shader.uniform(name), unit);
    }
    shaders.set(style & SHADER_BITS, shader);
    return shader;
  }

  /** how a picture goes on past its edges */
  function samplerFor(style: number) {
    const ends = style & (Style.endsAcross | Style.endsDown);
    let sampler = samplers.get(ends);
    if (!sampler) {
      const wrap = (bit: number) => ((ends & bit) === 0 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      sampler = gl.createSampler();
      gl.samplerParameteri(sampler, gl.TEXTURE_MIN_FILTER, smallerFilter(gl));
      gl.samplerParameteri(sampler, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_S, wrap(Style.endsAcross));
      gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_T, wrap(Style.endsDown));
      const sharp = isSoftware(gl) ? null : gl.getExtension("EXT_texture_filter_anisotropic");
      if (sharp) {
        gl.samplerParameterf(sampler, sharp.TEXTURE_MAX_ANISOTROPY_EXT, ANISOTROPY);
      }
      samplers.set(ends, sampler);
    }
    return sampler;
  }

  // ---- memory ----

  /** what a vertex is made of. Whole numbers where that is possible: some cards would keep a second list for them
   *  as fractions */
  function setInputs(bytes: number) {
    const { place, uv: onPicture, facing, lightPicture, lightUv } = PAINTED_ATTRIBUTES;
    const isLit = bytes > VERTEX_BYTES;
    for (const input of isLit
      ? [place, onPicture, facing, lightPicture, lightUv]
      : [place, onPicture, facing]) {
      gl.enableVertexAttribArray(input);
    }
    gl.vertexAttribIPointer(place, 4, gl.UNSIGNED_SHORT, bytes, VERTEX_OFFSETS.place);
    gl.vertexAttribPointer(onPicture, 2, gl.UNSIGNED_SHORT, true, bytes, VERTEX_OFFSETS.uv);
    gl.vertexAttribPointer(facing, 2, gl.UNSIGNED_BYTE, true, bytes, PAINTED_OFFSETS.facing);
    if (isLit) {
      const { lightPicture: painter, lightUv: onLight } = PAINTED_OFFSETS;
      gl.vertexAttribIPointer(lightPicture, 1, gl.UNSIGNED_SHORT, bytes, painter);
      gl.vertexAttribPointer(lightUv, 2, gl.UNSIGNED_SHORT, true, bytes, onLight);
    }
  }

  /** asks for all the memory that a map gets, and makes its shaders */
  function open({ pages, triangles, stacks }: Room, pictures: PictureTable, tree: Tree) {
    clear();
    const { painted } = tree;
    if (!painted) {
      throw new Error("not a painted map");
    }
    const { vertexBytes, colors } = painted;
    pieces.open({ pages, triangles, vertexBytes });
    stacked.open(stacks);
    const { sides, cuts } = pictures;
    const height = Math.ceil((sides.length + 1) / PICTURES_WIDE);
    const wear = new Uint16Array(height * PICTURES_WIDE * WEAR_NUMBERS);
    cuts.forEach((cut, picture) => {
      wear[picture * WEAR_NUMBERS + 1] = cut;
      wear[picture * WEAR_NUMBERS + 2] = pictures.colors?.[picture] ?? 0;
    });

    // red, green and blue of a tint and an overlay become a row of two pixels
    const count = colors.length / 6;
    const pixels = Float32Array.from({ length: count * 8 }, (_, i) =>
      i % 4 < 3 ? colors[Math.floor(i / 8) * 6 + (i % 8 > 3 ? 3 : 0) + (i % 4)] : 1,
    );
    const rows = numberTexture(gl, gl.RGBA32F, [2, count]);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 2, count, gl.RGBA, gl.FLOAT, pixels);
    map = {
      ...painted,
      table: numberTexture(gl, gl.RGBA16UI, [PICTURES_WIDE, height]),
      rows,
      wear,
    };
    shadersFor(tree).forEach(shaderFor);
  }

  function clear() {
    if (map) {
      gl.deleteTexture(map.table);
      gl.deleteTexture(map.rows);
      pieces.clear();
      stacked.clear();
      map = undefined;
    }
  }

  // ---- filling it ----

  function setPlan(plan: PaintedPlan, layers: Uint16Array) {
    if (!map) {
      return;
    }
    pieces.setTriangles(plan.indices, plan.total());
    const { wear, table } = map;
    for (let picture = 0; picture < layers.length; picture += 1) {
      wear[picture * WEAR_NUMBERS] = layers[picture];
    }
    const height = wear.length / PICTURES_WIDE / WEAR_NUMBERS;
    const [format, type] = [gl.RGBA_INTEGER, gl.UNSIGNED_SHORT];
    gl.bindTexture(gl.TEXTURE_2D, table);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, PICTURES_WIDE, height, format, type, wear);
  }

  // ---- drawing ----

  /** binds what all lists of a picture share */
  function beginMap(plan: PaintedPlan, ground: GroundColors | undefined) {
    const bind = (
      unit: number,
      texture: WebGLTexture | undefined,
      target: number = gl.TEXTURE_2D,
    ) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(target, texture ?? null);
      gl.bindSampler(unit, null);
    };

    bind(UNITS.frames, pieces.frames());
    bind(UNITS.pictures, map?.table);
    bind(UNITS.colors, map?.rows);
    if (ground) {
      bind(UNITS.earth, stacked.textures()[plan.textureOf(ground.picture)], gl.TEXTURE_2D_ARRAY);
      gl.bindSampler(UNITS.earth, samplerFor(ENDS));
    }
    gl.bindSampler(UNITS.paint, samplerFor(ENDS));
    pieces.bind();
    // the space of the viewer mirrors the game's: what goes round one way there goes the other way here
    gl.frontFace(gl.CW);
  }

  /** draws lists one after the other, and changes only what is different from the one before */
  function createDrawer(matrix: Matrix, ground: GroundColors | undefined, least = 0) {
    const textures = stacked.textures();
    const ready = new Set<Shader>();
    let shader: Shader | undefined;
    let last: DrawList | undefined;
    /** the texture with the light that is bound */
    let painted = -1;

    function useShader(style: number) {
      const wanted = shaderFor(ground ? style : style & ~Style.onGround);
      if (wanted === shader || !map) {
        return;
      }
      shader = wanted;
      gl.useProgram(shader.program);
      if (ready.has(shader)) {
        return;
      }

      ready.add(shader);
      gl.uniformMatrix4fv(shader.uniform("view"), false, matrix);
      gl.uniform1f(shader.uniform("least"), least);
      if ((style & Style.lit) !== 0) {
        gl.uniform1f(shader.uniform("lightScale"), map.light.scale);
        gl.uniform3fv(shader.uniform("sun"), map.light.sun);
        gl.uniform3fv(shader.uniform("sunDirection"), map.light.direction);
      }
      if (ground && (style & Style.onGround) !== 0) {
        gl.uniform4fv(shader.uniform("ground"), ground.place);
        gl.uniform1f(shader.uniform("earthLayer"), map.wear[ground.picture * WEAR_NUMBERS]);
      }
    }

    return (list: DrawList) => {
      const { style, texture, light, start, count } = list;
      const changed = last ? style ^ last.style : -1;
      useShader(style);
      if ((changed & Style.twoSided) !== 0) {
        toggle(gl, gl.CULL_FACE, (style & Style.twoSided) === 0);
      }
      if ((changed & (Style.adds | Style.darkens | Style.clear)) !== 0) {
        setBlend(gl, style);
      }

      if ((style & Style.lit) !== 0 && light !== painted) {
        painted = light;
        gl.activeTexture(gl.TEXTURE0 + UNITS.paint);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, textures[light]);
      }
      if (texture !== last?.texture) {
        gl.activeTexture(gl.TEXTURE0 + UNITS.stack);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, textures[texture]);
      }
      if ((changed & ENDS) !== 0) {
        gl.bindSampler(UNITS.stack, samplerFor(style));
      }
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, start * 4);
      last = list;
    };
  }

  /** nothing of how the map is drawn is left for others */
  function endMap() {
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.frontFace(gl.CCW);
    for (const unit of [UNITS.stack, UNITS.paint, UNITS.earth]) {
      gl.bindSampler(unit, null);
    }
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);
  }

  function drawBackdrop({ middle, edge }: PaintedLook["backdrop"]) {
    gl.useProgram(backdrop.program);
    gl.uniform3fv(backdrop.uniform("middle"), middle);
    gl.uniform3fv(backdrop.uniform("edge"), edge);
    gl.bindVertexArray(nothing);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** What has soft edges is drawn twice: first the pixels that hide what is behind them, whatever comes first, and
   *  then its edges, over all that. The first ones stand a little nearer, so that they are not drawn again */
  function drawSeenThrough(
    { decals, soft, sheets }: ReturnType<PaintedPlan["lists"]>,
    drawer: (least?: number) => (list: DrawList) => void,
  ) {
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(DECAL.slope, DECAL.steps);
    decals.forEach(drawer());

    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.polygonOffset(NEARER.slope, NEARER.steps);
    soft.forEach(drawer(DENSE));

    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    const rest = drawer();
    soft.forEach(rest);
    sheets.forEach(rest);
  }

  function draw(plan: PaintedPlan | undefined, matrix: Matrix, look: PaintedLook) {
    const { ground, drawFigures, drawEffects } = look;
    const isThere = map !== undefined && plan !== undefined;
    const [wide, high] = [corner.wide(), corner.high()];
    gl.viewport(0, 0, wide, high);
    gl.scissor(0, 0, wide, high);
    gl.enable(gl.SCISSOR_TEST);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const lists = plan?.lists();
    if (isThere && lists) {
      beginMap(plan, ground);
      lists.solid.forEach(createDrawer(matrix, ground));
      endMap();
      drawFigures?.();
    }
    // which leaves the card as it needed it
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    if (!isClear) {
      drawBackdrop(look.backdrop);
    }

    if (isThere && lists) {
      beginMap(plan, ground);
      drawSeenThrough(lists, (least) => createDrawer(matrix, ground, least));
      endMap();
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      drawEffects?.();
    }
  }

  return {
    context: gl,
    blocks: stacked.blocks,
    isSoftware: isSoftware(gl),
    isUnpacked: stacked.isUnpacked,
    layers: stacked.layers,
    open,
    addTails: stacked.addTails,
    setPiece: pieces.setPiece,
    setPicture: stacked.set,
    createPlan: createPaintedPlan,
    setPlan,
    /** without a plan there is only what is behind the map */
    draw,
    /** makes the picture so many pixels large for a CSS pixel (corner.ts); how many it is high, and whether that is
     *  another size now */
    resize(density: number, most: number) {
      const isNew = corner.resize(density, most);
      return { height: corner.high(), isNew };
    },
    clear,
    dispose() {
      clear();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

/** nobody sees through a pixel from here on */
const DENSE = 0.9;
/** a picture that does not go on past its edges */
const ENDS = Style.endsAcross | Style.endsDown;

const toggle = (gl: WebGL2RenderingContext, what: number, isOn: boolean) =>
  isOn ? gl.enable(what) : gl.disable(what);

/** how what one sees through mixes with what is behind it */
function setBlend(gl: WebGL2RenderingContext, style: number) {
  if ((style & Style.darkens) !== 0) {
    gl.blendFuncSeparate(gl.DST_COLOR, gl.ZERO, gl.ZERO, gl.ONE);
  } else {
    const target = (style & Style.adds) === 0 ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE;
    gl.blendFuncSeparate(gl.SRC_ALPHA, target, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
}
