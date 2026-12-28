// How a texture lies on a particle: turned, sized, moved and cut to one picture of its grid.
import type { Emitter, UvMotion } from "./definition.ts";
import { fractionOf, type Particle, type UvStart } from "./simulation.ts";
import { sample, sampleRandom } from "./values.ts";

/** u = a*u + c*v + e, v = b*u + d*v + f, as [a, b, c, d, e, f] */
export type UvMatrix = number[];

const DEGREE = Math.PI / 180;

/** both layers, and the first one as it lies before it moves */
export interface UvLayers {
  base: UvMatrix;
  still: UvMatrix;
  mult: UvMatrix;
}

export function uvLayers(emitter: Emitter, particle: Particle, time: number): UvLayers {
  const frame = frameOf(emitter, particle);
  const together = emitter.scrollTogether.map((speed) => speed * time);
  const { baseMotion, multMotion } = emitter;
  const isBeam = emitter.shape === "beam";
  const base = uvMatrix(baseMotion, particle, particle.base, { frame, together, isBeam });
  return {
    base,
    still: emitter.isAlphaStill
      ? uvMatrix(baseMotion, particle, particle.base, { frame, together: undefined, isBeam })
      : base,
    mult: emitter.mult.file
      ? uvMatrix(multMotion, particle, particle.mult, { frame, together, isBeam })
      : base,
  };
}

/** which picture of the grid shows */
function frameOf({ frames }: Emitter, { age, random, frameRate }: Particle) {
  if (frames.count <= 1) {
    return frames.first;
  }
  const start = frames.isRandom ? random * frames.count : 0;
  return frames.first + Math.floor((start + age * Math.max(0, frameRate)) % frames.count);
}

interface Lay {
  frame: number;
  /** how far all particles have scrolled, undefined for a layer that stays in its place */
  together: number[] | undefined;
  /** beams move and turn their texture lengthwise first, and it lies upright along them */
  isBeam: boolean;
}

function uvMatrix(
  motion: UvMotion,
  particle: Particle,
  start: UvStart,
  { frame, together, isBeam }: Lay,
): UvMatrix {
  const { age, life } = particle;
  const fraction = fractionOf(particle);
  const reach = Number.isFinite(life) ? life : 0;
  const [turn] = sampleRandom(motion.turn, fraction, () => particle.random);
  const angle = (turn + start.spin * age + sample(motion.spun, fraction, [])[0] * reach) * DEGREE;
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const [wide, high] = sample(motion.scale, fraction, []);

  const [scrolledU, scrolledV] = sample(motion.scrolled, fraction, []);
  const move = (k: number, scrolled: number) => {
    if (together === undefined) {
      return 0;
    }
    const scroll = start.offset[k] + age * start.scroll[k];
    const bounded = motion.isClamped ? Math.min(1, Math.max(-1, scroll)) : scroll % 1;
    return bounded + scrolled * reach;
  };
  // turned and sized about the middle of the texture
  const moveU = move(0, scrolledU) + 0.5 - 0.5 * wide * (cos - sin);
  const moveV = move(1, scrolledV) + 0.5 - 0.5 * high * (sin + cos);
  const matrix = [cos * wide, sin * high, -sin * wide, cos * high, moveU, moveV];
  const laid = flipped(isBeam ? upright(matrix) : matrix, motion.flip);
  return toCell(laid, motion.grid, frame, together ?? [0, 0]);
}

/** the same matrix with u and v changed places in what comes out */
const upright = (matrix: UvMatrix): UvMatrix => [1, 0, 3, 2, 5, 4].map((i) => matrix[i]);

function flipped(matrix: UvMatrix, flip: boolean[]): UvMatrix {
  return matrix.map((value, i) => {
    if (!flip[i % 2]) {
      return value;
    }
    return i < 4 ? -value : 1 - value;
  });
}

function toCell(matrix: UvMatrix, [columns, rows]: number[], frame: number, together: number[]) {
  const wide = Math.max(1, Math.trunc(columns));
  const cell = [frame % wide, Math.floor(frame / wide) % Math.max(1, Math.trunc(rows))];
  const grid = [columns || 1, rows || 1];
  return matrix.map((value, i) => {
    const k = i % 2;
    return (i < 4 ? value : value + together[k] + cell[k]) / grid[k];
  });
}
