// pathQuery(): the search the search dialog uses (through the worker). It matches against the
// whole path of each file and lists matches in tree order. Folders are never results, only files.
//
// This is hot code: it runs on every keystroke over a list of up to a million files. The loops
// over the files stay index loops over the Index's typed arrays (laid out in types.ts, on the
// Built interface), with everything they read held in locals. The steps around them only prepare
// what they read, once per query.
//
// pathQuery() finds the files of the scope and hands them to one of two searches:
// - searchByExpression(), for a regular expression: it builds and tests every path;
// - searchByTerms(), for terms: parseTerms() splits the query, markTerm() marks the folders and
//   names that hold each plain term, and only the files that pass those marks get their path built.
// pathMaker() builds the paths for both.

import { entryAt, escapeRegExp, findFolder } from "./lookup.ts";
import type { Index, PathQueryResult } from "./types.ts";

/** One query: the files it searches, the most paths it lists, and the answer it fills in. */
interface Search {
  index: Index;
  /** The first file item in the scope. The scope's files are items firstFile .. endFile - 1. */
  firstFile: number;
  endFile: number;
  limit: number;
  /** An item's path relative to the patch (pathMaker). */
  fullPath: (item: number) => string;
  result: PathQueryResult;
}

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
  const { dirs: folderPaths, nDirs: folderCount, dirEnd: subtreeEnd, fileStart } = index;
  const scopeFolder = scope ? findFolder(folderPaths, scope) : 0;
  const result: PathQueryResult = { total: 0, paths: [], durationMs: 0, capped: false };
  queryText = queryText.trim();
  if (scopeFolder < 0 || !queryText) {
    return result;
  }

  // The files of the scope's whole subtree are one contiguous item range.
  const search: Search = {
    index,
    firstFile: folderCount + fileStart[scopeFolder],
    endFile: folderCount + fileStart[subtreeEnd[scopeFolder]],
    limit,
    fullPath: pathMaker(index),
    result,
  };
  if (regex) {
    searchByExpression(search, queryText);
  } else {
    searchByTerms(search, queryText);
  }

  result.durationMs = performance.now() - startTime;
  return result;
}

/**
 * A function that gives an item's path relative to the patch, as in the file list. Each folder's
 * path plus "/" is built on first use and kept for the next file in that folder.
 */
function pathMaker(index: Index) {
  const {
    dirs: folderPaths,
    names: namesText,
    nameOff: nameOffsets,
    nDirs: folderCount,
    itemParent,
    itemName,
  } = index;
  const nameText = (name: number) => namesText.slice(nameOffsets[name], nameOffsets[name + 1] - 1);
  const folderPrefix: string[] = new Array(folderCount);
  return (item: number) =>
    (folderPrefix[itemParent[item]] ??= itemParent[item]
      ? `${folderPaths[itemParent[item]].slice(1)}/`
      : "") + nameText(itemName[item]);
}

/**
 * Tests `queryText`, one case-insensitive regular expression, on the path of every file in the
 * scope. An invalid expression sets `result.error`. Counting stops at the limit, with `capped`.
 */
function searchByExpression(search: Search, queryText: string) {
  const { firstFile, endFile, limit, fullPath, result } = search;
  let expression: RegExp;
  try {
    expression = new RegExp(queryText, "i");
  } catch (error) {
    result.error = (error as Error).message;
    return;
  }

  for (let item = firstFile; item < endFile; item++) {
    if (!expression.test(fullPath(item))) {
      continue;
    }
    if (result.total === limit) {
      result.capped = true;
      return;
    }
    result.total++;
    if (result.paths.length < limit) {
      result.paths.push(fullPath(item));
    }
  }
}

/**
 * Lists the files that match every term. A file passes a plain term when its folder's path or its
 * name holds it (two array lookups); a file that passes all of them is then tested against the
 * patterns on its full path.
 */
function searchByTerms(search: Search, queryText: string) {
  const { plainTerms, patternTerms } = parseTerms(queryText);
  const termMarks = plainTerms.map((term) => markTerm(search.index, term));

  const {
    index: { itemParent, itemName },
    firstFile,
    endFile,
    limit,
    fullPath,
    result,
  } = search;
  for (let item = firstFile; item < endFile; item++) {
    let matchesAll = true;
    for (const [folderMarks, nameMarks] of termMarks) {
      if (!folderMarks[itemParent[item]] && !nameMarks[itemName[item]]) {
        matchesAll = false;
      }
    }
    if (!matchesAll) {
      continue;
    }
    if (patternTerms.length) {
      const filePath = fullPath(item);
      if (!patternTerms.every((pattern) => pattern.test(filePath))) {
        continue;
      }
    }
    result.total++;
    if (result.paths.length < limit) {
      result.paths.push(fullPath(item));
    }
  }
}

/**
 * Splits the query into plain terms (substrings) and pattern terms (those with "/" or "*"). The
 * pieces of a pattern between "/" and "*" never span a "/", so they are added as plain terms too,
 * to rule out most files before the pattern is tested on the paths that pass.
 */
function parseTerms(queryText: string) {
  const plainTerms: string[] = [];
  const patternTerms: RegExp[] = [];
  for (let term of queryText.toLowerCase().split(/\s+/)) {
    // Strip "*" at either end: a substring match is unanchored anyway, and a leading ".*" would
    // backtrack badly.
    term = term.replace(/^\*+|\*+$/g, "");
    if (!term) {
      continue;
    }
    for (const piece of term.split(/[/*]/)) {
      if (piece && piece !== term) {
        plainTerms.push(piece);
      }
    }
    if (/[/*]/.test(term)) {
      patternTerms.push(new RegExp(term.split(/\*+/).map(escapeRegExp).join(".*?")));
    } else {
      plainTerms.push(term);
    }
  }
  return { plainTerms, patternTerms };
}

/** [the folders whose path holds `term`, the names that hold it], each marked 1 by its id. */
function markTerm(index: Index, term: string) {
  const { dirs: folderPaths, names: namesText, nameOff: nameOffsets, nDirs: folderCount } = index;
  const folderMarks = new Uint8Array(folderCount);
  for (let folder = 0; folder < folderCount; folder++) {
    if (folderPaths[folder].includes(term)) {
      folderMarks[folder] = 1;
    }
  }

  const nameMarks = new Uint8Array(nameOffsets.length - 1);
  for (let position = namesText.indexOf(term); position >= 0; ) {
    const name = entryAt(nameOffsets, position);
    nameMarks[name] = 1;
    // Go on after this name: one match per name is enough.
    position = namesText.indexOf(term, nameOffsets[name + 1]);
  }
  return [folderMarks, nameMarks];
}
