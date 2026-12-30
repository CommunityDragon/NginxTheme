// Builds the flat particles of one emitter, as triangles in the world: quads turned to the camera or
// not, rays, trails and beams. Meshes are drawn one by one instead (painter.ts).

import type { Matrix } from "../scene/matrix.ts";
import type { View } from "../scene/view.ts";
import type { Emitter } from "./definition.ts";
import {
  type EffectRun,
  type EmitterRun,
  fractionOf,
  type Particle,
  sizeOf,
} from "./simulation.ts";
import { cross, dot, lengthOf, type Place, turnBy, unit } from "./space.ts";
import { type UvLayers, type UvMatrix, uvLayers } from "./uv.ts";
import { sample, sampleRandom } from "./values.ts";

/** numbers a vertex: place 3, uv 2, still uv 2, second layer's uv 2, spot 2, swatch 2, colour 4 */
export const VERTEX_SIZE = 17;

/** the neighbours on either side that a smooth ribbon's points are averaged with */
const SMOOTHED = 3;

/** a growing list of vertices */
export interface VertexList {
  values: Float32Array;
  /** vertices in it */
  count: number;
}

/** what the camera sees, and how finely */
export interface Sight extends View {
  /** how long a piece of a ribbon is at least, for each unit that it is away; all of them are drawn without it */
  grain?: number;
}

export const createVertexList = (): VertexList => ({
  values: new Float32Array(VERTEX_SIZE * 6 * 64),
  count: 0,
});

/** what every corner of a particle has in common */
export interface Look {
  uvs: UvLayers;
  color: number[];
  /** where the colour ramp is read, or how far the particle has dissolved */
  spot: number[];
  /** where in its palette it is */
  swatch: number[];
}

export function lookOf(run: EffectRun, emitter: Emitter, particle: Particle): Look {
  const fraction = fractionOf(particle);
  const { tint, blend } = emitter;
  const color = sampleRandom(emitter.color, fraction, () => particle.random);
  for (let k = 0; k < 4; k += 1) {
    color[k] *= particle.color[k] * tint[k] * run.tint[k];
  }
  if (emitter.shape === "decal") {
    const seen = sampleRandom(emitter.decal.color, fraction, () => particle.random);
    seen[3] *= nearFloor(emitter, particle);
    seen.forEach((value, k) => {
      color[k] *= value;
    });
  }
  if (blend === 0 || blend === 2) {
    // these two take the colour times its strength
    for (let k = 0; k < 3; k += 1) {
      color[k] *= color[3];
    }
    color[3] = 1;
  }

  return {
    uvs: uvLayers(emitter, particle, run.time),
    color,
    spot: spotOf(emitter, particle, fraction),
    swatch: swatchOf(emitter, particle, fraction),
  };
}

const NOWHERE = [0, 0];

/** where in its ramp a particle is, or how far it has dissolved */
function spotOf({ erosion, ramp }: Emitter, { speed, random }: Particle, fraction: number) {
  if (erosion) {
    return [sampleRandom(erosion.drive, fraction, () => random)[0], 0];
  }
  if (!ramp.file) {
    return NOWHERE;
  }
  const drives = [1, fraction, speed, random];
  return ramp.types.map((type, k) =>
    type >= 1 && type <= 3 ? ramp.scales[k] * drives[type] + ramp.offsets[k] : ramp.scales[k],
  );
}

/** adds the emitter's particles to the list */
export function addParticles(list: VertexList, run: EffectRun, source: EmitterRun, view: Sight) {
  const { emitter, particles } = source;
  if (emitter.shape === "trail" || emitter.shape === "cameraTrail") {
    addTrail(list, run, source, view);
    return;
  }
  for (const particle of particles) {
    const corners = cornersOf(run, emitter, particle, view);
    if (corners) {
      addQuad(list, corners, lookOf(run, emitter, particle));
    }
  }
}

/** a corner: its place, u and v */
type Corner = number[];

