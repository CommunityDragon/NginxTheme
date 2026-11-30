// Scanning a query's candidate blocks: per-file name tiers, the full match test and the ranking
// keys, plus snapshots and the final result. search() in ./query.ts drives it in slices.
import type { Scope } from "./query-dirs.ts";
import { globsMatch, hits } from "./query-hits.ts";
import { endsWithAll } from "./scan-blocks.ts";
import type { Index } from "./search-index.ts";
import { NO_TIER } from "./signature.ts";
import { isWordBoundary } from "./text.ts";
import { ID_SPAN, type Top } from "./top.ts";
import type { Glob, Result, Snap, Term, U32Array } from "./types.ts";

/** The block scan of one query, as closures (V8 optimizes those, not a generator's body). */
export interface Scanner {
  /** candidate blocks */
  candidateCount: number;
  /** scan candidate j; score: also rank its hits (else only count them) */
  scan: (j: number, score: boolean) => void;
  /** lower bound on any ranking key in candidate j */
  bound: (j: number) => number;
  /** the K-th best key so far (see Top.kthKey()) */
  kthKey: () => number;
  /** a snapshot of the current top hits; settled: they are final */
  snap: (settled: boolean) => Snap;
  /** the final result, also kept in index.lastQuery */
  end: () => Result;
}

/** What prepare() in ./query.ts worked out for the scan. */
export interface ScanInput {
  terms: Term[];
  globs: Glob[];
  /** query key and scope, kept in index.last with the result */
  key: string;
  scopeDir: number;
  scope: Scope;
  /** per block: bit i = term i's name signature passed; bit 31 = all files match via folders */
  nameMasks: U32Array;
  /** candidate blocks, best bound first, and their bounds */
  candidates: U32Array;
  bounds: U32Array;
  candidateCount: number;
  /** blocks with a hit, for narrowing the next query */
  hitBlocks: U32Array;
  top: Top;
  /** folder hits already in top */
  dirs: number;
}

