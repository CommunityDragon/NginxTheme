// Draws a model from its light form: each part from the shortest list of triangles that looks right from where the
// camera is, with pictures as large as they show. What is missing for that is asked for from the worker, and what
// is there stands in for it.
import {
  CLEAR,
  CLEAR_FRONT,
  FULL,
  PLAIN,
  type Stance,
  WHOLE,
} from "../../../lib/character/body.ts";
import type { MeshPart } from "../../../lib/character/skn.ts";
import {
  createDetail,
  type Detail,
  NONE,
  type Place,
  placesOf,
} from "../../../lib/light-model/detail.ts";
import { createLightPictures, type PictureRoom } from "../../../lib/light-model/pictures.ts";
import type { OpenLightModel } from "../../../lib/light-model/protocol.ts";
import type { LightCard } from "../../../lib/light-model/reader.ts";
import { createTriangles, type Triangles } from "../../../lib/light-model/triangles.ts";
import { isSoftware } from "../../../lib/scene/card.ts";
import { createShader, type Shader } from "../../../lib/scene/graphics.ts";
import { IDENTITY } from "../../../lib/scene/matrix.ts";
import type { PictureUse, Surface } from "../../../lib/scene/surface.ts";
import type { Painter } from "../../../lib/viewer/renderer.ts";
import type { LightFigure } from "./light.ts";
import {
  contourVertex,
  LIGHT_BODY,
  LIGHT_CONTOUR,
  LIGHT_LIT,
  LIGHT_PAINTED,
  paintedVertex,
  surfaceVertex,
  UNITS,
} from "./light-shaders.ts";
import { LINE, lampOf, standOf } from "./painter.ts";

const MEGABYTE = 1 << 20;

/** What the larger pictures may take: a processor draws few pixels, and unpacks all that it draws from. A phone has
 *  nothing finer than its blocks */
const ROOMS: Record<"least" | "processor" | "phone" | "computer", PictureRoom> = {
  least: { bytes: 4 * MEGABYTE, shares: { 64: 0.1, 128: 0.25, 256: 0.65 } },
  processor: { bytes: 10 * MEGABYTE, shares: { 64: 0.1, 128: 0.25, 256: 0.65 } },
  phone: { bytes: 24 * MEGABYTE, shares: { 64: 0.05, 128: 0.12, 256: 0.33, 512: 0.5 } },
  computer: {
    bytes: 192 * MEGABYTE,
    shares: { 64: 0.02, 128: 0.03, 256: 0.05, 512: 0.2, 1024: 0.7 },
  },
};

/** an error of so many pixels does not show; a processor has no time for less */
const ERRORS = { processor: 1, card: 0.35 };
/** the worker gets a new list of what is missing after so many ms, while something moves */
const WISHES_LAST = 100;

/** what stands in for a picture that a part does not have: it changes nothing */
const BLANKS: Record<PictureUse | "plain", number[]> = {
  colour: [255, 255, 255, 255],
  metal: [255, 255, 255, 255],
  relief: [128, 128, 255, 255],
  shade: [255, 255, 255, 255],
  glow: [255, 255, 255, 255],
  plain: PLAIN,
};

const USES = Object.keys(UNITS) as PictureUse[];

type Look = "body" | "painted" | "lit" | "contour";

interface Options {
  isPhone: boolean;
  /** a model was too much for the device before */
  isLeast: boolean;
  /** its models have surfaces; others are drawn as League's champions are */
  hasSurfaces: boolean;
  hasContours: boolean;
  /** the worker has to know what the card takes */
  onCard(card: LightCard): void;
  /** something has arrived that makes the picture better */
  onArrived(): void;
}

/** a model on the card */
interface Loaded {
  figure: LightFigure;
  model: OpenLightModel;
  /** the number of each part */
  numbers: Map<MeshPart, number>;
  places: Place[];
  detail: Detail;
  triangles: Triangles;
}

/** the place it is drawn at and its surface, for one of a list */
type Dressed = [place: number, surface: Surface];

