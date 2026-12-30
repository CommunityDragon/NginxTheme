// An animation of a .glb as the player plays it (lib/character/motion): the file keeps a joint's turn only where
// it changes, the player wants one for every frame.
import type { Motion } from "../../../lib/character/motion.ts";
import type { Joint } from "../../../lib/character/skl.ts";
import type { GlbFile, GltfAnimation } from "../../../lib/scene/glb-reader.ts";

const FRAMES_PER_SECOND = 30;
/** how many numbers a joint's move, turn and scale are */
const SIZES = { translation: 3, rotation: 4, scale: 3 };

type Path = keyof typeof SIZES;

/** the moments of a file's list and what is there at each */
interface Keys {
  times: ArrayLike<number>;
  values: ArrayLike<number>;
  isStepped: boolean;
}

/** the animation with a pose for every frame; joint i is node i of the file */
export function motionOf(file: GlbFile, animation: GltfAnimation, joints: Joint[]): Motion {
  const keysOf = (sampler: number): Keys => {
    const { input, output, interpolation } = animation.samplers[sampler];
    const isStepped = interpolation === "STEP";
    return { times: file.numbers(input), values: file.numbers(output), isStepped };
  };
  const moves = animation.channels.flatMap(({ sampler, target: { node, path } }) =>
    node !== undefined && path !== "weights" ? [{ node, path, keys: keysOf(sampler) }] : [],
  );
  const seconds = Math.max(0, ...moves.map(({ keys: { times } }) => times[times.length - 1] ?? 0));
  const frameCount = Math.max(1, Math.round(seconds * FRAMES_PER_SECOND)) + 1;
  const frameTime = seconds / (frameCount - 1);

  const tracks: Motion["tracks"] = joints.map(() => undefined);
  for (const { node, path, keys } of moves) {
    tracks[node] ??= restTrack(joints[node], frameCount);
    const { [`${path}s` as const]: values } = tracks[node];
    fill(values, path, keys, frameTime);
  }
  return { frameCount, frameTime, tracks };
}

/** the joint's rest pose in every frame */
function restTrack({ rest }: Joint, frameCount: number) {
  const every = (values: number[]) =>
    Float32Array.from({ length: frameCount * values.length }, (_, i) => values[i % values.length]);
  return {
    translations: every(rest.translation),
    rotations: every(rest.rotation),
    scales: every(rest.scale),
  };
}

/** what a list says for each frame */
function fill(out: Float32Array, path: Path, keys: Keys, frameTime: number) {
  const size = SIZES[path];
  const { times, values, isStepped } = keys;
  const last = times.length - 1;
  let from = 0;
  for (let frame = 0; frame * size < out.length; frame += 1) {
    const time = frame * frameTime;
    while (from < last && times[from + 1] <= time) {
      from += 1;
    }

    const to = Math.min(from + 1, last);
    const gap = times[to] - times[from];
    const share = gap > 0 && !isStepped ? Math.min(1, Math.max(0, (time - times[from]) / gap)) : 0;
    let likeness = 0;
    for (let k = 0; k < size; k += 1) {
      likeness += values[from * size + k] * values[to * size + k];
    }
    // a turn and its negative are the same one: this goes the short way round
    const sign = path === "rotation" && likeness < 0 ? -1 : 1;
    for (let k = 0; k < size; k += 1) {
      const start = values[from * size + k];
      out[frame * size + k] = start + (values[to * size + k] * sign - start) * share;
    }
  }
}
