// Draws running effects with WebGL. Flat particles go to the graphics card in one list a frame, meshes
// one by one. Everything about an effect is in the game's left-handed space; the picture is mirrored
// on its way to the screen, as the model's files are when they are read (bytes.ts).

import { createPose, SKINNING, setPose, uploadMesh } from "../character/rig.ts";
import type { Skeleton } from "../character/skl.ts";
import type { Mesh, MeshPart } from "../character/skn.ts";
import { isSoftware, smallerFilter } from "../scene/card.ts";
import {
  colorTexture,
  createShader,
  createVertices,
  dropMesh,
  INPUTS,
  imageTexture,
  type MeshBuffers,
  type Shader,
} from "../scene/graphics.ts";
import { type Matrix, MIRROR, multiply } from "../scene/matrix.ts";
import { createUnseen, showAll } from "../scene/unseen.ts";
import type { View } from "../scene/view.ts";
import {
  type Emitter,
  isSeen,
  type Layer,
  STENCIL_NUMBERS,
  type Stencil,
  StencilMode,
} from "./definition.ts";
import {
  addParticles,
  beamEnds,
  createVertexList,
  type Look,
  lookOf,
  placeOf,
  VERTEX_SIZE,
  type VertexList,
} from "./geometry.ts";
import type { ScbMesh } from "./scb.ts";
import { type EffectRun, type EmitterRun, type Particle, sizeOf } from "./simulation.ts";
import { identity, lengthOf, mirrored, setLookAlong, setMove } from "./space.ts";

/** a mesh with joints a particle wears */
export interface SkinnedMesh {
  mesh: Mesh;
  skeleton: Skeleton;
  parts: MeshPart[];
  /** its joints' matrices at an age (motion.ts skinMatrices) */
  matricesAt(age: number): Float32Array;
  /** where a joint is at an age, in the game's space */
  jointAt(name: string, age: number): Matrix | undefined;
}

/** the files effects are made of. Each is undefined until it is here; what never comes stays so */
export interface Assets {
  image(file: string): ImageBitmap | undefined;
  mesh(file: string): ScbMesh | undefined;
  skinned(emitter: Emitter): SkinnedMesh | undefined;
}

/** the model the effects are on, for the ones that draw it once more in a look of their own */
export interface Wearer {
  buffers: MeshBuffers;
  matrices: Float32Array;
  /** the parts an effect draws of it, when it asks for some by name */
  partsFor(emitter: Emitter): MeshPart[];
}

/** what one picture needs to know */
export interface Scene {
  runs: EffectRun[];
  assets: Assets;
  view: View;
  wearer: Wearer | undefined;
  /** the height of the floor what is about to touch it fades into. None where the ground is not flat */
  floor?: number;
  /** the number that is written all over the picture before the effects write theirs (Stencil), 0 unless
   *  it is given */
  written?: number;
  /** the picture is one of many that have to follow each other: where the processor draws, some of the effects are
   *  drawn coarser or left out. How many pixels it is high */
  hurry?: { high: number };
}

export interface Painter {
  /** the effects that lie on the ground, which the model stands on. The first of the two */
  drawGround(scene: Scene): void;
  /** all others, over the model */
  drawAir(scene: Scene): void;
  /** takes what the effects are made of off the card */
  clear(): void;
}

// ---- the shaders ----

const VARYINGS = `
VARYING vec2 baseAt;
VARYING vec2 stillAt;
VARYING vec2 multAt;
VARYING vec2 spotAt;
VARYING vec2 swatchAt;
VARYING vec4 shadeAt;
VARYING float glowAt;
VARYING vec3 placeAt;`;

/** particles that come as finished triangles */
const FLAT_VERTEX = `
in vec3 position;
in vec2 uv;
in vec2 stillUv;
in vec2 multUv;
in vec2 spot;
in vec2 swatch;
in vec4 tint;
uniform mat4 view;
${VARYINGS.replaceAll("VARYING", "out")}
void main() {
  baseAt = uv;
  stillAt = stillUv;
  multAt = multUv;
  spotAt = spot;
  swatchAt = swatch;
  shadeAt = tint;
  glowAt = 0.0;
  placeAt = position;
  gl_Position = view * vec4(position, 1.0);
}`;

