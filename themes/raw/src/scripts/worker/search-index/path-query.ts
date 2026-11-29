// pathQuery(): the search the search dialog uses (through the worker). It matches against the
// whole path of each file and lists matches in tree order. Folders are never results, only files.

import { entryAt, escapeRegExp, findFolder } from "./lookup.ts";
import type { Index, PathQueryResult } from "./types.ts";

/**
 * The files whose full path matches, in tree order.
 * @param queryText Space-separated terms that must all match, each a case-insensitive substring
 *   of the path; "*" inside a term is a wildcard and "/" matches literally.
 * @param scope A folder inside the patch ('/game/assets') to search in, or '' for the whole patch.
 * @param limit The most paths to return.
 * @param regex When true, `queryText` is one case-insensitive regular expression over the path.
 * @returns Up to `limit` paths, relative to the patch. For a regular expression, `total` stops
 *   counting at `limit` (and `capped` is set), since every path has to be built to test it.
 */
export function pathQuery(
  index: Index,
  queryText: string,
  scope = "",
  limit = 10000,
  regex = false,
): PathQueryResult {
  const startTime = performance.now();
  const {
    dirs: folderPaths,
    names: namesText,
    nameOff: nameOffsets,
    nDirs: folderCount,
    dirEnd: subtreeEnd,
    fileStart,
    itemParent,
    itemName,
  } = index;
  const scopeFolder = scope ? findFolder(folderPaths, scope) : 0;
  const result: PathQueryResult = { total: 0, paths: [], durationMs: 0, capped: false };
  queryText = queryText.trim();
  if (scopeFolder < 0 || !queryText) return result;

  // The files of the scope's whole subtree are one contiguous item range.
  const firstFile = folderCount + fileStart[scopeFolder];
  const endFile = folderCount + fileStart[subtreeEnd[scopeFolder]];
  const nameText = (name: number) => namesText.slice(nameOffsets[name], nameOffsets[name + 1] - 1);

  // Each folder's path plus "/", relative to the patch as in the file list; built on first use.
  const folderPrefix: string[] = new Array(folderCount);
  const fullPath = (item: number) =>
    (folderPrefix[itemParent[item]] ??= itemParent[item]
      ? `${folderPaths[itemParent[item]].slice(1)}/`
      : "") + nameText(itemName[item]);
  const keepPath = (item: number) =>
    result.paths.length < limit && result.paths.push(fullPath(item));
  const finish = () => ((result.durationMs = performance.now() - startTime), result);

  if (regex) {
    let expression: RegExp;
    try {
      expression = new RegExp(queryText, "i");
    } catch (error) {
      return ((result.error = (error as Error).message), finish());
    }
    for (let item = firstFile; item < endFile; item++) {
      if (!expression.test(fullPath(item))) continue;
      if (result.total === limit) return ((result.capped = true), finish());
      result.total++;
      keepPath(item);
    }
    return finish();
  }

  // A term without "/" or "*" matches a file when it is in the folder path or in the name. Both
  // are marked once up front, so testing a file takes two array lookups per term.
  const plainTerms: string[] = [];
  const patternTerms: RegExp[] = [];
  for (let term of queryText.toLowerCase().split(/\s+/)) {
    // Strip "*" at either end: a substring match is unanchored anyway, and a leading ".*" would
    // backtrack badly.
    term = term.replace(/^\*+|\*+$/g, "");
    if (!term) continue;
    // The pieces between "/" and "*" never span a "/", so they can prefilter like plain terms,
    // before the full pattern is tested on the paths that pass.
    for (const piece of term.split(/[/*]/)) if (piece && piece !== term) plainTerms.push(piece);
    if (/[/*]/.test(term))
      patternTerms.push(new RegExp(term.split(/\*+/).map(escapeRegExp).join(".*?")));
    else plainTerms.push(term);
  }

  // Per plain term: [folders whose path contains it, names that contain it], both by id.
  const termMarks = plainTerms.map((term) => {
    const folderMarks = new Uint8Array(folderCount);
    for (let folder = 0; folder < folderCount; folder++)
      if (folderPaths[folder].includes(term)) folderMarks[folder] = 1;
    const nameMarks = new Uint8Array(nameOffsets.length - 1);
    for (let position = namesText.indexOf(term); position >= 0; ) {
      const name = entryAt(nameOffsets, position);
      nameMarks[name] = 1;
      // Go on after this name: one match per name is enough.
      position = namesText.indexOf(term, nameOffsets[name + 1]);
    }
    return [folderMarks, nameMarks];
  });

  for (let item = firstFile; item < endFile; item++) {
    let matchesAll = true;
    for (const [folderMarks, nameMarks] of termMarks)
      if (!folderMarks[itemParent[item]] && !nameMarks[itemName[item]]) matchesAll = false;
    if (!matchesAll) continue;
    if (patternTerms.length) {
      const filePath = fullPath(item);
      if (!patternTerms.every((pattern) => pattern.test(filePath))) continue;
    }
    result.total++;
    keepPath(item);
  }
  return finish();
}