export function createLightPainter(
  gl: WebGL2RenderingContext,
  { isPhone, isLeast, hasSurfaces, hasContours, onCard, onArrived }: Options,
): Painter<LightFigure> {
  const pictures = createLightPictures(gl);
  const hasNoCard = isSoftware(gl);
  const room = ROOMS[isLeast ? "least" : roomOf(hasNoCard, isPhone)];
  const error = hasNoCard ? ERRORS.processor : ERRORS.card;
  const shaders = new Map<string, Shader>();
  const blanks = Object.fromEntries(
    Object.entries(BLANKS).map(([use, color]) => [use, blankStack(gl, color)]),
  ) as Record<keyof typeof BLANKS, WebGLTexture>;
  const nothing = { vertices: gl.createVertexArray(), buffers: [] };
  let loaded: Loaded | undefined;
  /** the longest list that was asked for, and when pictures were asked for last */
  let askedList = 0;
  let wishedAt = 0;
  let isWaiting = false;
  onCard(pictures.card);

  /** what a model that has none of them never needs is not made */
  function shaderFor(look: Look, hasJoints: boolean) {
    const key = `${look} ${hasJoints}`;
    const known = shaders.get(key);
    if (known) {
      return known;
    }
    const shader = createShader(gl, ...sourcesOf(look, hasJoints));
    shaders.set(key, shader);
    gl.useProgram(shader.program);
    gl.uniform1i(shader.uniform("pose"), 1);
    for (const use of USES) {
      gl.uniform1i(shader.uniform(use), UNITS[use]);
    }
    return shader;
  }

  function startWith(look: Look, { model }: Loaded, { view }: Stance) {
    const shader = shaderFor(look, model.joints.length > 0);
    gl.useProgram(shader.program);
    gl.uniformMatrix4fv(shader.uniform("view"), false, view.viewProjection);
    gl.uniform4fv(shader.uniform("room"), model.place);
    gl.uniform3fv(shader.uniform("picture"), model.spot);
    return shader;
  }

  /** binds the pictures of a surface, and says where they lie */
  function bind(shader: Shader, surface: Surface, uses: PictureUse[]) {
    const layers = [0, 0, 0, 0];
    for (const use of uses) {
      const number = surface.pictures[use];
      const isPlain = !hasSurfaces && number === undefined;
      const { texture, layer, isInBlocks } =
        number === undefined
          ? { texture: blanks[isPlain ? "plain" : use], layer: 0, isInBlocks: false }
          : pictures.placeOf(number);
      gl.activeTexture(gl.TEXTURE0 + UNITS[use]);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
      if (use === "glow") {
        gl.uniform1f(shader.uniform("glowLayer"), layer);
      } else {
        layers[["colour", "metal", "relief", "shade"].indexOf(use)] = layer;
      }
      if (use === "relief") {
        gl.uniform1f(shader.uniform("isInBlocks"), Number(isInBlocks));
      }
    }
    gl.uniform4fv(shader.uniform("layers"), layers);
  }

  /** the triangles of a part at one of its places: all of them, or only those that are solid or clear */
  function drawPlace(shader: Shader, on: Loaded, i: number, which: "all" | "solid" | "clear") {
    const { places, detail, model, triangles } = on;
    const { part, matrix, isMirrored } = places[i];
    // a longer list that is on its way
    const list = Math.min(detail.lists[i], triangles.count() - 1);
    const [first, solid, clear] = model.parts[part].runs[list];
    const start = which === "clear" ? first + solid : first;
    const count = { all: solid + clear, solid, clear }[which];
    if (count === 0) {
      return;
    }
    if (model.joints.length === 0) {
      gl.uniformMatrix4fv(shader.uniform("world"), false, matrix ?? IDENTITY);
    }
    gl.frontFace(isMirrored ? gl.CW : gl.CCW);
    triangles.draw(list, start, count);
  }

  // ---- surfaces ----

  function drawSurface(on: Loaded, [i, surface]: Dressed, stance: Stance) {
    const { tint, rough, metal, relief, glow, isPainted, look, cut, isOneSided } = surface;
    const shader = startWith(isPainted ? "painted" : "lit", on, stance);
    const [red, green, blue, solid] = tint;
    const shown = [red, green, blue].map((share) => share ** (1 / 2.4));
    gl.uniform4fv(shader.uniform("tint"), isPainted ? [...shown, solid] : tint);
    gl.uniform1f(shader.uniform("cut"), { solid: 0, cut, clear: -1 }[look]);
    if (!isPainted) {
      gl.uniform3f(shader.uniform("body"), rough, metal, relief);
      gl.uniform3fv(shader.uniform("glowing"), lampOf(glow));
      gl.uniform3fv(shader.uniform("eye"), stance.view.eye);
      gl.uniformMatrix3fv(shader.uniform("stand"), false, standOf(stance.view));
    }
    bind(shader, surface, isPainted ? ["colour"] : USES);
    setSides(isOneSided);
    drawPlace(shader, on, i, "all");
    setSides(false);
  }

  const setSides = (isOneSided: boolean) =>
    isOneSided ? gl.enable(gl.CULL_FACE) : gl.disable(gl.CULL_FACE);

  /** a line around every part that is painted */
  function drawContours(on: Loaded, inked: Dressed[], stance: Stance) {
    const shader = startWith("contour", on, stance);
    gl.uniform3fv(shader.uniform("line"), LINE);
    setSides(true);
    gl.cullFace(gl.FRONT);
    for (const [i, surface] of inked) {
      bind(shader, surface, ["colour"]);
      drawPlace(shader, on, i, "all");
    }
    gl.cullFace(gl.BACK);
    setSides(false);
  }

  /** first what is solid, then what shines through: it needs what is behind it */
  function drawSurfaces(on: Loaded, dressed: Dressed[], stance: Stance) {
    const solid = dressed.filter(([, { look }]) => look !== "clear");
    for (const one of solid) {
      drawSurface(on, one, stance);
    }
    const inked = solid.filter(
      ([, { isPainted, look }]) => hasContours && isPainted && look === "solid",
    );
    if (inked.length > 0) {
      drawContours(on, inked, stance);
    }

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    for (const one of dressed.filter(([, { look }]) => look === "clear")) {
      drawSurface(on, one, stance);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  // ---- League's look ----

  /** the parts as far as they are so solid */
  function drawBodyPass(on: Loaded, dressed: Dressed[], stance: Stance, range: number[]) {
    const shader = startWith("body", on, stance);
    gl.uniform2fv(shader.uniform("range"), range);

    let last: Surface | undefined;
    for (const [i, surface] of dressed) {
      const { look, cut, isOneSided } = surface;
      // a part may stand in a hundred places, one after the other
      if (surface !== last) {
        bind(shader, surface, ["colour"]);
        setSides(isOneSided);
        last = surface;
      }
      const least = { solid: 0, cut, clear: -1 }[look];
      if (range === WHOLE) {
        gl.uniform1f(shader.uniform("cut"), Math.max(0, least));
        drawPlace(shader, on, i, "solid");
      }
      if (look === "clear") {
        gl.uniform1f(shader.uniform("cut"), least);
        drawPlace(shader, on, i, "clear");
      }
    }
    setSides(false);
  }

  /** as lib/character/body.ts does it */
  function drawBody(on: Loaded, dressed: Dressed[], stance: Stance) {
    drawBodyPass(on, dressed, stance, WHOLE);
    const clear = dressed.filter(([, { look }]) => look === "clear");
    if (clear.length === 0) {
      return;
    }
    gl.colorMask(false, false, false, false);
    drawBodyPass(on, clear, stance, CLEAR_FRONT);
    gl.colorMask(true, true, true, true);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthFunc(gl.LEQUAL);
    drawBodyPass(on, clear, stance, CLEAR);
    gl.depthFunc(gl.LESS);
    gl.disable(gl.BLEND);
  }

  // ---- what is missing ----

  function ask(on: Loaded, longest: number, isMoving: boolean) {
    if (longest > askedList) {
      askedList = longest;
      on.figure.reader.askShape(longest);
    }
    const now = performance.now();
    if (!isMoving || now - wishedAt >= WISHES_LAST) {
      wishedAt = now;
      const wishes = pictures.wishes(isMoving);
      isWaiting = wishes.length > 0 || longest >= on.triangles.count();
      on.figure.reader.wish(wishes);
    }
  }

  function clear() {
    loaded?.triangles.clear();
    pictures.clear();
    loaded = undefined;
    askedList = 0;
  }

  return {
    add(figure) {
      clear();
      const { model } = figure.reader;
      const places = placesOf(model);
      const on: Loaded = {
        figure,
        model,
        numbers: new Map(figure.mesh.parts.map((part, number) => [part, number])),
        places,
        detail: createDetail(model, places),
        triangles: createTriangles(gl, model),
      };
      loaded = on;

      const isGone = () => loaded !== on;
      figure.reader.read(pictures.card, {
        onShape(shape) {
          if (!isGone()) {
            on.triangles.add(shape);
            onArrived();
          }
        },
        onTails(tails) {
          if (!isGone()) {
            pictures.open(model, tails, room);
            onArrived();
          }
        },
        onPicture(picture) {
          if (!isGone()) {
            pictures.set(picture);
            onArrived();
          }
          figure.reader.giveBack(picture.levels[0].buffer);
        },
        onImage(image) {
          if (!isGone()) {
            pictures.setImage(image);
            onArrived();
          }
        },
      });
      return nothing;
    },

    draw(_, stance) {
      const on = loaded;
      const { effort } = stance;
      if (!on || !effort || on.triangles.count() === 0 || !pictures.isOpen()) {
        isWaiting = on !== undefined;
        return;
      }
      const { model, figure, numbers, places, detail } = on;
      const { surfaces: worn } = model.colours[figure.colour()];
      const shown = new Set(stance.parts.map((part) => numbers.get(part)));
      const { high, triangles, isMoving } = effort;
      const wanted = { view: stance.view, high, error, triangles };
      const longest = detail.choose((part) => shown.has(part), wanted);

      pictures.begin();
      const dressed: Dressed[] = [];
      places.forEach(({ part, scale }, i) => {
        if (detail.lists[i] !== NONE) {
          const surface = model.surfaces[worn[part]];
          pictures.ask(surface, model.parts[part].span * scale * detail.pixels[i]);
          dressed.push([i, surface]);
        }
      });
      if (hasSurfaces) {
        drawSurfaces(on, dressed, stance);
      } else {
        drawBody(on, dressed, stance);
      }
      gl.frontFace(gl.CCW);
      gl.bindVertexArray(null);
      gl.activeTexture(gl.TEXTURE0);
      ask(on, longest, isMoving);
    },
    isWaiting: () => isWaiting,
    clear,
  };
}

function roomOf(hasNoCard: boolean, isPhone: boolean) {
  if (hasNoCard) {
    return "processor";
  }
  return isPhone ? "phone" : "computer";
}

function sourcesOf(look: Look, hasJoints: boolean): [vertex: string, fragment: string] {
  switch (look) {
    case "painted":
      return [paintedVertex(hasJoints), LIGHT_PAINTED];
    case "contour":
      return [contourVertex(hasJoints), LIGHT_CONTOUR];
    case "lit":
      return [surfaceVertex(hasJoints), LIGHT_LIT];
    default:
      return [surfaceVertex(hasJoints), LIGHT_BODY(FULL)];
  }
}

/** a stack with one picture of one pixel */
function blankStack(gl: WebGL2RenderingContext, color: number[]) {
  const texture = gl.createTexture();
  const target = gl.TEXTURE_2D_ARRAY;
  gl.bindTexture(target, texture);
  gl.texStorage3D(target, 1, gl.RGBA8, 1, 1, 1);
  const [format, type] = [gl.RGBA, gl.UNSIGNED_BYTE];
  gl.texSubImage3D(target, 0, 0, 0, 0, 1, 1, 1, format, type, Uint8Array.from(color));
  return texture;
}
