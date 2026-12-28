// Reads an effect of the game (a VfxSystemDefinitionData of a .bin.json): a set of emitters, each of
// which sends out particles that all look and move alike. What every field means and what it is when
// left out comes from the LoL Meta Wiki (https://meta-wiki.leaguetoolkit.dev).
//
// Everything in this folder keeps the game's own left-handed space, as these definitions are full of
// turns and directions; only the drawing mirrors it (painter.ts).

import { filePath } from "../character/material.ts";
import type { Matrix } from "../scene/matrix.ts";
import { nameHash } from "../scene/name-hash.ts";
import { type Curve, constant, readCurve, sumUp } from "./values.ts";

type Fields = Record<string, unknown>;

/** how a particle is drawn */
export type Shape =
  | "sprite"
  | "quad"
  | "ray"
  | "mesh"
  | "overlay"
  | "cameraTrail"
  | "trail"
  | "beam"
  /** a plain mesh stretched from one end of a beam to the other */
  | "beamMesh"
  /** a picture thrown on the floor below the particle */
  | "decal"
  | "none";

/** how a layer of texture moves over a particle */
export interface UvMotion {
  /** degrees over the particle's life, about the middle */
  turn: Curve;
  scale: Curve;
  offset: Curve;
  scroll: Curve;
  /** degrees a second */
  spin: Curve;
  /** what the particle's age adds up to */
  scrolled: Curve;
  spun: Curve;
  /** the scroll stops after one length of the texture instead of starting over */
  isClamped: boolean;
  /** columns and rows of pictures in the texture */
  grid: number[];
  flip: boolean[];
}

/** a texture and what happens past its edge */
export interface Layer {
  /** under game/, "" for none */
  file: string;
  edge: "repeat" | "mirror" | "clamp";
}

/** where a new particle is, from its emitter */
export type Spawn =
  | { kind: "point"; offset: Curve; turns: { angle: Curve; axis: number[] }[] }
  | { kind: "box"; size: number[]; isFilled: boolean }
  | { kind: "sphere"; radius: number; isFilled: boolean }
  | { kind: "cylinder"; radius: number; height: number; isFilled: boolean };

/** a force on every particle of an emitter */
export interface Field {
  kind: "push" | "pull" | "noise" | "drag" | "orbit";
  /** a push's direction, an orbit's axis, or where the force is */
  vector: Curve;
  radius: Curve;
  strength: Curve;
  /** a noise's kicks a second */
  frequency: Curve;
  axes: number[];
}

/** the mesh of a particle: a plain one, or one with joints and an animation */
export interface MeshFiles {
  plain: string;
  skinned: string;
  skeleton: string;
  animation: string;
  /** the parts to draw, by name, none for all; and the ones drawn even where the model hides them */
  parts: string[];
  partsAlways: string[];
}

/** what an emitter does with the numbers on the picture that others wrote there: some write their own,
 *  some are only drawn where one is or is not */
export const StencilMode = { write: 1, inside: 2, outside: 3, writeOutside: 4 };

/** the numbers there are; the rest of them is for names */
export const STENCIL_NUMBERS = 64;

export interface Stencil {
  /** one of StencilMode, 0 for none */
  mode: number;
  /** below STENCIL_NUMBERS, or the hash of a name */
  number: number;
}

export interface Emitter {
  name: string;

  // ---- when ----
  /** seconds from the effect's start; the end is one too, not a length */
  delay: number;
  end: number;
  period: number;
  activeFor: number;
  rate: Curve;
  /** [a, b]: a rate of a times the effect's speed plus b, instead of `rate`, up to `most` */
  rateBySpeed: { factors: number[]; most: number } | undefined;
  /** sends out its particles at once and only once */
  isBurst: boolean;
  hasLateStart: boolean;
  life: Curve;
  /** how long particles stay once the emitter is done, and whether that counts from then on */
  linger: number;
  lingerType: number;
  emitterLinger: number;

