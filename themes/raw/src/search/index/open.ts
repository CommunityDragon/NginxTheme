// Turns a stored index (Built, as builder() returns it and IndexedDB keeps it) into the Index the
// queries run on. The worker calls it once per index it loads; bench/ calls it after building.
import type { Built, Index } from './types.ts'

/**
 * Makes a stored (structured-cloneable) index queryable: splits the folder paths into an array and
 * adds the per-name scratch space query() uses to count each name once per query.
 */
export function open(stored: Built): Index {
  const nameCount = stored.nameOff.length - 1
  return {
    ...stored,
    dirs: stored.dirs.split('\n'),
    stamp: new Uint32Array(nameCount),
    generation: 0,
  }
}
