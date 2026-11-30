// Directory side of a query: the scope, which dirs contain each term, and inheriting those
// matches down the tree into per-term candidate blocks.
import { dirPath } from "./query-hits.ts";
import { inheritDirMatches, markOwnBlocks, orBit } from "./scan-dirs.ts";
import type { Index } from "./search-index.ts";
import { isWordBoundary } from "./text.ts";
import type { Term, U8Array, U32Array } from "./types.ts";

/** The dirs [lo, hi) and files [f0, f1) a query covers; inScope marks the dirs when the input
 *  isn't sorted. */
export interface Scope {
  lo: number;
  hi: number;
  f0: number;
  f1: number;
  inScope: Uint8Array | null;
}

/** Per segment and term: which terms a segment contains (bits), how well (tier) and where (pos);
 *  DC: per term, the blocks with own files of the dirs ending with a "/" term's head. */
export interface SegmentMatches {
  segBits: U32Array;
  segTier: U8Array;
  segPos: U8Array;
  DC: U32Array | null;
}

/** The dir and file ranges under `scopeDir` (0 = everything). */
export function scopeOf(index: Index, scopeDir: number): Scope {
  const dirCount = index.nd;
  const sorted = index.sorted;
  // scope: dirs (scopeDir, subEnd) and, when sorted, files [dirFirst, dirEnd)
  const scopeRoot = scopeDir;
  // (unsorted input: subtrees aren't contiguous, so fall back to a per-dir prefix test)
  const firstDir = sorted && scopeRoot ? scopeRoot + 1 : 1;
  const endDir = sorted && scopeRoot ? index.subEnd[scopeRoot] : dirCount;
  let firstFile = 0;
  let endFile = index.n;
  let inScope: Uint8Array | null = null;
  if (scopeRoot) {
    if (sorted) {
      firstFile = index.dirFirst[scopeRoot];
      endFile = index.dirEnd[scopeRoot] || firstFile;
    } else {
      const dirPaths = index.dirStr;
      const dirOff = index.dirOff;
      inScope = new Uint8Array(dirCount);
      const prefix = dirPath(index, scopeRoot, false);
      for (let dir = 0; dir < dirCount; dir++)
        inScope[dir] = +(dir !== scopeRoot && dirPaths.startsWith(prefix, dirOff[dir]));
    }
  }
  return { lo: firstDir, hi: endDir, f0: firstFile, f1: endFile, inScope };
}

/** Marks in index.own the dirs whose own name contains each term, and in index.dc the dirs
 *  ending with the head of a "/" term with a tail. Bit i of a mark stands for term i. */
export function termDirs(
  index: Index,
  terms: Term[],
  scope: Scope,
  rowWords: number,
): SegmentMatches {
  const { lo: firstDir, hi: endDir, inScope } = scope;
  const termCount = terms.length;
  const blockShift = index.p.bs;
  const headDirBits = index.dc;
  const segmentCount = index.ns;
  const segOff = index.segOff;
  const segmentText = index.segStr;
  const segmentTerms = new Uint32Array(segmentCount);
  const segmentTiers = new Uint8Array(segmentCount * termCount);
  const segmentPositions = new Uint8Array(segmentCount * termCount);
  // "/" terms with a tail: names can only match directly in a dir ending with the head
  // (blocks between that dir's first and last own file)
  let headBlocks: U32Array | null = null;
  const own = index.own;
  own.fill(0);
  const segmentStart = index.segDir0;
  const dirsBySegment = index.segDirs;
  for (let i = 0; i < termCount; i++) {
    const bit = 1 << i;
    const termText = terms[i].s;
    if (!terms[i].head) {
      let segment = 0;
      for (
        let found = segmentText.indexOf(termText);
        found >= 0;
        found = segmentText.indexOf(termText, segOff[segment + 1])
      ) {
        while (segOff[segment + 1] <= found) segment++;
        segmentTerms[segment] |= bit;
        const position = found - segOff[segment];
        segmentPositions[segment * termCount + i] = Math.min(position, 62);
        segmentTiers[segment * termCount + i] =
          position === 0
            ? termText.length === segOff[segment + 1] - 1 - segOff[segment]
              ? 0
              : 1
            : isWordBoundary(segmentText.charCodeAt(found - 1))
              ? 2
              : 3;
        for (let k = segmentStart[segment]; k < segmentStart[segment + 1]; k++) {
          const dir = dirsBySegment[k];
          if (dir >= firstDir && dir < endDir && (!inScope || inScope[dir])) own[dir] |= bit;
        }
      }
      continue;
    }
    const parts = terms[i].head.split("/");
    parts.pop();
    // endsWithHead: dir path ends with the head (its first part may end a longer segment)
    let endsWithHead: Uint8Array | null = null;
    let headDirList: U32Array | null = null;
    for (let k = 0; k < parts.length; k++)
      [endsWithHead, headDirList] = dirsOf(
        index,
        segMatch(index, parts[k], k ? 1 : 0),
        endsWithHead,
        firstDir,
        endDir,
        inScope,
      );
    if (!endsWithHead || !headDirList) continue;
    const tail = terms[i].tail;
    if (!tail) {
      orBit(own, headDirList, bit);
      continue;
    }
    if (index.sorted && !headBlocks) headBlocks = new Uint32Array(rowWords * termCount);
    orBit(headDirBits, headDirList, bit);
    if (headBlocks)
      markOwnBlocks(
        headBlocks,
        i * rowWords,
        headDirList,
        index.dirOwn0,
        index.dirOwn1,
        blockShift,
      );
    orBit(
      own,
      dirsOf(index, segMatch(index, tail, 2), endsWithHead, firstDir, endDir, inScope)[1],
      bit,
    );
  }
  return { segBits: segmentTerms, segTier: segmentTiers, segPos: segmentPositions, DC: headBlocks };
}

