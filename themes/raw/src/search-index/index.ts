// Search index: build + query. No DOM; shared by the worker and bench/.
//
// Every path in files.exported.txt becomes an "item": folders (every ancestor
// too) and files, each with a parent folder and a name. Queries match the
// *name*, so "characters" finds the folder instead of the 500k files below it.
//
// Layout (all typed arrays, so it stores in IndexedDB and loads instantly):
//  - folders are sorted by "path/", so a folder's subtree is the id range
//    [d, dirEnd[d]), and files are grouped by folder in that same order, so the
//    files of a subtree are one contiguous range too ("This folder" search).
//  - unique names live in one string N, name n = N[nameOff[n] .. nameOff[n+1]-1).
//  - a token dictionary (alnum runs of the names) maps to the names containing
//    them; a query scans the 600 KB dictionary instead of 17 MB of names.
//
// The modules, in the order they run:
//   format.ts      FORMAT, the version of the stored layout
//   text.ts        alnum, the bytes tokens are made of; the latin1 decoder
//   u32.ts         U32, a growable Uint32Array
//   intern.ts      Interner, which stores each name and token once
//   build.ts       dirKey, the folder order; builder(): files.exported.txt -> Built
//   open.ts        open(): Built -> Index
//   lookup.ts      path(), and the folder and token lookups the queries share
//   query.ts       query(): the name search
//   path-query.ts  pathQuery(): the old full-path search
// The worker and bench/ import only this file. Rollup lays modules out in the order they are
// imported, so the order of the exports below, and of the imports in each module, is the order
// of the code in the built worker.

export { FORMAT } from './format.ts'
export { builder } from './build.ts'
export { open } from './open.ts'
export { path } from './lookup.ts'
export { query } from './query.ts'
export { pathQuery } from './path-query.ts'
