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

// what is worked out for one particle and used at once
const [turned, spun, sized, scrolled]: number[][] = [[], [], [], []];

function uvMatrix(
  motion: UvMotion,
  particle: Particle,
  start: UvStart,
  { frame, together, isBeam }: Lay,
): UvMatrix {
  const { age, life } = particle;
  const fraction = fractionOf(particle);
  const reach = Number.isFinite(life) ? life : 0;
  const turn = sampleRandom(motion.turn, fraction, () => particle.random, turned)[0];
  const angle = (turn + start.spin * age + sample(motion.spun, fraction, spun)[0] * reach) * DEGREE;
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const [wide, high] = sample(motion.scale, fraction, sized);

  sample(motion.scrolled, fraction, scrolled);
  const move = (k: number) => {
    if (together === undefined) {
      return 0;
    }
    const scroll = start.offset[k] + age * start.scroll[k];
    const bounded = motion.isClamped ? Math.min(1, Math.max(-1, scroll)) : scroll % 1;
    return bounded + scrolled[k] * reach;
  };

  // turned and sized about the middle of the texture
  const moveU = move(0) + 0.5 - 0.5 * wide * (cos - sin);
  const moveV = move(1) + 0.5 - 0.5 * high * (sin + cos);
  const matrix = [cos * wide, sin * high, -sin * wide, cos * high, moveU, moveV];

  const laid = isBeam ? upright(matrix) : matrix;
  flip(laid, motion.flip);
  toCell(laid, motion.grid, frame, together);
  return laid;
}

/** the same matrix with u and v changed places in what comes out */
const upright = (matrix: UvMatrix): UvMatrix => [1, 0, 3, 2, 5, 4].map((i) => matrix[i]);

function flip(matrix: UvMatrix, isFlipped: boolean[]) {
  for (const k of [0, 1]) {
    if (isFlipped[k]) {
      matrix[k] = -matrix[k];
      matrix[k + 2] = -matrix[k + 2];
      matrix[k + 4] = 1 - matrix[k + 4];
    }
  }
}

/** makes the picture one of the grid's */
function toCell(
  matrix: UvMatrix,
  [columns, rows]: number[],
  frame: number,
  [alongU, alongV]: number[] = [0, 0],
) {
  const wide = Math.max(1, Math.trunc(columns));
  const [across, down] = [columns || 1, rows || 1];
  matrix[0] /= across;
  matrix[2] /= across;
  matrix[4] = (matrix[4] + alongU + (frame % wide)) / across;
  matrix[1] /= down;
  matrix[3] /= down;
  const row = Math.floor(frame / wide) % Math.max(1, Math.trunc(rows));
  matrix[5] = (matrix[5] + alongV + row) / down;
}