  // ---- where ----
  position: Curve;
  spawn: Spawn | undefined;
  /** the emitter's own frame inside the effect's */
  override: { move: number[]; turn: number[]; scale: number[] };
  /** born turned the way what carries the effect is, and kept turned that way */
  isTurnedAtBirth: boolean;
  isTurnedAlways: boolean;
  /** how much a particle goes along with what carries the effect */
  bind: Curve;

  // ---- motion ----
  birthVelocity: Curve;
  velocity: Curve;
  birthAcceleration: Curve;
  acceleration: Curve;
  birthDrag: Curve;
  drag: Curve;
  /** what the pull along the world's axes adds up to */
  fallen: Curve;
  fields: Field[];
  /** radians a second round the emitter */
  orbit: Curve;

  // ---- turn and size ----
  birthTurn: Curve;
  birthSpin: Curve;
  birthSpinUp: Curve;
  /** what the spin over life adds up to, undefined when it has none */
  spun: Curve | undefined;
  afterTurn: number[] | undefined;
  isAlongMotion: boolean;
  birthSize: Curve;
  size: Curve;
  isUniform: boolean;
  /** stretched by its speed: how much, and the least */
  stretch: { scale: number; least: number };

  // ---- look ----
  shape: Shape;
  mesh: MeshFiles;
  /** a mesh turned to the camera: sideways, up and down, and instead of its own turn */
  aim: { yaw: boolean; pitch: boolean; isOnly: boolean };
  /** a trail's or beam's texture: how long one length of it is, and its settings */
  ribbon: {
    tiling: Curve;
    cutoff: number;
    isPinned: boolean;
    isSmooth: boolean;
    isTailFirst: boolean;
    mode: number;
    /** how far a beam's two ends are from the effect and from its target */
    ends: number[][];
  };
  /** a decal's: its colour over its life, how far above the floor it is at its strongest, and over how
   *  long a way it fades from there on */
  decal: { color: Curve; range: number; fading: number };
  birthColor: Curve;
  color: Curve;
  tint: number[];
  base: Layer;
  baseMotion: UvMotion;
  mult: Layer;
  multMotion: UvMotion;
  /** all particles together, a second */
  scrollTogether: number[];
  /** the texture's own strength does not move with its colours */
  isAlphaStill: boolean;
  frames: { first: number; count: number; rate: number; birthRate: Curve; isRandom: boolean };
  /** a texture of colours, and what picks one of them, across and down */
  ramp: { file: string; types: number[]; scales: number[]; offsets: number[] };
  erosion: Erosion | undefined;
  palette: Palette | undefined;
  /** a mesh's glow at its edges: its colour and how wide it is */
  rim: { color: number[]; width: number } | undefined;
  blend: number;
  /** what is weaker than this is not drawn, 0 to 1 */
  cutoff: number;
  pass: number;
  isOnGround: boolean;
  isSeenThrough: boolean;
  /** it fades where it comes near the floor: from how close on, and over how long a way */
  floorFade: { begin: number; length: number };
  isTwoSided: boolean;
  bias: number[];
  /** the bits that decide which of two equal emitters is drawn first */
  renderFlags: number;
  stencil: Stencil;
  /** it hides what is behind it and has no colour itself */
  isBlank: boolean;

  /** effects every particle carries along: one of them, picked by `index`, or all, each on a joint of
   *  the particle's mesh */
  children: { names: string[]; index: Curve; isOnDeath: boolean; joints: string[] } | undefined;
}

/** a particle dissolving along a map: at a drive of 0 it is whole, at 1 it is gone */
export interface Erosion {
  drive: Curve;
  map: Layer;
  mixer: number[];
  featherIn: number;
  featherOut: number;
  width: number;
}

/** a texture of colours the base texture's brightness picks from */
export interface Palette {
  file: string;
  count: number;
  row: Curve;
  mixer: number[];
  across: Curve;
}

export interface Effect {
  name: string;
  emitters: Emitter[];
  /** applied to every particle, undefined for none */
  transform: Matrix | undefined;
  /** seconds it has been going when it is first seen */
  buildUp: number;
  /** a particle with drag eases to where it ends up, whatever the frame rate */
  isEased: boolean;
}

