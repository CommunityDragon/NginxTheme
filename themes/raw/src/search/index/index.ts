// The search index: building it and searching it. No DOM, so it runs in the worker.
//
// Every path in files.exported.txt becomes an "item": every folder (each ancestor of a file
// included) and every file, each with a parent folder and a name. A file's full path is its
// folder's path plus its name, so each folder path and each distinct name is stored only once.
//
// The layout is all typed arrays and strings, so it stores in IndexedDB and loads instantly. The
// Built interface (search/index/types.ts) documents each field. In short:
//  - Folders are sorted by path (folderSortKey), so a folder's subtree is the id range
//    [folder, dirEnd[folder]). Files are grouped by folder in that same order, so the files of a
//    subtree are one contiguous range too (this is what makes "search in this folder" cheap).
//  - The unique names live in one string, '\n' after each: name n is
//    names[nameOff[n] .. nameOff[n + 1] - 1).
//
// The modules, in the order they run:
//   format.ts      FORMAT, the version of the stored layout
//   text.ts        the Latin-1 decoder
//   u32.ts         Uint32List, a growable Uint32Array
//   intern.ts      Interner, which stores each name once
//   build.ts       folderSortKey, the folder order; builder(): files.exported.txt -> Built
//   open.ts        open(): Built -> Index
//   lookup.ts      the folder and offset lookups the search uses
//   path-query.ts  pathQuery(): the full-path search the worker answers with
//
// The worker imports only this file. Rollup lays modules out in the order they are imported, so
// the order of the exports below, and of the imports in each module, is the order of the code in
// the built worker; reordering them changes the build.

export { FORMAT } from './format.ts'
export { builder } from './build.ts'
export { open } from './open.ts'
export { pathQuery } from './path-query.ts'