/** a particle's mesh; with joints it goes through their matrices first */
const meshVertex = (isSkinned: boolean) => `
in vec3 position;
in vec3 normal;
in vec2 uv;
in vec4 shade;
${isSkinned ? SKINNING : ""}
uniform mat4 view;
uniform mat4 world;
uniform vec3 eye;
uniform mat3x2 baseUv;
uniform mat3x2 stillUv;
uniform mat3x2 multUv;
uniform vec2 spot;
uniform vec2 swatch;
uniform vec4 tint;
uniform float glow;
${VARYINGS.replaceAll("VARYING", "out")}
void main() {
  mat4 place = ${isSkinned ? "world * skinning()" : "world"};
  vec4 where = place * vec4(position, 1.0);
  vec3 corner = vec3(uv, 1.0);
  baseAt = baseUv * corner;
  stillAt = stillUv * corner;
  multAt = multUv * corner;
  spotAt = spot;
  swatchAt = swatch;
  shadeAt = shade * tint;
  vec3 facing = normalize(mat3(place) * normal + vec3(0.0, 0.000001, 0.0));
  float front = abs(dot(facing, normalize(eye - where.xyz)));
  // a small number is a thin line around the shape, a large one covers nearly all of it
  glowAt = glow > 0.0 ? 1.0 - pow(front, glow) : 0.0;
  placeAt = where.xyz;
  gl_Position = view * where;
}`;

const FRAGMENT = `
precision highp float;
${VARYINGS.replaceAll("VARYING", "in")}
uniform sampler2D base;
uniform sampler2D mult;
uniform sampler2D spare;
uniform sampler2D colors;
uniform bool hasMult;
/** 0: nothing, 1: a texture of colours, 2: that one at the second layer's place, 3: dissolving */
uniform int spareUse;
uniform bool hasColors;
uniform vec4 erosionMixer;
uniform vec3 erosionEdges;
uniform vec4 colorMixer;
uniform vec3 rim;
uniform float cutoff;
uniform bool isSolid;
uniform vec3 eye;
/** the floor's height, how close to it a particle starts to fade, and over how long a way */
uniform vec3 floorFade;
/** its colours are mixed in as they are, whatever its strength */
uniform bool isMixed;
out vec4 color;

/** how much is left of what the floor behind it is about to cut off */
float nearFloor() {
  vec3 ray = placeAt - eye;
  if (floorFade.z <= 0.0 || ray.y >= 0.0) return 1.0;
  float gap = (floorFade.x - placeAt.y) / ray.y * length(ray);
  return clamp((gap - floorFade.y) / floorFade.z, 0.0, 1.0);
}

void main() {
  vec4 texel = vec4(texture(base, baseAt).rgb, texture(base, stillAt).a);
  if (hasColors) {
    texel.rgb = texture(colors, vec2(dot(texel, colorMixer) + swatchAt.x, swatchAt.y)).rgb;
  }
  vec4 look = texel * shadeAt;
  if (hasMult) look *= texture(mult, multAt);
  if (spareUse == 1) look *= texture(spare, spotAt);
  if (spareUse == 2) look *= texture(spare, multAt);
  if (spareUse == 3) {
    float height = dot(texture(spare, baseAt), erosionMixer);
    float fadeIn = max(erosionEdges.x, 0.0001);
    float fadeOut = max(erosionEdges.z, 0.0001);
    float start = spotAt.x * (1.0 + fadeIn) - fadeIn;
    float end = spotAt.x + erosionEdges.y;
    look.a *= smoothstep(start, start + fadeIn, height) * (1.0 - smoothstep(end, end + fadeOut, height));
  }
  look.rgb += rim * glowAt;
  float left = nearFloor();
  look *= vec4(vec3(isMixed ? left : 1.0), left);
  if (look.a < cutoff) discard;
  color = isSolid ? vec4(look.rgb, 1.0) : look;
}`;

// ---- blending ----

/** the game's numbers for the ways a particle mixes with what is behind it. Not listed: 0 and 4, which
 *  add their light to it */
const Blend = { alpha: 1, subtract: 2, solid: 3, premultiplied: 5, min: 6, max: 7 };

/** the ways that do not weigh the colours by the particle's strength */
const MIXED = new Set([Blend.subtract, Blend.premultiplied]);

/** which of two emitters of the same pass comes first */
const BLEND_ORDER = [1, 2, 1, 0, 2, 2, 2, 2];