/** flags of an effect */
const EASED_DRAG = 0x100;
/** flags of an emitter's drawing */
const NO_DEPTH = 0x1;
/** quality tiers (importance) that the game's highest setting leaves out */
const LOW_QUALITY_ONLY = 4;
/** the game's cap on a linger that is not set: this much past the particle's life */
const LINGER_CAP = 10;
/** the least way over which a particle that faces the camera fades towards the floor */
const SPRITE_FADE = 20;

const SHAPES: Record<string, Shape> = {
  VfxPrimitiveCameraQuad: "sprite",
  VfxPrimitiveCameraUnitQuad: "sprite",
  VfxPrimitiveArbitraryQuad: "quad",
  VfxPrimitivePlanarProjection: "decal",
  VfxPrimitiveRay: "ray",
  VfxPrimitiveMesh: "mesh",
  VfxPrimitiveAttachedMesh: "overlay",
  VfxPrimitiveCameraTrail: "cameraTrail",
  VfxPrimitiveArbitraryTrail: "trail",
  VfxPrimitiveBeam: "beam",
  VfxPrimitiveNonRenderable: "none",
};

/** an object's fields by name in small letters: which letters are large changed over the patches */
const fieldsOf = (value: unknown): Fields =>
  Object.fromEntries(
    Object.entries((value ?? {}) as Fields).map(([name, field]) => [name.toLowerCase(), field]),
  );

const numberOf = (value: unknown, fallback = 0) => (typeof value === "number" ? value : fallback);

const flagOf = (value: unknown, fallback = false) =>
  value === undefined ? fallback : value === true || numberOf(value) !== 0;

const rowOf = (value: unknown, fallback: number[]) =>
  Array.isArray(value) ? (value as number[]) : fallback;

const fileOf = (value: unknown, kind?: string) =>
  typeof value === "string" ? filePath(value, kind) : "";

const listOf = (value: unknown) => (Array.isArray(value) ? (value as unknown[]) : []);

export function readEffect(definition: unknown): Effect {
  const fields = fieldsOf(definition);
  const transform = listOf(fields.transform).flat() as number[];
  return {
    name: String(fields.particlename ?? ""),
    emitters: listOf(fields.complexemitterdefinitiondata)
      .map((emitter) => fieldsOf(emitter))
      .filter(isUsed)
      .map(readEmitter),
    transform: transform.length === 16 ? turned(transform) : undefined,
    buildUp: numberOf(fields.builduptime),
    isEased: (numberOf(fields.flags) & EASED_DRAG) !== 0,
  };
}

/** a matrix stored row by row as the columns WebGL takes; the move is in either's last part */
function turned(rows: number[]): Matrix {
  // the game's vectors go in front of the matrix, so its rows are already the columns of ours
  return Float32Array.from(rows);
}

function isUsed(fields: Fields) {
  const filter = fieldsOf(fields.filtering);
  // an emitter that waits for a word of the game (a setting, a state) never gets it here
  const isWaiting =
    listOf(filter.keywordsrequired).length > 0 || listOf(filter.keywordsincluded).length > 0;
  // left in the file without anything to send out
  const isEmpty =
    !flagOf(fields.issingleparticle) &&
    readCurve(fields.rate, [0]).rows.every(([rate]) => rate === 0) &&
    !fields.flexrate &&
    !readRateBySpeed(fields);
  return (
    !flagOf(fields.disabled) &&
    !isWaiting &&
    !isEmpty &&
    numberOf(fields.importance, 2) !== LOW_QUALITY_ONLY &&
    numberOf(fields.colorblindvisibility) < 2 &&
    // bending what is behind it is all it does, and that takes a picture of the scene
    fields.distortiondefinition === undefined
  );
}

/** many emitters only carry other effects along: they have no picture, and would be plain white
 *  shapes. So would the ones with a material of their own, which particles are not drawn with */
export const isSeen = ({ shape, base }: Emitter) => shape !== "none" && base.file !== "";

