// Scanning a query's candidate blocks: per-file name tiers, the full match test and the ranking
// keys, plus snapshots and the final result. search() in ./query.ts drives it in slices.
import type { Scope } from "./query-dirs.ts";
import { globsMatch, hits } from "./query-hits.ts";
import { endsWithAll } from "./scan-blocks.ts";
import type { Index } from "./search-index.ts";
import {
  NO_TIER,
  TIER_FOLDER,
  TIER_INSIDE,
  TIER_START,
  TIER_WHOLE,
  TIER_WORD,
} from "./signature.ts";
import { isWordBoundary } from "./text.ts";
import { ID_SPAN, type Top } from "./top.ts";
import type { Glob, Result, Snap, Term, U32Array } from "./types.ts";

/** nameMasks bit 31: every file of the block matches through its folders */
const ALL_VIA_FOLDERS = 0x80000000;
/** a match position: none yet, and the cap */
const NO_POSITION = 63;
const MAX_POSITION = 62;
const DOT = 46;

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
  // and where the first ranked term matched (NO_POSITION = no ranked name match)
  const nameTiers = new Uint8Array(blockSize * termCount);
  const matchPositions = new Uint8Array(blockSize);
  const pieceFiles = index.filesPerPiece;
  // end-anchored glob parts without "/" ("*.ogg"): the name itself must end with them
  const nameEndings = globs
    .filter((glob) => glob.anchoredEnd && !glob.parts[glob.parts.length - 1].includes("/"))
    .map((glob) => glob.parts[glob.parts.length - 1]);
  const hasGlobs = globs.length > 0;
  let total = 0;
  let loadedPiece = -1;
  let pieceText = "";
  let pieceBase = 0;
  // the names of the block being scanned, as a slice of its piece's text: a name starts at
  // nameOffsets[file] - namesBase in it
  let blockNames = "";
  let namesBase = 0;

  // one candidate block: count (and with score, rank) its files that match every term
  const scan = (candidate: number, score: boolean) => {
    const block = candidates[candidate];
    const word = block >> 5;
    const blockBit = 1 << (block & 31);
    const nameMask = nameMasks[block] & ~ALL_VIA_FOLDERS;
    const firstFile = Math.max(block << blockShift, scopeFirst);
    const endFile = Math.min((block << blockShift) + blockSize, scopeEnd);
    const isBulk = (nameMasks[block] & ALL_VIA_FOLDERS) !== 0 && !globs.length && !inScope;

    if (isBulk) {
      // every file matches only through its folders
      total += endFile - firstFile;
      hitBlocks[word] |= blockBit;
      if (!score) {
        return;
      }
    }

    nameTiers.fill(NO_TIER, 0, (endFile - firstFile) * termCount);
    matchPositions.fill(NO_POSITION);
    loadBlockNames(firstFile, endFile, nameMask !== 0 || nameEndings.length > 0);

    for (let i = 0; i < termCount; i++) {
      const signaturePassed = (nameMask & (1 << i)) !== 0;
      if (signaturePassed && terms[i].head) {
        tierTails(i, firstFile, endFile);
      } else if (signaturePassed) {
        tierNames(i, firstFile);
      }
    }

    const hit = keyFiles(firstFile, endFile, isBulk, score);
    if (hit) {
      hitBlocks[word] |= blockBit;
    }
  };

  function loadBlockNames(firstFile: number, endFile: number, needsNames: boolean) {
    const pieceId = Math.floor(firstFile / pieceFiles);
    if (pieceId !== loadedPiece) {
      loadedPiece = pieceId;
      [pieceText, , pieceBase] = index.piece(pieceId);
    }
    blockNames = "";
    namesBase = pieceBase;
    if (needsNames) {
      namesBase = nameOffsets[firstFile];
      blockNames = pieceText.slice(namesBase - pieceBase, nameOffsets[endFile] - pieceBase);
    }
  }

  // a "/" term with a tail: the names starting with the tail, in the dirs ending with the head
  function tierTails(i: number, firstFile: number, endFile: number) {
    const term = terms[i];
    const tail = term.tail;
    if (!tail) {
      return;
    }

    // locals: the hot loops read them on every name
    const names = blockNames;
    const base = namesBase;
    for (let file = firstFile; file < endFile; file++) {
      const isInHeadDir = (headDirBits[fileDir[file]] & (1 << i)) !== 0;
      const nameStart = nameOffsets[file] - base;
      if (!isInHeadDir || !names.startsWith(tail, nameStart)) {
        continue;
      }

      const nameLength = nameOffsets[file + 1] - nameOffsets[file] - 1;
      const isStem = tail.length === nameLength || names[nameStart + tail.length] === ".";
      nameTiers[(file - firstFile) * termCount + i] = isStem ? TIER_WHOLE : TIER_START;
      if (term.rank && matchPositions[file - firstFile] === NO_POSITION) {
        matchPositions[file - firstFile] = 0;
      }
    }
  }

  // a term without "/": the first hit in each name containing it, with how well and where
  function tierNames(i: number, firstFile: number) {
    const term = terms[i];
    const termText = term.text;
    const startsWithSeparator = isWordBoundary(termText.charCodeAt(0));
    const names = blockNames;
    const base = namesBase;

    let file = firstFile;
    for (
      let found = names.indexOf(termText);
      found >= 0;
      found = names.indexOf(termText, found + 1)
    ) {
      while (nameOffsets[file + 1] - base <= found) {
        file++;
      }

      const nameStart = nameOffsets[file] - base;
      const position = found - nameStart;
      const nameLength = nameOffsets[file + 1] - nameOffsets[file] - 1;

      let tier = TIER_INSIDE;
      if (position === 0) {
        const isStem =
          termText.length === nameLength || names.charCodeAt(found + termText.length) === DOT;
        tier = isStem ? TIER_WHOLE : TIER_START;
      } else if (startsWithSeparator || isWordBoundary(names.charCodeAt(found - 1))) {
        tier = TIER_WORD;
      }

      const slot = (file - firstFile) * termCount + i;
      if (tier < nameTiers[slot]) {
        nameTiers[slot] = tier;
      }
      if (term.rank && matchPositions[file - firstFile] === NO_POSITION) {
        matchPositions[file - firstFile] = Math.min(position, MAX_POSITION);
      }

      // the first hit per name is enough
      found = nameOffsets[file + 1] - base - 1;
    }
  }

  // the block's files that match every term (by name or folder) and the globs: count them and,
  // with score, put their keys in top; returns whether any did
  function keyFiles(firstFile: number, endFile: number, isBulk: boolean, score: boolean) {
    let hit = false;
    for (let file = firstFile; file < endFile; file++) {
      const dir = fileDir[file];
      if (inScope && !inScope[dir]) {
        continue;
      }
      const tier = fileTier(file - firstFile, dirMatches[dir]);
      if (tier < 0) {
        continue;
      }
      if (hasGlobs && !fileMatchesGlobs(file, dir)) {
        continue;
      }
      hit = true;
      if (!isBulk) {
        total++;
      }
      if (!score) {
        continue;
      }
      const nameLength = Math.min(nameOffsets[file + 1] - nameOffsets[file] - 1, 255);
      const depth = Math.min(dirDepth[dir], 31);
      const position = matchPositions[file - firstFile];
      // key = ((((tier * 32 + depth) * 256 + nameLength) * 64 + position) * 2 + 0) * ID_SPAN
      // + file: depth 5 bits, length 8, position 6, then the folder bit (0: a file)
      const rank = (((tier * 32 + depth) * 256 + nameLength) * 64 + position) * 2;
      top.put(rank * ID_SPAN + file);
    }
    return hit;
  }

  // the summed tier of the ranked terms for the file at `offset` in the block, or -1 when a term
  // matches neither its name nor its folders
  function fileTier(offset: number, dirTerms: number): number {
    const row = offset * termCount;
    let tier = 0;
    for (let i = 0; i < termCount; i++) {
      const nameTier = nameTiers[row + i];
      const isRanked = terms[i].rank;
      if (nameTier !== NO_TIER) {
        tier += isRanked ? nameTier : 0;
      } else if (dirTerms & (1 << i)) {
        tier += isRanked ? TIER_FOLDER : 0;
      } else {
        return -1;
      }
    }
    return tier;
  }

  function fileMatchesGlobs(file: number, dir: number): boolean {
    if (nameEndings.length) {
      const nameStart = nameOffsets[file] - namesBase;
      const nameEnd = nameOffsets[file + 1] - namesBase - 1;
      if (!endsWithAll(blockNames, nameEndings, nameStart, nameEnd)) {
        return false;
      }
    }
    return !globs.length || globsMatch(index, globs, file, dir);
  }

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
