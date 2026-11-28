// The search index: building it and querying it. No DOM, so the worker and bench/ share it.
//
// Every path in files.exported.txt becomes an "item": every folder (each ancestor of a file
// included) and every file, each with a parent folder and a name. Queries match the *name*, so
// "characters" finds that folder instead of the 500,000 files below it.
//
// The layout is all typed arrays and strings, so it stores in IndexedDB and loads instantly. The
// Built interface (shared/index-format.ts) documents each field. In short:
//  - Folders are sorted by path (folderSortKey), so a folder's subtree is the id range
//    [folder, dirEnd[folder]). Files are grouped by folder in that same order, so the files of a
//    subtree are one contiguous range too (this is what makes "search in this folder" cheap).
//  - The unique names live in one string, '\n' after each: name n is
//    names[nameOff[n] .. nameOff[n + 1] - 1).
//  - A token dictionary (the runs of 0-9 and a-z in the names) maps each token to the names that
//    contain it, so a query scans a dictionary of some 600 KB instead of 17 MB of names.
//
// The modules, in the order they run:
//   format.ts      FORMAT, the version of the stored layout
//   text.ts        isTokenByte, the bytes tokens are made of; the Latin-1 decoder
//   u32.ts         Uint32List, a growable Uint32Array
//   intern.ts      Interner, which stores each name and token once
//   build.ts       folderSortKey, the folder order; builder(): files.exported.txt -> Built
//   open.ts        open(): Built -> Index
//   lookup.ts      path(), and the folder and token lookups the queries share
//   query.ts       query(): the ranked name search
//   path-query.ts  pathQuery(): the full-path search the worker answers with
//
// The worker and bench/ import only this file, and bench/compare.ts loads it at older git refs
// too, so these export names are a fixed interface. Rollup lays modules out in the order they are
// imported, so the order of the exports below, and of the imports in each module, is the order of
// the code in the built worker; reordering them changes the build.

export { FORMAT } from './format.ts'
export { builder } from './build.ts'
export { open } from './open.ts'
export { path } from './lookup.ts'
export { query } from './query.ts'
export { pathQuery } from './path-query.ts'