function readEmitter(fields: Fields): Emitter {
  const isBurst = flagOf(fields.issingleparticle);
  const life = readCurve(fields.particlelifetime, [3]);
  const lives = life.rows.map(([seconds]) => seconds);
  // a particle with less than no time to live never goes
  const longest = Math.min(...lives) < 0 ? Number.POSITIVE_INFINITY : Math.max(...lives);
  const flags = numberOf(fields.miscrenderflags);

  return {
    name: String(fields.emittername ?? ""),
    ...readTiming(fields, isBurst, longest),
    rate: readCurve(fields.rate, [0]),
    rateBySpeed: readRateBySpeed(fields),
    isBurst,
    hasLateStart: flagOf(fields.hasvariablestarttime),
    life,
    ...readPlace(fields),
    ...readMotion(fields),
    ...readTurnAndSize(fields),
    ...readShape(fields),
    ...readLook(fields),
    blend: numberOf(fields.blendmode),
    cutoff: numberOf(fields.alpharef, 5) / 255,
    pass: numberOf(fields.pass),
    isOnGround: flagOf(fields.isgroundlayer),
    isSeenThrough: (flags & NO_DEPTH) !== 0,
    isTwoSided: flagOf(fields.disablebackfacecull),
    bias: rowOf(fields.depthbiasfactors, [0, 0]),
    renderFlags: flags,
    stencil: readStencil(fields),
    isBlank: flagOf(fields.writealphaonly),
    children: readChildren(fields.childparticlesetdefinition),
  };
}

export function readStencil(emitter: unknown): Stencil {
  const { stencilmode, stencilreferenceid: id, stencilref } = fieldsOf(emitter);
  return {
    mode: numberOf(stencilmode),
    number: id ? nameHash(String(id)) : numberOf(stencilref) % STENCIL_NUMBERS,
  };
}

function readTiming(fields: Fields, isBurst: boolean, longest: number) {
  const orNever = (value: unknown) =>
    typeof value === "number" && value >= 0 ? value : Number.POSITIVE_INFINITY;
  /** left out it is 0; there but empty it is as long as the game allows */
  const lingerOf = (value: unknown) =>
    value === null ? Number.POSITIVE_INFINITY : numberOf(value);
  let end = orNever(fields.lifetime);
  if (isBurst && end > longest + LINGER_CAP) {
    end = longest;
  }

  return {
    delay: numberOf(fields.timebeforefirstemission),
    end,
    period: orNever(fields.period),
    activeFor: orNever(fields.timeactiveduringperiod),
    linger: Math.min(
      lingerOf(fields.particlelinger),
      (Number.isFinite(longest) ? longest : 0) + LINGER_CAP,
    ),
    lingerType: numberOf(fields.particlelingertype),
    emitterLinger: lingerOf(fields.emitterlinger),
  };
}

function readRateBySpeed(fields: Fields) {
  const factors = readCurve(fields.ratebyvelocityfunction, [0, 0]).rows[0];
  return factors.some((factor) => factor !== 0)
    ? { factors, most: numberOf(fields.maximumratebyvelocity, 300) }
    : undefined;
}

function readPlace(fields: Fields) {
  return {
    position: readCurve(fields.emitterposition, [0, 0, 0]),
    spawn: readSpawn(fields.spawnshape),
    override: {
      move: rowOf(fields.translationoverride, [0, 0, 0]),
      turn: rowOf(fields.rotationoverride, [0, 0, 0]),
      scale: rowOf(fields.scaleoverride, [1, 1, 1]),
    },
    isTurnedAtBirth: flagOf(fields.islocalorientation, true),
    isTurnedAlways: flagOf(fields.particleislocalorientation),
    bind: readCurve(fields.bindweight, [0]),
  };
}

