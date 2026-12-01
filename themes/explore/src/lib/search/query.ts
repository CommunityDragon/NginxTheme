// Query side of the index: parse the terms (./query-terms.ts), mark matching directories
// (./query-dirs.ts, ./query-folders.ts), test block signatures, then rank and collect hits
// (./query-scan.ts, ./query-hits.ts). Functions take the Index they read (`index`); the loops live
// in ./scan-dirs.ts and ./scan-blocks.ts.
import { inheritDirs, scopeOf, termDirs } from "./query-dirs.ts";
import { folderHits } from "./query-folders.ts";
import { type Scanner, scanner } from "./query-scan.ts";
import { parseTerms } from "./query-terms.ts";
import { sortByBound, testSignatures } from "./scan-blocks.ts";
import type { Index } from "./search-index.ts";
import { Top } from "./top.ts";
import type { Glob, Result, Snap, Term } from "./types.ts";

/** Run a query; a generator so the worker can slice it and drop it when stale.
 *  During the scan it yields functions that snapshot the current top hits. */
export function* search(
  index: Index,
  query: string,
  scopeDir = 0,
  limit = 50,
): Generator<Snap | undefined, Result, void> {
  // the loops live in scanner()'s closures (./query-scan.ts): V8 optimizes those, not a
  // generator's own body
  const prepared = prepare(index, query, scopeDir, limit);
  if ("items" in prepared) {
    return prepared;
  }
  const { candidateCount, scan, bound, kthKey, snap, end } = prepared;

  let sliceStart = performance.now();
  let candidate = 0;
  for (; candidate < candidateCount; candidate++) {
    if (!index.exhaustive && bound(candidate) >= kthKey()) {
      break;
    }
    scan(candidate, true);
    if ((candidate & 31) === 31 && performance.now() - sliceStart > 4) {
      yield snap(false);
      sliceStart = performance.now();
    }
  }

  if (candidate < candidateCount) {
    // top-K is final; count the remaining matches
    yield snap(true);
    sliceStart = performance.now();
    for (; candidate < candidateCount; candidate++) {
      scan(candidate, false);
      if ((candidate & 63) === 63 && performance.now() - sliceStart > 4) {
        yield snap(true);
        sliceStart = performance.now();
      }
    }
  }

  return end();
}

/** Everything before the block scan: a cached Result when the same query ran last, else the
 *  sorted candidate blocks and a Scanner over them. */
