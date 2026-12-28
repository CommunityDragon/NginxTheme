// Says how far a running effect reaches, so that one nobody would see need not be drawn.
import { type Emitter, isSeen } from "./definition.ts";
import type { Assets } from "./painter.ts";
import { type EffectRun, type Particle, sizeOf } from "./simulation.ts";

/** a mesh that is still on its way counts as this large */
const UNKNOWN_MESH = 100;

/** no part of the effect is now farther than this from where it plays */
export function reachOf(run: EffectRun, assets: Assets): number {
  const [x, y, z] = run.place.position;
  let reach = 0;
  const collect = (part: EffectRun) => {
    for (const { emitter, particles } of part.emitters) {
      const own = particles.length > 0 && isSeen(emitter) ? shapeReach(emitter, assets) : undefined;
      for (const particle of particles) {
        const { world, children } = particle;
        if (own !== undefined) {
          const away = Math.hypot(world[12] - x, world[13] - y, world[14] - z);
          reach = Math.max(reach, away + own * largestSide(emitter, particle, part.scale));
        }
        children.forEach(collect);
      }
    }
    part.orphans.forEach(collect);
  };
  collect(run);
  return reach;
}

function largestSide(emitter: Emitter, particle: Particle, scale: number) {
  const { world } = particle;
  const sizes = sizeOf(emitter, particle, scale).map((size, k) => {
    const at = k * 4;
    return Math.abs(size) * Math.hypot(world[at], world[at + 1], world[at + 2]);
  });
  return Math.max(...sizes);
}

/** how far a particle of size 1 reaches: a flat one to its corners, others as far as their mesh */
function shapeReach(emitter: Emitter, assets: Assets) {
  const { plain, skinned } = emitter.mesh;
  if (!plain && !skinned) {
    return Math.SQRT2;
  }
  const mesh = plain ? assets.mesh(plain) : assets.skinned(emitter)?.mesh;
  return mesh ? farthest(mesh.positions) : UNKNOWN_MESH;
}

const known = new WeakMap<Float32Array, number>();

function farthest(positions: Float32Array) {
  let reach = known.get(positions);
  if (reach === undefined) {
    reach = 0;
    for (let at = 0; at < positions.length; at += 3) {
      reach = Math.max(reach, Math.hypot(positions[at], positions[at + 1], positions[at + 2]));
    }
    known.set(positions, reach);
  }
  return reach;
}