/** Inherits index.own down the tree into index.dm and fills anyDirMatch (and, sorted,
 *  allDirMatch); returns the folder hits (see inheritDirMatches() in ./scan-dirs.ts). */
export function inheritDirs(
  index: Index,
  termCount: number,
  scope: Scope,
  rowWords: number,
  anyDirMatch: U32Array,
  allDirMatch: U32Array,
  hitRank: number,
  allTerms: number,
): U32Array {
  const { lo: firstDir, hi: endDir, inScope } = scope;
  const own = index.own;
  const dirMatches = index.dm;
  const blockShift = index.p.bs;
  if (index.sorted)
    return inheritDirMatches(
      own,
      dirMatches,
      index.subEnd,
      index.dirFirst,
      index.dirEnd,
      firstDir,
      endDir,
      termCount,
      blockShift,
      rowWords,
      anyDirMatch,
      allDirMatch,
      hitRank,
      allTerms,
    );
  // unsorted input: dirs aren't in preorder ranges, so walk them all (parents come first)
  const dirPar = index.dirPar;
  const hitDirList: number[] = [];
  for (let dir = firstDir; dir < endDir; dir++) {
    if (inScope && !inScope[dir]) continue;
    dirMatches[dir] = own[dir] | dirMatches[dirPar[dir]];
    if (own[dir] & hitRank && (dirMatches[dir] & allTerms) === allTerms) hitDirList.push(dir);
  }
  const hitDirs = Uint32Array.from(hitDirList);
  const fileDir = index.fileDir;
  const fileCount = index.n;
  for (let file = 0; file < fileCount; file++) {
    const dirTerms = dirMatches[fileDir[file]];
    if (dirTerms)
      for (let i = 0; i < termCount; i++)
        if (dirTerms & (1 << i))
          anyDirMatch[i * rowWords + (file >> (blockShift + 5))] |=
            1 << ((file >> blockShift) & 31);
  }
  return hitDirs;
}

/** Segments matching a piece of a "/" term: 0 suffix ("…ins/"), 1 exact, 2 prefix ("/ba…").
 *  segStr separates segments with "\n", so the newlines anchor the pattern. */
function segMatch(index: Index, part: string, how: 0 | 1 | 2): number[] | null {
  if (!part) return how === 1 ? [] : null;
  const segOff = index.segOff;
  const segmentText = index.segStr;
  const matches: number[] = [];
  const pattern = how === 0 ? `${part}\n` : how === 1 ? `\n${part}\n` : `\n${part}`;
  const skip = how === 0 ? 0 : 1;
  let segment = 0;
  for (
    let found = segmentText.indexOf(pattern);
    found >= 0;
    found = segmentText.indexOf(pattern, found + 1)
  ) {
    const at = found + skip;
    while (segOff[segment + 1] <= at) segment++;
    matches.push(segment);
  }
  return matches;
}

/** Dirs in [firstDir, endDir) whose segment is in segmentIds (null = any) and, if given, whose
 *  parent is marked in parentMarks; returned as a mark array plus the list of marked dirs. */
function dirsOf(
  index: Index,
  segmentIds: number[] | null,
  parentMarks: Uint8Array | null,
  firstDir: number,
  endDir: number,
  inScope: Uint8Array | null,
): [Uint8Array, U32Array] {
  const marked = new Uint8Array(index.nd);
  const dirPar = index.dirPar;
  let markedList: U32Array;
  let count = 0;
  if (!segmentIds) {
    markedList = new Uint32Array(Math.max(0, endDir - firstDir));
    for (let dir = firstDir; dir < endDir; dir++)
      if ((!parentMarks || parentMarks[dirPar[dir]]) && (!inScope || inScope[dir])) {
        marked[dir] = 1;
        markedList[count++] = dir;
      }
    return [marked, markedList.subarray(0, count)];
  }
  const segmentStart = index.segDir0;
  const dirsBySegment = index.segDirs;
  let total = 0;
  for (const segment of segmentIds) total += segmentStart[segment + 1] - segmentStart[segment];
  markedList = new Uint32Array(total);
  for (const segment of segmentIds)
    for (let k = segmentStart[segment]; k < segmentStart[segment + 1]; k++) {
      const dir = dirsBySegment[k];
      if (
        dir >= firstDir &&
        dir < endDir &&
        !marked[dir] &&
        (!parentMarks || parentMarks[dirPar[dir]]) &&
        (!inScope || inScope[dir])
      ) {
        marked[dir] = 1;
        markedList[count++] = dir;
      }
    }
  return [marked, markedList.subarray(0, count)];
}