/** the canvas lies on the page, so its own strength (alpha) counts too: light adds nothing to it */
function setBlend(gl: WebGL2RenderingContext, blend: number) {
  const { ZERO, ONE, SRC_ALPHA, ONE_MINUS_SRC_ALPHA, ONE_MINUS_SRC_COLOR, FUNC_ADD } = gl;
  const equations: Record<number, number> = { [Blend.min]: gl.MIN, [Blend.max]: gl.MAX };
  gl.blendEquationSeparate(equations[blend] ?? FUNC_ADD, FUNC_ADD);
  switch (blend) {
    case Blend.alpha:
      gl.blendFuncSeparate(SRC_ALPHA, ONE_MINUS_SRC_ALPHA, ONE, ONE_MINUS_SRC_ALPHA);
      break;
    case Blend.subtract:
      gl.blendFuncSeparate(ZERO, ONE_MINUS_SRC_COLOR, ZERO, ONE);
      break;
    case Blend.solid:
      gl.blendFunc(ONE, ZERO);
      break;
    case Blend.premultiplied:
      gl.blendFunc(ONE, ONE_MINUS_SRC_ALPHA);
      break;
    default:
      gl.blendFuncSeparate(SRC_ALPHA, ONE, ZERO, ONE);
  }
}

function setStencil(gl: WebGL2RenderingContext, { mode }: Stencil, number: number) {
  if (mode === 0) {
    gl.disable(gl.STENCIL_TEST);
    return;
  }
  const isWriting = mode === StencilMode.write || mode === StencilMode.writeOutside;
  const test = { [StencilMode.write]: gl.ALWAYS, [StencilMode.inside]: gl.EQUAL }[mode];
  gl.enable(gl.STENCIL_TEST);
  gl.stencilFunc(test ?? gl.NOTEQUAL, number, STENCIL_NUMBERS - 1);
  gl.stencilOp(gl.KEEP, gl.KEEP, isWriting ? gl.REPLACE : gl.KEEP);
}

/** gives every name a number of its own, from the highest down, as the game does */
function createNumbers() {
  const known = new Map<number, number>();
  return {
    of(number: number) {
      if (number < STENCIL_NUMBERS) {
        return number;
      }
      const own = known.get(number) ?? (STENCIL_NUMBERS - 1 - known.size) % STENCIL_NUMBERS;
      known.set(number, own);
      return own;
    },
  };
}

/** an emitter and everywhere it runs now */
interface Group {
  emitter: Emitter;
  sources: { run: EffectRun; source: EmitterRun }[];
}

/** some vertices of the list */
interface Range {
  first: number;
  count: number;
}

/** a mesh to draw particles as */
interface Figure {
  shader: Shader;
  buffers: MeshBuffers;
  /** without joints */
  isPlain: boolean;
  draw(run: EffectRun, particle: Particle, size: number[]): void;
}

/** the pixels that a piece of a ribbon is long at least, where the processor is in a hurry */
const PIECE = 3;

/** the texture units */
const UNITS = { base: 0, mult: 1, spare: 2, colors: 3, pose: 4 };