function readSpawn(value: unknown): Spawn | undefined {
  if (!value) {
    return undefined;
  }
  const fields = fieldsOf(value);
  const isFilled = (numberOf(fields.flags) & 1) !== 0;
  switch (fields.__type) {
    case "VfxShapeBox":
      return { kind: "box", size: rowOf(fields.size, [0, 0, 0]), isFilled };
    case "VfxShapeSphere":
      return { kind: "sphere", radius: numberOf(fields.radius), isFilled };
    case "VfxShapeCylinder":
      return {
        kind: "cylinder",
        radius: numberOf(fields.radius),
        height: numberOf(fields.height),
        isFilled,
      };
    default: {
      const offset = fields.emitoffset;
      const axes = listOf(fields.emitrotationaxes) as number[][];
      return {
        kind: "point",
        offset: Array.isArray(offset) ? constant(...offset) : readCurve(offset, [0, 0, 0]),
        turns: listOf(fields.emitrotationangles)
          .slice(0, axes.length)
          .map((angle, i) => ({ angle: readCurve(angle, [0]), axis: axes[i] })),
      };
    }
  }
}

function readMotion(fields: Fields) {
  const vector = (name: string) => readCurve(fields[name], [0, 0, 0]);
  return {
    birthVelocity: vector("birthvelocity"),
    velocity: vector("velocity"),
    birthAcceleration: vector("birthacceleration"),
    acceleration: vector("acceleration"),
    birthDrag: vector("birthdrag"),
    drag: vector("drag"),
    fallen: sumUp(sumUp(vector("worldacceleration"))),
    fields: readFields(fields.fieldcollectiondefinition),
    orbit: vector("birthorbitalvelocity"),
  };
}

/** the forces, in the order the game applies them */
function readFields(value: unknown): Field[] {
  const lists = fieldsOf(value);
  const read = (list: unknown, kind: Field["kind"], vector: string, strength: string) =>
    listOf(list).map((entry): Field => {
      const fields = fieldsOf(entry);
      return {
        kind,
        vector: readCurve(fields[vector], kind === "orbit" ? [0, 1, 0] : [0, 0, 0]),
        radius: readCurve(fields.radius, [0]),
        strength: readCurve(fields[strength], [0]),
        frequency: readCurve(fields.frequency, [0]),
        axes: rowOf(fields.axisfraction, [0, 0, 0]),
      };
    });
  return [
    ...read(lists.fieldaccelerationdefinitions, "push", "acceleration", ""),
    ...read(lists.fieldattractiondefinitions, "pull", "position", "acceleration"),
    ...read(lists.fieldnoisedefinitions, "noise", "position", "velocitydelta"),
    ...read(lists.fielddragdefinitions, "drag", "position", "strength"),
    ...read(lists.fieldorbitaldefinitions, "orbit", "direction", ""),
  ];
}

function readTurnAndSize(fields: Fields) {
  const vector = (name: string) => readCurve(fields[name], [0, 0, 0]);
  return {
    birthTurn: vector("birthrotation0"),
    birthSpin: vector("birthrotationalvelocity0"),
    birthSpinUp: vector("birthrotationalacceleration"),
    spun: flagOf(fields.isrotationenabled) ? sumUp(vector("rotation0")) : undefined,
    afterTurn: flagOf(fields.haspostrotateorientation)
      ? rowOf(fields.postrotateorientationaxis, [0, 0, 0])
      : undefined,
    isAlongMotion: flagOf(fields.isdirectionoriented),
    birthSize: readCurve(fields.birthscale0, [1, 1, 1]),
    size: readCurve(fields.scale0, [1, 1, 1]),
    isUniform: flagOf(fields.isuniformscale),
    stretch: {
      scale: numberOf(fields.directionvelocityscale),
      least: numberOf(fields.directionvelocityminscale, 1),
    },
  };
}