function prepare(index: Index, query: string, scopeDir: number, limit: number): Result | Scanner {
  index.syncDirs();
  if (!index.done) {
    index.flushStart(false); // the incomplete last block: bits in both halves
  }
  const { terms, globs } = parseTerms(index, query);
  const termCount = terms.length;
  if (termCount === 0) {
    return { items: [], total: 0, dirs: 0, done: index.done };
  }
  const blockShift = index.params.bs;
  const key = queryKey(terms, globs);
  const previous = index.lastQuery;
  const isSameFiles =
    previous !== null && previous.scope === scopeDir && previous.fileCount === index.fileCount;
  if (isSameFiles && previous.key === key && isReusable(previous.result, index.done, limit)) {
    return previous.result;
  }
  index.dirMatches.fill(0);
  index.headDirMatches.fill(0);
  const scope = scopeOf(index, scopeDir);
  const allTerms = (1 << termCount) - 1 || -1;
  const blockCount = index.blockCount();
  const firstBlock = scope.firstFile >> blockShift;
  const endBlock = scope.endFile ? ((scope.endFile - 1) >> blockShift) + 1 : 0;
  const rowWords = (blockCount + 31) >> 5;
  const anyDirMatch = new Uint32Array(rowWords * termCount);
  const allDirMatch = new Uint32Array(rowWords * termCount);
  // 1. which dirs contain each term (relative to the scope).
  // Terms without "/" are matched against the ~7k unique path segments, then inherited
  // down the tree. Terms with "/" are split into segments and chained up the parents:
  // "ins/x/ba" = a dir whose segment ends in "ins", a child named "x", a child starting "ba".
  const segmentMatches = termDirs(index, terms, scope, rowWords);

  // Ranking key (lower is better), packed into one float (see scan() in ./query-scan.ts):
  //   tier (sum over ranked terms: 0 exact/stem, 1 name prefix, 2 word start, 3 inside a word,
  //   4 only in a folder), then depth, name length, match position, the folder bit (files
  //   first on a tie), id.
  // Tier, depth and length come first so a block's best possible key can be bounded from its
  // signature and its smallest (depth, length): blocks are visited best-bound first and the
  // top-K is final as soon as the next bound can't beat the K-th key. Counting the rest of
  // the matches continues afterwards (cheaper, and cancellable).
  const top = new Top(limit);
  const rankAll = termMask(terms, (term) => term.rank);
  const hitRank = termMask(terms, namesFolder);

  // 2. inherit matches down the tree; per term, candidate blocks from folders:
  //    anyDirMatch = a file's dir contains term i, allDirMatch = every file's dir does
  const hitDirs = inheritDirs(index, scope, {
    termCount,
    rowWords,
    anyDirMatch,
    allDirMatch,
    hitRank,
    allTerms,
  });

  // 3. folders whose own name matches
  const dirs = folderHits(index, { terms, globs, hitDirs, segmentMatches, rankAll, hitRank }, top);

  const previousBlocks =
    isSameFiles && narrowsPrevious(previous.key, terms, globs) ? previous.blocks : null;
  const hitBlocks = new Uint32Array(rowWords);

  // 4. signature test of every block in scope -> candidates with a lower bound on their key
  const passedBlocks = new Uint32Array(Math.max(0, endBlock - firstBlock));
  const passedBounds = new Uint32Array(passedBlocks.length);
  // per block: bit i = term i's name signature passed; bit 31 = every term matches every file
  // through its folders (so the block needs no name match at all)
  const nameMasks = new Uint32Array(blockCount ? endBlock : 0);
  const candidateCount = testSignatures(terms, index, {
    firstBlock,
    endBlock,
    previousBlocks,
    rowWords,
    anyDirMatch,
    allDirMatch,
    headBlocks: segmentMatches.headBlocks,
    nameMasks,
    passedBlocks,
    passedBounds,
  });
  const [candidates, bounds] = sortByBound(passedBlocks, passedBounds, candidateCount);

  // 5. scan candidates best-bound first
  return scanner(index, {
    terms,
    globs,
    key,
    scopeDir,
    scope,
    nameMasks,
    candidates,
    bounds,
    candidateCount,
    hitBlocks,
    top,
    dirs,
  });
}

/** the query as the key its result is kept under: unranked terms marked "*", then "|" and the
 *  globs */
function queryKey(terms: Term[], globs: Glob[]) {
  const termKeys = terms.map((term) => `${term.rank ? "" : "*"}${term.text}`).join(" ");
  const globKeys = globs.map((glob) => `${glob.anchoredStart}${glob.parts}${glob.anchoredEnd}`);
  return `${termKeys}|${globKeys}`;
}

/** a result from before the list finished says done:false; the same files are now final */
function isReusable(result: Result, isDone: boolean, limit: number) {
  return result.done === isDone && result.items.length >= Math.min(limit, result.total);
}

/** bit i set for each term i that passes the test */
function termMask(terms: Term[], test: (term: Term) => boolean) {
  let mask = 0;
  for (let i = 0; i < terms.length; i++) {
    if (test(terms[i])) {
      mask |= 1 << i;
    }
  }
  return mask;
}

/** a term that makes a folder a hit with its own name: a plain term, or a "/" term whose tail
 *  (or, without a tail, last head part) names it */
function namesFolder(term: Term) {
  return term.rank && (term.head === "" || term.tail !== "" || term.head.length > 1);
}

/**
 * Whether the previous query's candidate blocks hold every candidate of this one: both plain (no
 * globs, no unranked terms) and each previous word inside one of these terms.
 */
function narrowsPrevious(previousKey: string, terms: Term[], globs: Glob[]) {
  const [previousWords, previousGlobs] = previousKey.split("|");
  const isPlain = previousGlobs === "" && globs.length === 0 && !previousKey.includes("*");
  return (
    isPlain &&
    previousWords.split(" ").every((word) => terms.some((term) => term.text.includes(word)))
  );
}