export function createPainter(gl: WebGL2RenderingContext): Painter {
  const flat = createShader(gl, FLAT_VERTEX, FRAGMENT);
  const plain = createShader(gl, meshVertex(false), FRAGMENT);
  const skinned = createShader(gl, meshVertex(true), FRAGMENT);
  const unseen = createUnseen<Emitter>(gl);
  /** what has been drawn before */
  const known = new Set<Emitter>();
  const white = colorTexture(gl, [255, 255, 255, 255]);
  const pose = createPose(gl);
  const samplers = createSamplers(gl);
  const card = createCard(gl);
  const { vertices, buffer } = createFlatVertices(gl);
  const list = createVertexList();
  const numbers = createNumbers();
  // meshes without colours of their own
  gl.vertexAttrib4f(INPUTS.shade, 1, 1, 1, 1);

  const bind = (unit: number, texture: WebGLTexture, edge: Layer["edge"]) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.bindSampler(unit, samplers[edge]);
  };

  /** the emitter's textures on the card; undefined while one is on its way */
  function texturesOf(emitter: Emitter, assets: Assets) {
    const files = filesOf(emitter);
    // a new texture goes in the unit that is active: not in the one that holds the pose
    gl.activeTexture(gl.TEXTURE0 + UNITS.base);
    const textures = files.map((file) => {
      const image = file ? assets.image(file) : undefined;
      return image ? card.texture(image) : undefined;
    });
    const isReady = files.every((file, i) => file === "" || textures[i] !== undefined);
    return isReady ? textures.map((texture) => texture ?? white) : undefined;
  }

  /** gives a shader the emitter's look; false while its textures are not here */
  function setLook({ uniform }: Shader, emitter: Emitter, { assets, view, floor }: Scene) {
    const textures = texturesOf(emitter, assets);
    if (!textures) {
      return false;
    }
    const { base, mult, ramp, erosion, palette, rim, blend, floorFade } = emitter;
    bind(UNITS.base, textures[0], base.edge);
    bind(UNITS.mult, textures[1], mult.edge);
    bind(UNITS.spare, textures[2], erosion?.map.edge ?? "clamp");
    bind(UNITS.colors, textures[3], "clamp");
    for (const [name, unit] of Object.entries(UNITS)) {
      gl.uniform1i(uniform(name), unit);
    }

    const hasMult = mult.file !== "";
    let spareUse = 0;
    if (erosion) {
      spareUse = 3;
    } else if (ramp.file && (isFlat(emitter) || !hasMult)) {
      spareUse = hasMult ? 2 : 1;
    }
    gl.uniform1i(uniform("hasMult"), Number(hasMult));
    gl.uniform1i(uniform("spareUse"), spareUse);
    gl.uniform1i(uniform("hasColors"), Number(palette !== undefined));
    gl.uniform4fv(uniform("erosionMixer"), erosion?.mixer ?? [0, 0, 0, 0]);
    const { featherIn = 0, width = 0, featherOut = 0 } = erosion ?? {};
    gl.uniform3f(uniform("erosionEdges"), featherIn, width, featherOut);
    gl.uniform4fv(uniform("colorMixer"), palette?.mixer ?? [0, 0, 0, 0]);
    gl.uniform3fv(uniform("rim"), rim?.color ?? [0, 0, 0]);
    gl.uniform1f(uniform("cutoff"), emitter.cutoff);
    gl.uniform1i(uniform("isSolid"), Number(blend === Blend.solid));
    gl.uniform3fv(uniform("eye"), view.eye);
    const fading = floor === undefined ? 0 : floorFade.length;
    gl.uniform3f(uniform("floorFade"), floor ?? 0, floorFade.begin, fading);
    gl.uniform1i(uniform("isMixed"), Number(MIXED.has(blend)));
    return true;
  }

  function setState(emitter: Emitter) {
    const [slope, units] = emitter.bias;
    setBlend(gl, emitter.blend);
    setStencil(gl, emitter.stencil, numbers.of(emitter.stencil.number));
    gl.colorMask(!emitter.isBlank, !emitter.isBlank, !emitter.isBlank, !emitter.isBlank);
    gl.depthMask(emitter.blend === Blend.solid);
    gl.depthFunc(emitter.isSeenThrough ? gl.ALWAYS : gl.LEQUAL);
    gl.polygonOffset(slope, units);
  }

  // ---- flat particles ----

  /** puts the groups' particles in the list and says where each group's are */
  function fill(groups: Group[], { view, hurry }: Scene) {
    const sight = { ...view, grain: hurry && grainOf(view, hurry.high) };
    list.count = 0;
    const ranges = new Map<Group, Range>();
    for (const group of groups) {
      const first = list.count;
      if (isFlat(group.emitter)) {
        for (const { run, source } of group.sources) {
          addParticles(list, run, source, sight);
        }
      }
      ranges.set(group, { first, count: list.count - first });
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, filled(list), gl.STREAM_DRAW);
    return ranges;
  }

  function drawFlat(emitter: Emitter, scene: Scene, range: Range) {
    gl.useProgram(flat.program);
    if (setLook(flat, emitter, scene)) {
      gl.uniformMatrix4fv(flat.uniform("view"), false, scene.view.viewProjection);
      gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(vertices);
      gl.drawArrays(gl.TRIANGLES, range.first, range.count);
    }
  }

  // ---- meshes ----

  /** what an emitter's particles are drawn as; undefined while it is on its way */
  function figureOf(emitter: Emitter, scene: Scene): Figure | undefined {
    const { assets, wearer } = scene;
    if (emitter.shape === "overlay") {
      return wearer && wornFigure(emitter, wearer);
    }
    const mesh = assets.mesh(emitter.mesh.plain);
    if (mesh) {
      return plainFigure(emitter, mesh, scene);
    }
    const own = assets.skinned(emitter);
    return own && ownFigure(emitter, own, scene);
  }

  const plainFigure = (emitter: Emitter, mesh: ScbMesh, scene: Scene): Figure => ({
    shader: plain,
    buffers: card.plain(mesh),
    isPlain: true,
    draw({ place }, particle, size) {
      const world =
        emitter.shape === "beamMesh"
          ? worldBetween(beamEnds(emitter, place), size, mesh)
          : worldOf(emitter, particle, size, scene);
      gl.uniformMatrix4fv(plain.uniform("world"), false, world);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.vertexCount);
    },
  });

  /** the model itself once more */
  function wornFigure(emitter: Emitter, { buffers, matrices, partsFor }: Wearer): Figure {
    const parts = partsFor(emitter);
    setPose(gl, matrices);
    return {
      shader: skinned,
      buffers,
      isPlain: false,
      draw: (_, __, size) => drawParts(sized(identity(), size), parts),
    };
  }

  const ownFigure = (emitter: Emitter, own: SkinnedMesh, scene: Scene): Figure => ({
    shader: skinned,
    buffers: card.skinned(own),
    isPlain: false,
    draw(_, particle, size) {
      setPose(gl, own.matricesAt(particle.age));
      drawParts(worldOf(emitter, particle, size, scene), own.parts);
    },
  });

  function drawParts(world: Matrix, parts: MeshPart[]) {
    // the vertices and joints of these files are already mirrored
    gl.uniformMatrix4fv(skinned.uniform("world"), false, multiply(world, MIRROR));
    for (const { indexCount, firstIndex } of parts) {
      gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_INT, firstIndex * 4);
    }
  }

  function drawMeshes({ emitter, sources }: Group, scene: Scene) {
    gl.activeTexture(gl.TEXTURE0 + UNITS.pose);
    gl.bindTexture(gl.TEXTURE_2D, pose);
    gl.bindSampler(UNITS.pose, null);
    const figure = figureOf(emitter, scene);
    if (!figure) {
      return;
    }
    const { shader, buffers, isPlain, draw } = figure;
    gl.useProgram(shader.program);
    if (!setLook(shader, emitter, scene)) {
      return;
    }

    // the pose is written to the unit that is active
    gl.activeTexture(gl.TEXTURE0 + UNITS.pose);
    gl.uniformMatrix4fv(shader.uniform("view"), false, scene.view.viewProjection);
    gl.uniform1f(shader.uniform("glow"), emitter.rim?.width ?? 0);
    setCulling(emitter, isPlain);
    gl.bindVertexArray(buffers.vertices);
    for (const { run, source } of sources) {
      for (const particle of source.particles) {
        setParticle(shader, lookOf(run, emitter, particle));
        draw(run, particle, sizeOf(emitter, particle, run.scale));
      }
    }
  }

  /** a plain mesh shows its outer sides only, unless its emitter says otherwise */
  function setCulling({ isTwoSided }: Emitter, isPlain: boolean) {
    if (isTwoSided) {
      gl.disable(gl.CULL_FACE);
    } else {
      gl.enable(gl.CULL_FACE);
      // mirroring turns the triangles of a plain mesh over; the others were turned back when read
      gl.frontFace(isPlain ? gl.CW : gl.CCW);
    }
  }

  function setParticle({ uniform }: Shader, { uvs, color, spot, swatch }: Look) {
    gl.uniformMatrix3x2fv(uniform("baseUv"), false, uvs.base);
    gl.uniformMatrix3x2fv(uniform("stillUv"), false, uvs.still);
    gl.uniformMatrix3x2fv(uniform("multUv"), false, uvs.mult);
    gl.uniform4fv(uniform("tint"), color);
    gl.uniform2fv(uniform("spot"), spot);
    gl.uniform2fv(uniform("swatch"), swatch);
  }

  // ---- a picture ----

  function drawLayer(scene: Scene, isOnGround: boolean) {
    const hurry = isSoftware(gl) ? scene.hurry : undefined;
    const all = groupsOf(scene.runs, isOnGround);
    const groups = hurry ? inTurn(all, scene.assets) : all;
    if (groups.length === 0) {
      return;
    }

    const own = { ...scene, view: seenFromGame(scene.view), hurry };
    const show = hurry ? unseen.draw : showAll;
    const ranges = fill(groups, own);
    gl.enable(gl.BLEND);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    for (const group of groups) {
      const range = ranges.get(group);
      setState(group.emitter);
      if (range && range.count > 0) {
        show(group.emitter, () => drawFlat(group.emitter, own, range));
      } else if (!isFlat(group.emitter)) {
        show(group.emitter, () => drawMeshes(group, own));
      }
    }
    putBack();
  }

  /** The first time takes far longer than the others: a shader is made ready, and pictures go on the card. So only one
   *  that has never been drawn joins the others */
  function inTurn(groups: Group[], { image }: Assets) {
    const isHere = ({ emitter }: Group) =>
      filesOf(emitter)
        .map((file) => file === "" || image(file) !== undefined)
        .every(Boolean);
    // all of them are asked, so that their files come together
    const ready = groups.filter(isHere);
    const next = ready.find(({ emitter }) => !known.has(emitter));
    if (next) {
      known.add(next.emitter);
    }
    return ready.filter(({ emitter }) => known.has(emitter));
  }

  /** leaves the card as the model's renderer expects it */
  function putBack() {
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.disable(gl.STENCIL_TEST);
    gl.colorMask(true, true, true, true);
    gl.blendEquation(gl.FUNC_ADD);
    gl.frontFace(gl.CCW);
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);
    for (const unit of Object.values(UNITS)) {
      gl.bindSampler(unit, null);
    }
    gl.activeTexture(gl.TEXTURE0);
  }

  return {
    drawGround(scene) {
      gl.clearStencil(numbers.of(scene.written ?? 0));
      gl.clear(gl.STENCIL_BUFFER_BIT);
      drawLayer(scene, true);
    },
    drawAir: (scene) => drawLayer(scene, false),
    clear() {
      card.clear();
      unseen.clear();
      known.clear();
    },
  };
}

