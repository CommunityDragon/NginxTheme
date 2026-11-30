// A query's results: ranking keys back to paths (original case) with the spans to highlight,
// and the glob test, which needs the full path.
import type { Index } from "./search-index.ts";
import { decodeOut } from "./text.ts";
import { ID_SPAN } from "./top.ts";
import type { Glob, Hit, Term } from "./types.ts";

/** Ranking keys (see scan() in ./query-scan.ts) -> result rows. */
export function hits(index: Index, keys: Float64Array, count: number, terms: Term[]): Hit[] {
  const items: Hit[] = [];
  for (let k = 0; k < count; k++) {
    const key = keys[k];
    const id = key % ID_SPAN;
    // the bit above the id says folder (keys are doubles past 2^32, so no bitwise ops)
    items.push(
      Math.floor(key / ID_SPAN) % 2 ? dirHit(index, id, terms) : fileHit(index, id, terms),
    );
  }
  return items;
}

/** Whether a file's full path matches every glob: parts in order, anchored ones at a segment
 *  start (anchoredStart) or at the end (anchoredEnd). */
export function globsMatch(index: Index, globs: Glob[], file: number, dir: number): boolean {
  const path = dirPath(index, dir, false) + fileName(index, file, false);
  for (const glob of globs) {
    let at = 0;
    for (let k = 0; k < glob.parts.length; k++) {
      const part = glob.parts[k];
      let found = path.indexOf(part, at);
      if (k === 0 && glob.anchoredStart)
        while (found > 0 && path[found - 1] !== "/") found = path.indexOf(part, found + 1);
      if (k === glob.parts.length - 1 && glob.anchoredEnd) {
        const endAt = path.length - part.length;
        found =
          endAt >= at &&
          path.startsWith(part, endAt) &&
          (k || !glob.anchoredStart || endAt === 0 || path[endAt - 1] === "/")
            ? endAt
            : -1;
      }
      if (found < 0) return false;
      at = found + part.length;
    }
  }
  return true;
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
    if (at < 0) at = lowerPath.lastIndexOf(term.text);
    if (at >= 0) spans.push(at, at + term.text.length);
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
