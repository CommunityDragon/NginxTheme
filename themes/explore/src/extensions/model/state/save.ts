// Puts a .glb together from a loaded model, and hands it to the visitor as a file.

import { inTurns } from "../../../lib/scene/downloads.ts";
import type { Clip } from "./clips.ts";
import { writeGlb } from "./glb.ts";
import type { Model } from "./model.ts";
import type { Motion } from "./motion.ts";
import type { MeshPart } from "./skn.ts";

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

  const bytes = writeGlb({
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
  return { bytes, missing: clips.length - motions.size };
}

/** the browser saves the bytes as a file */
export function offerFile(bytes: Uint8Array<ArrayBuffer>, name: string) {
  const url = URL.createObjectURL(new Blob([bytes], { type: "model/gltf-binary" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // the browser reads it after the click
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
