// A query's results: ranking keys back to paths (original case) with the spans to highlight,
// and the glob test, which needs the full path.
import type { Index } from "./search-index.ts";
import { decodeOut } from "./text.ts";
import { ID_SPAN } from "./top.ts";
import type { Glob, Hit, Term } from "./types.ts";

/** Ranking keys (see scan() in ./query-scan.ts) -> result rows. */
export function hits(index: Index, keys: Float64Array, count: number, terms: Term[]): Hit[] {
  const items: { hit: Hit; rank: number; copy: number }[] = [];
  for (let k = 0; k < count; k++) {
    const key = keys[k];
    const id = key % ID_SPAN;
    const rank = Math.floor(key / ID_SPAN);
    // the bit above the id says folder (keys are doubles past 2^32, so no bitwise ops)
    const hit = rank % 2 === 1 ? dirHit(index, id, terms) : fileHit(index, id, terms);
    items.push({ hit, rank, copy: copyOf(hit.path) });
  }
  // equal ranks are in the list's order, which has Brazil's and Arabic's copies first
  return items.sort((a, b) => a.rank - b.rank || a.copy - b.copy).map(({ hit }) => hit);
}

/** The client has most files once more for each language and region: 0 for the file everybody means,
 *  1 for a language's, 2 for a region's. */
function copyOf(path: string): number {
  const match = /^plugins\/[^/]+\/([^/]+)\/([^/]+)/.exec(path);
  if (match === null || (match[1] === "global" && match[2] === "default")) {
    return 0;
  }
  return match[1] === "global" ? 1 : 2;
}

/** Whether a file's full path matches every glob: parts in order, anchored ones at a segment
 *  start (anchoredStart) or at the end (anchoredEnd). */
export function globsMatch(index: Index, globs: Glob[], file: number, dir: number): boolean {
  const path = dirPath(index, dir, false) + fileName(index, file, false);
  return globs.every((glob) => globMatches(path, glob));
}

/** whether the path holds the glob's parts in order */
function globMatches(path: string, glob: Glob): boolean {
  const last = glob.parts.length - 1;
  let at = 0;
  for (let k = 0; k <= last; k++) {
    const part = glob.parts[k];
    let found = path.indexOf(part, at);
    if (k === 0 && glob.anchoredStart) {
      found = segmentStart(path, part, found);
    }
    if (k === last && glob.anchoredEnd) {
      found = endMatch(path, part, at);
      // a lone part anchored at both ends is the whole name
      const isWholeName = k === 0 && glob.anchoredStart;
      if (isWholeName && !startsSegment(path, found)) {
        found = -1;
      }
    }
    if (found < 0) {
      return false;
    }
    at = found + part.length;
  }
  return true;
}

/** the first match from `found` on that starts a segment, -1 for none */
function segmentStart(path: string, part: string, found: number): number {
  let start = found;
  while (start > 0 && !startsSegment(path, start)) {
    start = path.indexOf(part, start + 1);
  }
  return start;
}

/** where the part ends the path (at `at` or after), -1 if it does not */
function endMatch(path: string, part: string, at: number): number {
  const endAt = path.length - part.length;
  const isMatch = endAt >= at && path.startsWith(part, endAt);
  return isMatch ? endAt : -1;
}

function startsSegment(path: string, start: number): boolean {
  return start === 0 || path[start - 1] === "/";
}

/** A dir's path with its trailing "/"; original: as written, else lowercased. */
export function dirPath(index: Index, dir: number, original: boolean): string {
  const paths = original && index.originalDirPaths ? index.originalDirPaths : index.dirPaths;
  return paths.slice(index.dirOffsets[dir], index.dirOffsets[dir + 1] - 1);
}

/** A file's name; original: as written, else lowercased. */
function fileName(index: Index, file: number, original: boolean): string {
  const [lowerPiece, originalPiece, base] = index.piece((file / index.filesPerPiece) | 0);
  return (original && originalPiece ? originalPiece : lowerPiece).slice(
    index.nameOffsets[file] - base,
    index.nameOffsets[file + 1] - base - 1,
  );
}

/** [start, end) pairs of each term's first match at or after `from` (else its last one). */
function highlightSpans(lowerPath: string, from: number, terms: Term[]): number[] {
  const spans: number[] = [];
  for (const term of terms) {
    let at = lowerPath.indexOf(term.text, from);
    if (at < 0) {
      at = lowerPath.lastIndexOf(term.text);
    }
    if (at >= 0) {
      spans.push(at, at + term.text.length);
    }
  }
  return spans;
}

/** The result row of a file. */
function fileHit(index: Index, file: number, terms: Term[]): Hit {
  const dir = index.fileDir[file];
  const lowerDir = dirPath(index, dir, false);
  const lowerPath = lowerDir + fileName(index, file, false);
  return {
    path: decodeOut(dirPath(index, dir, true) + fileName(index, file, true)),
    nameStart: lowerDir.length,
    isFolder: 0,
    highlights: highlightSpans(lowerPath, lowerDir.length, terms),
  };
}

/** The result row of a folder. */
function dirHit(index: Index, dir: number, terms: Term[]): Hit {
  const lowerPath = dirPath(index, dir, false);
  const nameStart = lowerPath.lastIndexOf("/", lowerPath.length - 2) + 1;
  return {
    path: decodeOut(dirPath(index, dir, true)),
    nameStart,
    isFolder: 1,
    highlights: highlightSpans(lowerPath, nameStart, terms),
  };
}