function cornersOf(
  run: EffectRun,
  emitter: Emitter,
  particle: Particle,
  view: View,
): Corner[] | undefined {
  const size = sizeOf(emitter, particle, run.scale);
  const { scale, least } = emitter.stretch;
  const stretch = scale === 0 ? 1 : Math.max(least, particle.speed * scale);
  switch (emitter.shape) {
    case "quad":
      return standingQuad(particle, size[0] * stretch, size[1]);
    case "decal":
      return lyingQuad(particle, size[0], size[2]);
    case "ray":
      return ray(particle, size, view);
    case "beam":
      return beam(beamEnds(emitter, run.place), { size, emitter, particle, view });
    default:
      return cameraQuad(emitter, particle, [size[0], size[1] * stretch], view);
  }
}

export const placeOf = (matrix: Matrix) => [matrix[12], matrix[13], matrix[14]];

const add = (place: number[], along: number[], amount: number) =>
  place.map((value, k) => value + along[k] * amount);

/** a flat particle from its middle: `across` goes to the right edge of its picture, `over` to the top */
function quadAt({ world }: Particle, across: number[], over: number[]): Corner[] {
  const corner = (x: number, y: number, left: number, top: number) => [
    world[12] + across[0] * x + over[0] * y,
    world[13] + across[1] * x + over[1] * y,
    world[14] + across[2] * x + over[2] * y,
    left,
    top,
  ];
  return [corner(-1, 1, 0, 0), corner(1, 1, 1, 0), corner(-1, -1, 0, 1), corner(1, -1, 1, 1)];
}

function cameraQuad(
  emitter: Emitter,
  particle: Particle,
  [wide, high]: number[],
  { right, up }: View,
): Corner[] {
  const [sin, cos] = leanOf(emitter, particle, right, up);
  return quadAt(
    particle,
    right.map((value, k) => (value * cos + up[k] * sin) * wide),
    up.map((value, k) => (value * cos - right[k] * sin) * high),
  );
}

/** how far a quad that faces the camera leans over, as a sine and a cosine: as far as it is turned, or
 *  with its top the way it goes */
function leanOf({ isAlongMotion }: Emitter, particle: Particle, right: number[], up: number[]) {
  if (!isAlongMotion) {
    const angle = (Math.trunc(particle.angles[0]) * Math.PI) / 180;
    return [Math.sin(angle), Math.cos(angle)];
  }
  const [x, y] = [dot(particle.heading, right), dot(particle.heading, up)];
  const size = Math.hypot(x, y);
  return size > 0.0001 ? [-x / size, y / size] : [0, 1];
}

/** on the particle's own x and y. The top of its picture is along x */
function standingQuad(particle: Particle, wide: number, high: number): Corner[] {
  const { world } = particle;
  return quadAt(
    particle,
    [world[4] * high, world[5] * high, world[6] * high],
    [world[0] * wide, world[1] * wide, world[2] * wide],
  );
}

/** how strong a decal is, from how high above the floor its particle is */
function nearFloor({ decal }: Emitter, { world }: Particle) {
  const above = Math.max(0, Math.abs(world[13]) - decal.range);
  return Math.max(0, 1 - above / Math.max(decal.fading, 1));
}

/** on the floor below the particle, turned as its x is seen from above */
function lyingQuad({ world }: Particle, wide: number, long: number): Corner[] {
  const size = Math.hypot(world[0], world[2]);
  const [x, z] = size > 0.01 ? [world[0] / size, world[2] / size] : [1, 0];
  const corner = (over: number, along: number, ...spot: number[]) => [
    world[12] + x * over * wide - z * along * long,
    0,
    world[14] + z * over * wide + x * along * long,
    ...spot,
  ];
  return [corner(1, -1, 0, 0), corner(1, 1, 1, 0), corner(-1, -1, 0, 1), corner(-1, 1, 1, 1)];
}

