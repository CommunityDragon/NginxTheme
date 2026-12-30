// A figure in the middle of an animation: how its joints are then, and its mesh with that pose in it.
import { IDENTITY, type Matrix } from "../scene/matrix.ts";
import type { Clip } from "./clips.ts";
import type { Figure } from "./figure.ts";
import type { Rig } from "./joints.ts";
import { type Moment, momentOf } from "./moment.ts";
import { durationOf, type Motion, skinMatrices, worldsAt } from "./motion.ts";
import type { Mesh } from "./skn.ts";

/** a figure that does one thing over and over */
export interface Acting {
  figure: Figure;
  clip: Clip | undefined;
  motion: Motion | undefined;
}

/** what it does when the clock is at `seconds`: what it shows, and how its joints are */
export function stanceOf({ figure, clip, motion }: Acting, seconds: number) {
  const duration = motion ? durationOf(motion) : 0;
  const time = duration > 0 ? seconds % duration : 0;
  const { skeleton } = figure;
  const moment: Moment = momentOf(figure, { clip, time, duration, clock: seconds });
  const joints: Matrix = skeleton
    ? skinMatrices(skeleton, worldsAt(skeleton, motion, time))
    : IDENTITY;
  return { moment, joints };
}

/** The mesh as its joints hold it, which hangs on none of them any more. For what moves the viewers leave this to the
 *  graphics card (rig.ts) */
export function poseMesh(mesh: Mesh, { joints, weights }: Rig, matrices: Matrix): Mesh {
  const count = mesh.positions.length / 3;
  const [positions, normals] = [new Float32Array(count * 3), new Float32Array(count * 3)];
  const skin = new Float32Array(16);
  for (let vertex = 0; vertex < count; vertex += 1) {
    skin.fill(0);
    for (let i = vertex * 4; i < vertex * 4 + 4; i += 1) {
      const from = joints[i] * 16;
      for (let k = 0; k < 16; k += 1) {
        skin[k] += matrices[from + k] * weights[i];
      }
    }

    const at = vertex * 3;
    const place = turned(skin, mesh.positions.subarray(at, at + 3));
    positions.set([place[0] + skin[12], place[1] + skin[13], place[2] + skin[14]], at);
    const facing = turned(skin, mesh.normals.subarray(at, at + 3));
    const length = Math.hypot(...facing);
    normals.set(length > 0 ? facing.map((part) => part / length) : [0, 1, 0], at);
  }
  const influences = new Uint16Array(count * 4);
  const single = Float32Array.from(influences, (_, i) => (i % 4 === 0 ? 1 : 0));
  return { ...mesh, positions, normals, influences, weights: single };
}

/** a direction as a matrix turns and sizes it */
const turned = (matrix: Matrix, [x, y, z]: Float32Array) =>
  [0, 1, 2].map((row) => matrix[row] * x + matrix[row + 4] * y + matrix[row + 8] * z);