const SHAPED = new Set(["mesh", "overlay", "beamMesh"]);
const isFlat = ({ shape }: Emitter) => !SHAPED.has(shape);

const seenFromGame = ({ viewProjection, right, up, eye }: View): View => ({
  viewProjection: multiply(viewProjection, MIRROR),
  right: mirrored(right),
  up: mirrored(up),
  eye: mirrored(eye),
});

/** the pictures it wears, "" where it has none of a kind */
const filesOf = ({ base, mult, ramp, erosion, palette }: Emitter) => [
  base.file,
  mult.file,
  erosion?.map.file ?? ramp.file,
  palette?.file ?? "",
];

/** how long a piece of a ribbon is at least, for each unit that it is away */
function grainOf({ viewProjection }: View, high: number) {
  const zoom = Math.hypot(viewProjection[1], viewProjection[5], viewProjection[9]);
  return (PIECE * 2) / (high * zoom);
}

const filled = ({ values, count }: VertexList) => values.subarray(0, count * VERTEX_SIZE);

/** every emitter that has something to show, in the order they are drawn */
function groupsOf(runs: EffectRun[], isOnGround: boolean): Group[] {
  const groups = new Map<Emitter, Group>();
  const collect = (run: EffectRun) => {
    for (const source of run.emitters) {
      const { emitter, particles } = source;
      if (particles.length > 0 && isSeen(emitter) && emitter.isOnGround === isOnGround) {
        const group = groups.get(emitter) ?? { emitter, sources: [] };
        group.sources.push({ run, source });
        groups.set(emitter, group);
      }
      for (const { children } of particles) {
        children.forEach(collect);
      }
    }
    run.orphans.forEach(collect);
  };
  runs.forEach(collect);

  const rank = ({ emitter: { blend } }: Group) => BLEND_ORDER[blend] ?? BLEND_ORDER.length;
  return [...groups.values()].sort(
    (one, other) =>
      one.emitter.pass - other.emitter.pass ||
      rank(one) - rank(other) ||
      one.emitter.renderFlags - other.emitter.renderFlags,
  );
}