/** along the particle's z: `size` is how wide it is, how long, and how far off it starts */
function ray({ world }: Particle, [wide, long, gap]: number[], { eye }: View): Corner[] {
  const middle = placeOf(world);
  const axis = Array.from(world.subarray(8, 11));
  const side = unit(
    cross(
      axis,
      eye.map((value, k) => value - middle[k]),
    ),
  );
  const [near, far] = [add(middle, axis, gap), add(middle, axis, gap + long)];
  const corner = (end: number[], x: number, down: number) => [
    ...add(end, side, x * wide),
    x + 0.5,
    down,
  ];
  return [corner(far, -0.5, 0), corner(far, 0.5, 0), corner(near, -0.5, 1), corner(near, 0.5, 1)];
}

/** where a beam starts and ends: at the effect and at its target, each with an offset of its own */
export function beamEnds({ ribbon }: Emitter, { position, target, turn }: Place) {
  return [position, target].map((end, i) => {
    const offset = turnBy(turn, ribbon.ends[i]);
    return end.map((value, k) => value + offset[k]);
  });
}

function beam(
  [source, target]: number[][],
  {
    size: [wide, near, far],
    emitter,
    particle,
    view,
  }: { size: number[]; emitter: Emitter; particle: Particle; view: View },
): Corner[] {
  const along = target.map((value, k) => value - source[k]);
  const reach = lengthOf(along);
  const facing = emitter.ribbon.mode === 1 ? [0, 1, 0] : view.eye.map((x, k) => x - source[k]);
  const side = unit(cross(along, facing));
  const isWhole = near === far && (near === 0 || near === 1);
  const from = add(source, along, isWhole ? 0 : near);
  const to = add(target, along, isWhole ? 0 : -far);
  const [tileWide, tileLong] = particle.tiling;
  const across = tileWide > 0 ? wide / tileWide : 1;
  const repeats = tileLong > 0 ? reach / tileLong : 1;
  const corner = (end: number[], x: number, down: number) => [
    ...add(end, side, (x - 0.5) * wide),
    down,
    x * across,
  ];
  return [corner(from, 0, 0), corner(from, 1, 0), corner(to, 0, repeats), corner(to, 1, repeats)];
}

/** one ribbon through all particles of the emitter */
function addTrail(
  list: VertexList,
  run: EffectRun,
  { emitter, particles }: EmitterRun,
  view: Sight,
) {
  const { ribbon, shape } = emitter;
  const { grain = 0 } = view;
  const end = particles.length - 1;
  if (end < 1) {
    return;
  }

  const pointAt = (i: number) => particles[ribbon.isTailFirst ? i : end - i];
  /** where the ribbon is at a point. That of a smooth one is the middle of it and its neighbours, as many on either
   *  side */
  const placeAt = (i: number) => {
    const reach = ribbon.isSmooth ? Math.min(SMOOTHED, i, end - i) : 0;
    const sum = [0, 0, 0];
    for (let near = i - reach; near <= i + reach; near += 1) {
      const { world } = pointAt(near);
      for (let k = 0; k < 3; k += 1) {
        sum[k] += world[12 + k];
      }
    }
    for (let k = 0; k < 3; k += 1) {
      sum[k] /= reach * 2 + 1;
    }
    return sum;
  };
  /** the way the ribbon goes at a point: between the piece before it and the piece after */
  const wayAt = (i: number) => {
    const before = placeAt(Math.max(0, i - 1));
    return placeAt(Math.min(end, i + 1)).map((value, k) => value - before[k]);
  };
  let distance = 0;
  let passed = placeAt(0);
  /** where the piece began that comes next */
  let begun = 0;
  let last: { corners: Corner[]; look: Look } | undefined;

  for (let i = 0; i <= end; i += 1) {
    const place = placeAt(i);
    distance += lengthOf([place[0] - passed[0], place[1] - passed[1], place[2] - passed[2]]);
    passed = place;
    if (ribbon.cutoff > 0 && distance > ribbon.cutoff) {
      return;
    }
    if (i > 0 && i < end && distance - begun < grain * distanceOf(view, place)) {
      continue;
    }
    begun = distance;

    const particle = pointAt(i);
    const [half] = sizeOf(emitter, particle, run.scale);
    const side =
      shape === "trail"
        ? Array.from(particle.world.subarray(0, 3))
        : unit(
            cross(
              wayAt(i),
              view.eye.map((value, k) => value - place[k]),
            ),
          );
    const [tileLong, tileWide] = particle.tiling;
    const along = ribbon.isPinned ? particle.travelled : distance;
    const repeats = tileLong > 0 ? along / tileLong : 0;
    const span = spanOf(tileWide, half);
    const now = {
      corners: [
        [...add(place, side, half), repeats, 0.5 - span / 2],
        [...add(place, side, -half), repeats, 0.5 + span / 2],
      ],
      look: lookOf(run, emitter, particle),
    };
    if (last) {
      addPiece(list, last, now);
    }
    last = now;
  }
}

