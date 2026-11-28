import type { Built, Index } from '../shared/index-format.ts'

/** Make a stored (structured-cloneable) index queryable. */
export function open(s: Built): Index {
  const nNames = s.nameOff.length - 1
  return { ...s, dirs: s.dirs.split('\n'), stamp: new Uint32Array(nNames), gen: 0 }
}