function sized(matrix: Matrix, size: number[]): Matrix {
  for (let k = 0; k < 12; k += 1) {
    matrix[k] *= size[k >> 2];
  }
  return matrix;
}

/** where a particle's mesh goes: its own place and size, or turned to the camera */
function worldOf(emitter: Emitter, { world }: Particle, size: number[], { view }: Scene): Matrix {
  const { yaw, pitch, isOnly } = emitter.aim;
  if (!yaw && !pitch) {
    return sized(world.slice(), size);
  }

  const place = placeOf(world);
  const ahead = view.eye.map((value, k) => value - place[k]);
  // a plain mesh shows the camera its back, one with joints its front
  const side = emitter.mesh.plain ? -1 : 1;
  const way = [
    yaw ? ahead[0] * side : 0,
    pitch ? ahead[1] * side : 0,
    yaw ? ahead[2] * side : side,
  ];
  const aim = setLookAlong(identity(), way);
  aim.set(place, 12);
  if (isOnly) {
    return sized(aim, size);
  }
  const own = world.slice();
  own.set([0, 0, 0], 12);
  return sized(multiply(aim, own), size);
}

/** a mesh stretched from one end of a beam to the other; its size only counts across and up */
function worldBetween(
  [source, target]: number[][],
  [wide, high]: number[],
  { depth: [first, last] }: ScbMesh,
): Matrix {
  const along = target.map((value, k) => value - source[k]);
  const long = lengthOf(along) / Math.max(0.001, last - first);
  const world = setLookAlong(identity(), along);
  const start = source.map((value, k) => value - world[8 + k] * first * long);
  return setMove(sized(world, [wide, high, long]), start);
}

