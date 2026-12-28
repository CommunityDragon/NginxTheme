// Puts a .glb together from a loaded model.

import type { Clip } from "../../../lib/character/clips.ts";
import type { Motion } from "../../../lib/character/motion.ts";
import type { MeshPart } from "../../../lib/character/skn.ts";
import { inTurns } from "../../../lib/scene/downloads.ts";
import { writeGlb } from "./glb.ts";
import type { Model } from "./model.ts";

/** how many animations are fetched at the same time */
const FILES_AT_ONCE = 6;

/** what goes into the file */
export interface SaveRequest {
  name: string;
  model: Model;
  parts: MeshPart[];
  clips: Clip[];
  motionOf: (clip: Clip) => Promise<Motion>;
  /** runs after every animation, with how many are in */
  onProgress: (done: number) => void;
  /** the visitor went on to another model */
  signal: AbortSignal;
}

/** the file, and how many of its animations could not be loaded */
export async function makeGlb({ name, model, parts, clips, ...request }: SaveRequest) {
  const motions = new Map<Clip, Motion>();
  let done = 0;
  await inTurns(clips, FILES_AT_ONCE, async (clip) => {
    const motion = await request.motionOf(clip).catch(() => undefined);
    if (motion) {
      motions.set(clip, motion);
    }
    done += 1;
    request.onProgress(done);
  });
  request.signal.throwIfAborted();

  const file = writeGlb({
    name,
    mesh: model.mesh,
    parts,
    textureOf: (part) => model.textures.get(part)?.png,
    solid: model.solid,
    skeleton: model.skeleton,
    // in the list's order, not in the order the files came
    animations: clips.flatMap((clip) => {
      const motion = motions.get(clip);
      return motion ? [{ name: clip.name, motion }] : [];
    }),
  });
  return { file, missing: clips.length - motions.size };
}
