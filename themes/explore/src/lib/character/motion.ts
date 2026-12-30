// An animation fitted to a skeleton: the frames its clip plays, by joint, with the joints it pins to
// others in place. The viewer plays a Motion and the .glb saves one, so both show the same.

import { unit } from "../scene/bytes.ts";
import {
  compose,
  decompose,
  invert,
  type Matrix,
  multiply,
  type Transform,
} from "../scene/matrix.ts";
import type { Animation, Track } from "./anm.ts";
import type { Clip, JointSnap } from "./clips.ts";
import { jointHash } from "./joint-hash.ts";
import type { Skeleton } from "./skl.ts";

export interface Motion {
  frameCount: number;
  /** seconds from one frame to the next */
  frameTime: number;
  /** by the joint's place in the skeleton; none for a joint that stays in its rest pose */
  tracks: (Track | undefined)[];
}

/** how long it plays, in seconds */
export const durationOf = (motion: Motion) => (motion.frameCount - 1) * motion.frameTime;

/** an animation that moves some of the joints while another moves the rest */
export interface Along {
  animation: Animation;
  /** how much each joint follows it, 0 to 1 */
  weights: number[];
}

export function fitMotion(
  animation: Animation,
  clip: Pick<Clip, "from" | "to" | "frameTime" | "snaps">,
  skeleton: Skeleton,
  along: Along[] = [],
): Motion {
  const last = animation.frameCount - 1;
  const from = Math.min(Math.max(0, Math.round(clip.from)), last);
  const to = Math.min(Math.max(from, Math.round(clip.to)), last);
  const motion: Motion = {
    frameCount: to - from + 1,
    frameTime: clip.frameTime || animation.frameTime || 1 / 30,
    tracks: skeleton.joints.map(({ name }) => {
      const track = animation.tracks.get(jointHash(name));
      return track && cut(track, from, to + 1);
    }),
  };
  for (const part of along) {
    addAlong(motion, skeleton, part);
  }
  pinJoints(motion, skeleton, clip.snaps);
  return motion;
}

/** gives the joints a part moves its poses, over and over while the motion lasts */
function addAlong(motion: Motion, skeleton: Skeleton, { animation, weights }: Along) {
  const frameTime = animation.frameTime || motion.frameTime;
  const frames = Array.from(
    { length: motion.frameCount },
    (_, frame) => Math.round((frame * motion.frameTime) / frameTime) % animation.frameCount,
  );
  const pick = (values: Float32Array, size: number) =>
    Float32Array.from(
      { length: frames.length * size },
      (_, i) => values[frames[(i / size) | 0] * size + (i % size)],
    );
  skeleton.joints.forEach(({ name }, i) => {
    const track = animation.tracks.get(jointHash(name));
    if (track && (weights[i] ?? 0) > 0) {
      motion.tracks[i] = {
        translations: pick(track.translations, 3),
        rotations: pick(track.rotations, 4),
        scales: pick(track.scales, 3),
      };
    }
  });
}

const cut = ({ translations, rotations, scales }: Track, from: number, to: number): Track => ({
  translations: translations.subarray(from * 3, to * 3),
  rotations: rotations.subarray(from * 4, to * 4),
  scales: scales.subarray(from * 3, to * 3),
});

/** writes the pinned joints' new places into their tracks */
function pinJoints(motion: Motion, skeleton: Skeleton, snaps: JointSnap[]) {
  const placeOf = (name: string) =>
    skeleton.joints.findIndex((joint) => joint.name.toLowerCase() === name.toLowerCase());
  const pins = snaps
    .map(({ joint, target, from, to }) => ({
      joint: placeOf(joint),
      target: placeOf(target),
      from,
      to,
    }))
    .filter(({ joint, target }) => joint >= 0 && target >= 0);
  if (pins.length === 0) {
    return;
  }

  for (const { joint } of pins) {
    motion.tracks[joint] = ownTrack(
      motion.tracks[joint],
      skeleton.joints[joint].rest,
      motion.frameCount,
    );
  }
  for (let frame = 0; frame < motion.frameCount; frame += 1) {
    const worlds = worldsAt(skeleton, motion, frame * motion.frameTime);
    for (const { joint, target, from, to } of pins) {
      if (frame < from || frame > to) {
        continue;
      }
      const { parent } = skeleton.joints[joint];
      const local = parent < 0 ? worlds[target] : multiply(invert(worlds[parent]), worlds[target]);
      const track = motion.tracks[joint] as Track;
      const { translation, rotation, scale } = decompose(local);
      track.translations.set(translation, frame * 3);
      track.rotations.set(rotation, frame * 4);
      track.scales.set(scale, frame * 3);
    }
  }
}