function readShape(fields: Fields) {
  const primitive = fieldsOf(fields.primitive);
  const type = String(primitive.__type ?? "VfxPrimitiveCameraQuad");
  const mesh = fieldsOf(primitive.mmesh);
  const ribbon = fieldsOf(primitive.mtrail ?? primitive.mbeam);
  const projection = fieldsOf(primitive.mprojection);
  const variants = listOf(mesh.manimationvariants) as string[];
  const shape = shapeOf(SHAPES[type] ?? "none", mesh.msimplemeshname !== undefined);

  return {
    shape,
    mesh: {
      plain: fileOf(mesh.msimplemeshname, "scb"),
      skinned: fileOf(mesh.mmeshname, "skn"),
      skeleton: fileOf(mesh.mmeshskeletonname, "skl"),
      animation: fileOf(variants[0] ?? mesh.manimationname, "anm"),
      parts: listOf(mesh.msubmeshestodraw).map(String),
      partsAlways: listOf(mesh.msubmeshestodrawalways).map(String),
    },
    aim: {
      yaw: flagOf(primitive.alignyawtocamera),
      pitch: flagOf(primitive.alignpitchtocamera),
      // a field whose name nobody has found yet
      isOnly: flagOf(primitive["{6aec9e7a}"]),
    },
    ribbon: {
      tiling: readCurve(ribbon.mbirthtilingsize, [0, 0, 0]),
      cutoff: numberOf(ribbon.mcutoff),
      isPinned: numberOf(ribbon.mmode) !== 0,
      isSmooth: numberOf(ribbon.msmoothingmode) > 0,
      isTailFirst: numberOf(ribbon.msmoothingmode) === 2,
      mode: numberOf(ribbon.mmode),
      ends: [
        rowOf(ribbon.mlocalspacesourceoffset, [0, 0, 0]),
        rowOf(ribbon.mlocalspacetargetoffset, [0, 0, 0]),
      ],
    },
    floorFade: readFloorFade(fields, shape),
    decal: {
      color: readCurve(projection.colormodulate, [1, 1, 1, 1]),
      range: numberOf(projection.myrange, 5),
      fading: numberOf(projection.mfading, 200),
    },
  };
}

/** a beam and a look the model wears may have a mesh of their own, which is drawn instead */
function shapeOf(shape: Shape, hasOwnMesh: boolean): Shape {
  const own: Partial<Record<Shape, Shape>> = { beam: "beamMesh", overlay: "mesh" };
  return (hasOwnMesh && own[shape]) || shape;
}

function readFloorFade(fields: Fields, shape: Shape): Emitter["floorFade"] {
  const soft = fieldsOf(fields.softparticleparams);
  if (flagOf(fields.isgroundlayer) || shape === "decal") {
    return { begin: 0, length: 0 };
  }
  // the game looks down on its particles. Seen from the side, the floor cuts the ones that face the
  // camera in a hard line, so these fade here even when the game lets them be
  const least = shape === "sprite" ? SPRITE_FADE : 0;
  return { begin: numberOf(soft.beginin), length: Math.max(least, numberOf(soft.deltain)) };
}

function readLook(fields: Fields) {
  const mult = fieldsOf(fields.texturemult);
  const erosion = fields.alphaerosiondefinition
    ? readErosion(fields.alphaerosiondefinition)
    : undefined;
  return {
    birthColor: readCurve(fields.birthcolor, [1, 1, 1, 1]),
    color: readCurve(fields.color, [1, 1, 1, 1]),
    tint: rowOf(fields.modulationfactor, [1, 1, 1, 1]),
    base: { file: fileOf(fields.texture), edge: edgeOf(fields.texaddressmodebase) },
    baseMotion: readUvMotion(fields, ""),
    mult: { file: fileOf(mult.texturemult), edge: edgeOf(mult.texaddressmodemult) },
    multMotion: readUvMotion(mult, "mult"),
    scrollTogether: rowOf(fields.emitteruvscrollrate, [0, 0]),
    isAlphaStill: numberOf(fields.uvmode) === 2,
    frames: {
      first: numberOf(fields.startframe),
      count: numberOf(fields.numframes, 1),
      rate: numberOf(fields.framerate),
      birthRate: readCurve(fields.birthframerate, [1]),
      isRandom: flagOf(fields.israndomstartframe),
    },
    ramp: {
      // the game leaves it out for a particle that dissolves
      file: erosion ? "" : fileOf(fields.particlecolortexture),
      types: [numberOf(fields.colorlookuptypex, 1), numberOf(fields.colorlookuptypey)],
      scales: rowOf(fields.colorlookupscales, [1, 1]),
      offsets: rowOf(fields.colorlookupoffsets, [0, 0]),
    },
    erosion,
    palette: readPalette(fields.palettedefinition),
    rim: readRim(fields.reflectiondefinition),
  };
}

