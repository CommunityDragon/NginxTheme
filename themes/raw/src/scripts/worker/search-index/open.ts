// Turns a stored index (Built, as builder() returns it and IndexedDB keeps it) into the Index the
// path search runs on. The worker calls it once per index it loads.
import type { Built, Index } from "./types.ts";

/** Makes a stored (structured-cloneable) index queryable: splits the folder paths into an array. */
export function open(stored: Built): Index {
  return { ...stored, dirs: stored.dirs.split("\n") };
}