/** a copy of the track that may be written to; the rest pose in every frame for no track */
function ownTrack(track: Track | undefined, rest: Transform, frameCount: number): Track {
  if (track !== undefined) {
    const { translations, rotations, scales } = track;
    return {
      translations: translations.slice(),
      rotations: rotations.slice(),
      scales: scales.slice(),
    };
  }
  const every = (values: number[]) =>
    Float32Array.from({ length: frameCount * values.length }, (_, i) => values[i % values.length]);
  return {
    translations: every(rest.translation),
    rotations: every(rest.rotation),
    scales: every(rest.scale),
  };
}

/** every joint's place in the model's space at a time (seconds), the rest pose for no motion */
export function worldsAt(skeleton: Skeleton, motion: Motion | undefined, time: number): Matrix[] {
  const worlds: Matrix[] = [];
  const at = motion && motion.frameTime > 0 ? time / motion.frameTime : 0;
  const placeWorld = (i: number): Matrix => {
    if (worlds[i] === undefined) {
      const { parent, rest } = skeleton.joints[i];
      const track = motion?.tracks[i];
      const local = compose(track ? transformAt(track, at) : rest);
      // a parent is usually stored before its children, but nothing says it has to be
      worlds[i] = parent < 0 ? local : multiply(placeWorld(parent), local);
    }
    return worlds[i];
  };
  for (const i of skeleton.joints.keys()) {
    placeWorld(i);
  }
  return worlds;
}

/** a track between two of its frames; what never changes may have only one */
function transformAt({ translations, rotations, scales }: Track, at: number): Transform {
  return {
    translation: between(translations, stepAt(translations.length / 3, at)),
    rotation: betweenTurns(rotations, stepAt(rotations.length / 4, at)),
    scale: between(scales, stepAt(scales.length / 3, at)),
  };
}

interface Step {
  from: number;
  to: number;
  amount: number;
}

function stepAt(frameCount: number, at: number): Step {
  const last = frameCount - 1;
  const from = Math.min(Math.max(0, Math.floor(at)), last);
  return { from, to: Math.min(from + 1, last), amount: Math.min(1, Math.max(0, at - from)) };
}

function between(values: Float32Array, { from, to, amount }: Step) {
  const mix = (k: number) => {
    const start = values[from * 3 + k];
    return start + (values[to * 3 + k] - start) * amount;
  };
  // a list that grows takes far more memory, and there are three for each joint of each picture
  return [mix(0), mix(1), mix(2)];
}

/** quaternions the short way round: a quaternion and its negative are the same turn */
function betweenTurns(values: Float32Array, { from, to, amount }: Step) {
  let likeness = 0;
  for (let k = 0; k < 4; k += 1) {
    likeness += values[from * 4 + k] * values[to * 4 + k];
  }
  const sign = likeness < 0 ? -1 : 1;
  const mix = (k: number) =>
    values[from * 4 + k] * (1 - amount) + values[to * 4 + k] * amount * sign;
  return unit([mix(0), mix(1), mix(2), mix(3)]);
}

/** what moves a vertex from the mesh as stored to where its joint is now, one matrix a joint */
export function skinMatrices({ joints, moving }: Skeleton, worlds: Matrix[]): Float32Array {
  const wanted = moving ?? [...joints.keys()];
  const matrices = new Float32Array(wanted.length * 16);
  wanted.forEach((joint, i) => {
    const { inverseBind } = joints[joint];
    multiply(worlds[joint], inverseBind, matrices.subarray(i * 16, i * 16 + 16));
  });
  return matrices;
}