/** the second layer has the first one's fields, most of them with "mult" at the end */
function readUvMotion(fields: Fields, suffix: "" | "mult"): UvMotion {
  const isMult = suffix === "mult";
  const pair = (name: string, fallback: number[]) => readCurve(fields[name + suffix], fallback);
  return {
    turn: pair("uvrotation", [0]),
    scale: pair("uvscale", [1, 1]),
    offset: pair("birthuvoffset", [0, 0]),
    scroll: pair("birthuvscrollrate", [0, 0]),
    spin: pair("birthuvrotaterate", [0]),
    scrolled: sumUp(
      readCurve(fields[isMult ? "particleintegrateduvscrollmult" : "particleuvscrollrate"], [0, 0]),
    ),
    spun: sumUp(
      readCurve(fields[isMult ? "particleintegrateduvrotatemult" : "particleuvrotaterate"], [0]),
    ),
    isClamped: flagOf(fields[`uvscrollclamp${suffix}`]),
    grid: rowOf(fields[`texdiv${suffix}`], [1, 1]),
    // "Filp" is how the game spells it
    flip: isMult
      ? [flagOf(fields.texturemultfilpu), flagOf(fields.texturemultfilpv)]
      : [flagOf(fields.textureflipu), flagOf(fields.textureflipv)],
  };
}

function edgeOf(mode: unknown): Layer["edge"] {
  const edges: Record<number, Layer["edge"]> = { 1: "mirror", 2: "clamp", 3: "clamp" };
  return edges[numberOf(mode)] ?? "repeat";
}

function readErosion(value: unknown): Erosion | undefined {
  const fields = fieldsOf(value);
  const file = fileOf(fields.erosionmapname);
  if (!file) {
    return undefined;
  }
  const mixer = readCurve(fields.erosionmapchannelmixer, [0, 0, 0, 1]);
  return {
    drive: readCurve(fields.erosiondrivecurve, [1]),
    map: { file, edge: edgeOf(fields.erosionmapaddressmode ?? 2) },
    mixer: mixer.rows[0],
    featherIn: numberOf(fields.erosionfeatherin, 0.1),
    featherOut: numberOf(fields.erosionfeatherout, 0.1),
    width: numberOf(fields.erosionslicewidth, 1.5),
  };
}

function readPalette(value: unknown): Palette | undefined {
  const fields = fieldsOf(value);
  const file = fileOf(fields.palettetexture);
  const count = numberOf(fields.palettecount, 1);
  if (!file || count < 1) {
    return undefined;
  }
  return {
    file,
    count,
    row: readCurve(fields.paletteselector, [0, 0, 0]),
    // "pallete" is how the game spells it
    mixer: readCurve(fields.palletesrcmixcolor, [0.299, 0.587, 0.114, 0]).rows[0],
    across: readCurve(fields.paletteuanimationcurve, [0]),
  };
}

function readRim(value: unknown) {
  const fields = fieldsOf(value);
  // the colour's fourth number is not used
  const color = rowOf(fields.fresnelcolor, [0, 0, 0]).slice(0, 3);
  return color.some((part) => part > 0)
    ? { color, width: 0.1 + 4.9 * numberOf(fields.fresnel, 1) }
    : undefined;
}

function readChildren(value: unknown): Emitter["children"] {
  const fields = fieldsOf(value);
  const names = listOf(fields.childrenidentifiers).map((child) => {
    const { effect, effectkey, effectname } = fieldsOf(child);
    return String(effect ?? effectkey ?? effectname ?? "");
  });
  return names.some(Boolean)
    ? {
        names,
        index: readCurve(fields.childrenprobability, [0]),
        isOnDeath: flagOf(fields.childemitondeath),
        joints: listOf(fields.bonetospawnat).map(String),
      }
    : undefined;
}
