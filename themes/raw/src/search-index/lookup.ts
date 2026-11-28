// Lookups in an open Index, shared by query() and pathQuery().
import type { Index } from '../shared/index-format.ts'
import { dirKey } from './build.ts'

export function path(ix: Index, i: number): string {
  if (i < ix.nDirs) return `${ix.dirs[i].slice(1)}/`
  const n = ix.itemName[i]
  return `${ix.dirs[ix.itemParent[i]]}/${ix.names.slice(ix.nameOff[n], ix.nameOff[n + 1] - 1)}`.slice(
    1,
  )
}

export function findDir(dirs: string[], p: string) {
  let lo = 0
  let hi = dirs.length
  const k = dirKey(p)
  while (lo < hi) {
    const m = (lo + hi) >> 1
    if (dirKey(dirs[m]) < k) lo = m + 1
    else hi = m
  }
  return dirs[lo] === p ? lo : -1
}

/** Index of the last offset <= at. */
export function owner(off: Uint32Array, at: number) {
  let a = 0
  let b = off.length - 2
  while (a < b) {
    const m = (a + b + 1) >> 1
    if (off[m] <= at) a = m
    else b = m - 1
  }
  return a
}

/** Marks (Uint8Array by name id) of the names containing alnum string t. */
export function tokenNames(ix: Index, t: string) {
  const { dict, tokOff, postStart, post } = ix
  const mark = new Uint8Array(tokOff.length ? ix.nameOff.length - 1 : 0)
  for (let x = dict.indexOf(t); x >= 0; ) {
    const k = owner(tokOff, x)
    for (let j = postStart[k]; j < postStart[k + 1]; j++) mark[post[j]] = 1
    x = dict.indexOf(t, tokOff[k + 1])
  }
  return mark
}

export const esc = (s: string) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')
export const longestToken = (s: string) =>
  s.split(/[^a-z0-9]+/).reduce((a, b) => (b.length > a.length ? b : a), '')