/** how far a place is from the camera, along the way it looks */
const distanceOf = ({ viewProjection: matrix }: View, place: number[]) =>
  matrix[3] * place[0] + matrix[7] * place[1] + matrix[11] * place[2] + matrix[15];

/** how much of the texture goes across the ribbon */
function spanOf(tile: number, half: number) {
  if (tile === 0) {
    return 1;
  }
  return tile > 0 ? half / tile : -tile;
}

function addPiece(
  list: VertexList,
  from: { corners: Corner[]; look: Look },
  to: { corners: Corner[]; look: Look },
) {
  makeRoom(list, 6);
  for (const [{ corners, look }, side] of [
    [from, 0],
    [from, 1],
    [to, 0],
    [to, 0],
    [from, 1],
    [to, 1],
  ] as const) {
    addVertex(list, corners[side], look);
  }
}

/** as two triangles: the first corner is across from the last */
function addQuad(list: VertexList, corners: Corner[], look: Look) {
  makeRoom(list, 6);
  for (const i of [0, 1, 2, 2, 1, 3]) {
    addVertex(list, corners[i], look);
  }
}

function makeRoom(list: VertexList, more: number) {
  if ((list.count + more) * VERTEX_SIZE > list.values.length) {
    const larger = new Float32Array(list.values.length * 2);
    larger.set(list.values);
    list.values = larger;
  }
}

function addVertex(list: VertexList, corner: Corner, { uvs, color, spot, swatch }: Look) {
  const { values } = list;
  const at = list.count * VERTEX_SIZE;
  values[at] = corner[0];
  values[at + 1] = corner[1];
  values[at + 2] = corner[2];
  setUv(values, at + 3, uvs.base, corner);
  setUv(values, at + 5, uvs.still, corner);
  setUv(values, at + 7, uvs.mult, corner);
  values[at + 9] = spot[0];
  values[at + 10] = spot[1];
  values[at + 11] = swatch[0];
  values[at + 12] = swatch[1];
  values[at + 13] = color[0];
  values[at + 14] = color[1];
  values[at + 15] = color[2];
  values[at + 16] = color[3];
  list.count += 1;
}

function setUv(values: Float32Array, at: number, matrix: UvMatrix, corner: Corner) {
  const across = corner[3];
  const down = corner[4];
  values[at] = matrix[0] * across + matrix[2] * down + matrix[4];
  values[at + 1] = matrix[1] * across + matrix[3] * down + matrix[5];
}

/** how far along its palette a particle has moved, and which row it uses */
function swatchOf({ palette }: Emitter, { random }: Particle, fraction: number): number[] {
  if (!palette) {
    return NOWHERE;
  }
  const [row] = sampleRandom(palette.row, fraction, () => random);
  return [sample(palette.across, fraction, [])[0], (Math.trunc(row) + 0.5) / palette.count];
}