function createSamplers(gl: WebGL2RenderingContext): Record<Layer["edge"], WebGLSampler> {
  const create = (wrap: number) => {
    const sampler = gl.createSampler();
    gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_S, wrap);
    gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_T, wrap);
    gl.samplerParameteri(sampler, gl.TEXTURE_MIN_FILTER, smallerFilter(gl));
    gl.samplerParameteri(sampler, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return sampler;
  };
  return {
    repeat: create(gl.REPEAT),
    mirror: create(gl.MIRRORED_REPEAT),
    clamp: create(gl.CLAMP_TO_EDGE),
  };
}

/** What is on the graphics card already. A picture that is there is no longer in the page: the picture is only what it
 *  is known by */
function createCard(gl: WebGL2RenderingContext) {
  const textures = new Map<ImageBitmap, WebGLTexture>();
  const meshes = new Map<ScbMesh | Mesh, MeshBuffers>();
  const known = <Key extends object, Value>(kept: Map<Key, Value>, key: Key, make: () => Value) => {
    const value = kept.get(key) ?? make();
    kept.set(key, value);
    return value;
  };
  return {
    texture: (image: ImageBitmap) =>
      known(textures, image, () => {
        const texture = imageTexture(gl, image);
        image.close();
        return texture;
      }),
    plain: (mesh: ScbMesh) => known(meshes, mesh, () => uploadPlain(gl, mesh)),
    skinned: ({ mesh, skeleton }: SkinnedMesh) =>
      known(meshes, mesh, () => uploadMesh(gl, mesh, skeleton)),
    clear() {
      for (const texture of textures.values()) {
        gl.deleteTexture(texture);
      }
      for (const buffers of meshes.values()) {
        dropMesh(gl, buffers);
      }
      textures.clear();
      meshes.clear();
    },
  };
}

function uploadPlain(gl: WebGL2RenderingContext, mesh: ScbMesh): MeshBuffers {
  const { floats, upload, done } = createVertices(gl);
  floats(INPUTS.position, mesh.positions, 3);
  floats(INPUTS.normal, mesh.normals, 3);
  floats(INPUTS.uv, mesh.uvs, 2);
  upload(gl.ARRAY_BUFFER, mesh.colors);
  gl.enableVertexAttribArray(INPUTS.shade);
  gl.vertexAttribPointer(INPUTS.shade, 4, gl.UNSIGNED_BYTE, true, 0, 0);
  return done();
}

function createFlatVertices(gl: WebGL2RenderingContext) {
  const vertices = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(vertices);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);

  let at = 0;
  for (const [place, size] of [
    [INPUTS.position, 3],
    [INPUTS.uv, 2],
    [INPUTS.stillUv, 2],
    [INPUTS.multUv, 2],
    [INPUTS.spot, 2],
    [INPUTS.swatch, 2],
    [INPUTS.tint, 4],
  ]) {
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, size, gl.FLOAT, false, VERTEX_SIZE * 4, at * 4);
    at += size;
  }
  gl.bindVertexArray(null);
  return { vertices, buffer };
}