/** Build the Scanner for prepare()'s candidates. */
export function scanner(index: Index, input: ScanInput): Scanner {
  const {
    terms,
    globs,
    key,
    scopeDir,
    nameMasks,
    candidates,
    bounds,
    candidateCount,
    hitBlocks,
    top,
    dirs,
  } = input;
  const { firstFile: scopeFirst, endFile: scopeEnd, inScope } = input.scope;
  const termCount = terms.length;
  const fileCount = index.fileCount;
  const blockSize = index.blockSize;
  const blockShift = index.params.bs;
  const dirMatches = index.dirMatches;
  const headDirBits = index.headDirMatches;
  const nameOffsets = index.nameOffsets;
  const fileDir = index.fileDir;
  const dirDepth = index.dirDepth;
  // per file of the block being scanned: each term's best tier in the name (NO_TIER = none),
  // and where the first ranked term matched (63 = no ranked name match; capped at 62)
  const nameTiers = new Uint8Array(blockSize * termCount);
  const matchPositions = new Uint8Array(blockSize);
  const pieceFiles = index.filesPerPiece;
  // end-anchored glob parts without "/" ("*.ogg"): the name itself must end with them
  const nameEndings = globs
    .filter((glob) => glob.anchoredEnd && !glob.parts[glob.parts.length - 1].includes("/"))
    .map((glob) => glob.parts[glob.parts.length - 1]);
  let total = 0;
  let loadedPiece = -1;
  let pieceText = "";
  let pieceBase = 0;
  const scan = (candidate: number, score: boolean) => {
    const block = candidates[candidate];
    const word = block >> 5;
    const blockBit = 1 << (block & 31);
    const nameMask = nameMasks[block] & 0x7fffffff;
    let firstFile = block << blockShift;
    let endFile = firstFile + blockSize;
    if (firstFile < scopeFirst) firstFile = scopeFirst;
    if (endFile > scopeEnd) endFile = scopeEnd;
    const bulk = nameMasks[block] >>> 31 && !globs.length && !inScope;
    if (bulk) {
      // every file matches only through its folders
      total += endFile - firstFile;
      hitBlocks[word] |= blockBit;
      if (!score) return;
    }
    // per-file name tiers for terms whose signature passed
    nameTiers.fill(NO_TIER, 0, (endFile - firstFile) * termCount);
    matchPositions.fill(63);
    const pieceId = (firstFile / pieceFiles) | 0;
    if (pieceId !== loadedPiece) {
      loadedPiece = pieceId;
      [pieceText, , pieceBase] = index.piece(pieceId);
    }
    let blockNames = "";
    let blockOffset = 0;
    if (nameMask || nameEndings.length) {
      blockOffset = nameOffsets[firstFile] - pieceBase;
      blockNames = pieceText.slice(blockOffset, nameOffsets[endFile] - pieceBase);
    }
    for (let i = 0; i < termCount; i++) {
      if (!(nameMask & (1 << i))) continue;
      const term = terms[i];
      if (term.head) {
        if (!term.tail) continue;
        for (let file = firstFile; file < endFile; file++) {
          if (!(headDirBits[fileDir[file]] & (1 << i))) continue;
          const nameStart = nameOffsets[file] - pieceBase - blockOffset;
          if (blockNames.startsWith(term.tail, nameStart)) {
            const nameLength = nameOffsets[file + 1] - nameOffsets[file] - 1;
            nameTiers[(file - firstFile) * termCount + i] =
              term.tail.length === nameLength || blockNames[nameStart + term.tail.length] === "."
                ? 0
                : 1;
            if (term.rank && matchPositions[file - firstFile] === 63)
              matchPositions[file - firstFile] = 0;
          }
        }
        continue;
      }
      const termText = term.text;
      const startsWithSeparator = isWordBoundary(termText.charCodeAt(0));
      let file = firstFile;
      for (
        let found = blockNames.indexOf(termText);
        found >= 0;
        found = blockNames.indexOf(termText, found + 1)
      ) {
        while (nameOffsets[file + 1] - pieceBase - blockOffset <= found) file++;
        const nameStart = nameOffsets[file] - pieceBase - blockOffset;
        const position = found - nameStart;
        const nameLength = nameOffsets[file + 1] - nameOffsets[file] - 1;
        const tier =
          position === 0
            ? termText.length === nameLength ||
              blockNames.charCodeAt(found + termText.length) === 46
              ? 0
              : 1
            : startsWithSeparator || isWordBoundary(blockNames.charCodeAt(found - 1))
              ? 2
              : 3;
        const slot = (file - firstFile) * termCount + i;
        if (tier < nameTiers[slot]) nameTiers[slot] = tier;
        if (term.rank && matchPositions[file - firstFile] === 63)
          matchPositions[file - firstFile] = Math.min(position, 62);
        found = nameOffsets[file + 1] - pieceBase - blockOffset - 1; // first hit per name is enough
      }
    }
    let hit = false;
    for (let file = firstFile; file < endFile; file++) {
      const dir = fileDir[file];
      if (inScope && !inScope[dir]) continue;
      const dirTerms = dirMatches[dir];
      const row = (file - firstFile) * termCount;
      let tier = 0;
      let matchesAll = true;
      for (let i = 0; i < termCount; i++) {
        const nameTier = nameTiers[row + i];
        if (nameTier !== NO_TIER) tier += terms[i].rank ? nameTier : 0;
        else if (dirTerms & (1 << i)) tier += terms[i].rank ? 4 : 0;
        else {
          matchesAll = false;
          break;
        }
      }
      if (!matchesAll) continue;
      if (
        nameEndings.length &&
        !endsWithAll(
          blockNames,
          nameEndings,
          nameOffsets[file] - pieceBase - blockOffset,
          nameOffsets[file + 1] - pieceBase - blockOffset - 1,
        )
      )
        continue;
      if (globs.length && !globsMatch(index, globs, file, dir)) continue;
      hit = true;
      if (!bulk) total++;
      if (!score) continue;
      const nameLength = Math.min(nameOffsets[file + 1] - nameOffsets[file] - 1, 255);
      // key = ((((tier * 32 + depth) * 256 + nameLength) * 64 + position) * 2 + 0) * ID_SPAN
      // + file: depth 5 bits, length 8, position 6, then the folder bit (0: a file)
      top.put(
        (((tier * 32 + Math.min(dirDepth[dir], 31)) * 256 + nameLength) * 64 +
          matchPositions[file - firstFile]) *
          2 *
          ID_SPAN +
          file,
      );
    }
    if (hit) hitBlocks[word] |= blockBit;
  };
  const snap = (settled: boolean): Snap => {
    const snapshot: Snap = () => ({
      items: hits(index, top.keys, top.count, terms),
      total: total + dirs,
      dirs,
      done: index.done,
      partial: true,
      settled,
    });
    snapshot.now = settled;
    return snapshot;
  };
  return {
    candidateCount,
    scan,
    // lower bound on any key in candidate j: its bound packs (tier, depth, length) in the
    // high 20 bits and, in bit 0, "no ranked name match" (then the position is 63, else 0 at
    // best); then the block's first file id (ties on everything else go to the lower id)
    bound: (candidate) =>
      ((bounds[candidate] >>> 1) * 64 + (bounds[candidate] & 1) * 63) * 2 * ID_SPAN +
      candidates[candidate] * blockSize,
    kthKey: () => top.kthKey(),
    snap,
    end: () => {
      const result: Result = {
        items: hits(index, top.keys, top.count, terms),
        total: total + dirs,
        dirs,
        done: index.done,
      };
      index.lastQuery = {
        key,
        scope: scopeDir,
        fileCount,
        blocks: hitBlocks,
        result,
      };
      return result;
    },
  };
}
