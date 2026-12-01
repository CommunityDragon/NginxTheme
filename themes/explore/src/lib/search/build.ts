// Building an index from the streamed list: one call per line appends the name to the current
// piece, the file to its dir (./dir-table.ts) and the name's grams to its block's signature.
import { addDir, sameDir, syncDirs } from "./dir-table.ts";
import type { Index } from "./search-index.ts";
import { BIGRAM_BITS, START_BITS, START_HALF, startHash, stemMix } from "./signature.ts";
import { CHAR_CLASS, decodeBytes, grow8, grow32 } from "./text.ts";

/** Feed raw bytes of files.exported.txt; chunks may split lines anywhere. */
export function pushBytes(index: Index, chunk: Uint8Array): void {
  const bytes = chunk;
  let lineStart = 0;
  if (index.carry) {
    const newline = chunk.indexOf(10);
    if (newline < 0) {
      const joined = new Uint8Array(index.carry.length + chunk.length);
      joined.set(index.carry);
      joined.set(chunk, index.carry.length);
      index.carry = joined;
      return;
    }
    const firstLine = new Uint8Array(index.carry.length + newline);
    firstLine.set(index.carry);
    firstLine.set(chunk.subarray(0, newline), index.carry.length);
    index.carry = null;
    addLine(index, firstLine, 0, firstLine.length);
    lineStart = newline + 1;
  }

  for (;;) {
    const newline = bytes.indexOf(10, lineStart);
    if (newline < 0) {
      break;
    }
    addLine(index, bytes, lineStart, newline);
    lineStart = newline + 1;
  }

  if (lineStart < bytes.length) {
    index.carry = bytes.slice(lineStart);
  }
}

/** Add the last line, flush the open piece and block, and trim every array to its size. */
export function finishBuild(index: Index): void {
  if (index.carry) {
    addLine(index, index.carry, 0, index.carry.length);
  }
  index.carry = null;
  if (index.pieceLength) {
    flushPiece(index);
  }
  flushStart(index);

  index.nameOffsets = index.nameOffsets.slice(0, index.fileCount + 1);
  index.fileDir = index.fileDir.slice(0, index.fileCount);
  index.signatures = index.signatures.slice(
    0,
    ((index.blockCount() + 31) >> 5) * index.signatureBits,
  );
  index.blockMin = index.blockMin.slice(0, index.blockCount());
  index.blockDeepMin = index.blockDeepMin.slice(0, index.blockCount());

  const dirCount = index.dirCount;
  index.dirOffsets = index.dirOffsets.slice(0, dirCount + 1);
  index.dirParent = index.dirParent.slice(0, dirCount);
  index.dirFirst = index.dirFirst.slice(0, dirCount);
  index.dirEnd = index.dirEnd.slice(0, dirCount);
  index.dirOwnFirst = index.dirOwnFirst.slice(0, dirCount);
  index.dirOwnEnd = index.dirOwnEnd.slice(0, dirCount);
  index.dirDepth = index.dirDepth.slice(0, dirCount);
  index.dirSegment = index.dirSegment.slice(0, dirCount);
  index.segmentOffsets = index.segmentOffsets.slice(0, index.segmentCount + 1);

  syncDirs(index);
  index.dirByHash.clear();
  index.segmentIds.clear();
  index.dirBytes =
    index.originalDirBytes =
    index.pieceBytes =
    index.originalPieceBytes =
      new Uint8Array(0);
  index.hashChain = new Int32Array(0);
  index.done = true;
}

/** Add one path (bytes[start, lineEnd), no newline) to the index. */
function addLine(index: Index, bytes: Uint8Array, start: number, lineEnd: number): void {
  const endsWithReturn = lineEnd > start && bytes[lineEnd - 1] === 13;
  const end = endsWithReturn ? lineEnd - 1 : lineEnd;
  let slash = end - 1;
  while (slash >= start && bytes[slash] !== 47) {
    slash--;
  }
  const nameStart = slash + 1;
  if (nameStart === end) {
    return; // empty name / directory entry
  }

  let dir = index.currentDir;
  if (
    nameStart - start !== index.dirOffsets[dir + 1] - 1 - index.dirOffsets[dir] ||
    !sameDir(index, dir, bytes, start, nameStart)
  ) {
    dir = index.currentDir = addDir(index, bytes, start, nameStart);
  }

  const file = index.fileCount;
  // subtree contiguity (== input sorted by path): every ancestor's last file must be file - 1
  for (let ancestor = dir; ; ancestor = index.dirParent[ancestor]) {
    const subtreeEnd = index.dirEnd[ancestor];
    if (subtreeEnd !== file && subtreeEnd !== 0) {
      index.sorted = false;
    }
    if (subtreeEnd === 0) {
      index.dirFirst[ancestor] = file;
    }
    index.dirEnd[ancestor] = file + 1;
    if (ancestor === 0) {
      break;
    }
  }

  if (!index.dirOwnEnd[dir]) {
    index.dirOwnFirst[dir] = file;
  }
  index.dirOwnEnd[dir] = file + 1;

  const nameLength = end - nameStart;
  if (index.pieceBytes.length < index.pieceLength + nameLength + 1) {
    index.pieceBytes = grow8(index.pieceBytes, index.pieceLength + nameLength + 1);
    index.originalPieceBytes = grow8(index.originalPieceBytes, index.pieceBytes.length);
  }

  const block = file >> index.params.bs;
  const groupWords = index.signatureBits;
  if (index.signatures.length < ((block >> 5) + 1) * groupWords) {
    index.signatures = grow32(index.signatures, ((block >> 5) + 1) * groupWords);
  }
  if (index.blockMin.length <= block) {
    const grown = new Uint16Array(index.blockMin.length * 2);
    grown.set(index.blockMin);
    index.blockMin = grown;
    const grownDeeper = new Uint16Array(grown.length);
    grownDeeper.set(index.blockDeepMin);
    index.blockDeepMin = grownDeeper;
  }

  // packed as depth (5 bits) * 256 + name length (8 bits): smaller ranks first (see blockMin)
  const depthAndLength = Math.min(index.dirDepth[dir], 31) * 256 + Math.min(nameLength, 255);
  if (!(file & (index.blockSize - 1)) || depthAndLength < index.blockMin[block]) {
    index.blockMin[block] = depthAndLength;
  }

  const signature = index.signatures;
  const groupBase = (block >> 5) * groupWords;
  const blockBit = 1 << (block & 31);
  const trigramBits = index.params.tri;
  const trigramShift = 32 - trigramBits;
  const lowerNames = index.pieceBytes;
  const originalNames = index.originalPieceBytes;
  let writeAt = index.pieceLength;

  // class 0 is "start of name": (0, first char) is an exact bigram; prefixes of 1..4 chars
  // also go to the small hashed start table, where sorted neighbours share most of them
  const stemTable = groupBase + index.stemTableOffset;
  const pendingAt = index.pendingCount * 4;
  let prefixKey = 0;
  let nameHash = 0x811c9dc5; // FNV-1a offset basis (16777619 below is its prime)
  let prevClass = 0;
  let classBeforePrev = 0;
  for (let i = nameStart; i < end; i++) {
    let byte = bytes[i];
    originalNames[writeAt] = byte;
    if (byte > 64 && byte < 91) {
      byte |= 32;
      index.pieceHasUpper = true;
    }
    if (byte === 46 && i > nameStart) {
      const mixed = stemMix(nameHash);
      signature[stemTable + (mixed & 1023)] |= blockBit;
      signature[stemTable + ((mixed >>> 10) & 1023)] |= blockBit;
    }
    nameHash = Math.imul(nameHash ^ byte, 16777619);
    lowerNames[writeAt] = byte;
    writeAt++;
    const charClass = CHAR_CLASS[byte];
    const bigram = (prevClass << 6) | charClass;
    signature[groupBase + bigram] |= blockBit;

    const charIndex = i - nameStart;
    if (charIndex < 4) {
      prefixKey = (prefixKey << 6) | charClass;
      index.pendingStartSlots[pendingAt + charIndex] = startHash(prefixKey, charIndex);
    }

    // trigram (class, class, class) as 18 bits, Fibonacci-hashed to its top `tri` bits
    if (trigramBits && charIndex > 1) {
      signature[
        groupBase +
          BIGRAM_BITS +
          (Math.imul((classBeforePrev << 12) | bigram, 0x9e3779b1) >>> trigramShift)
      ] |= blockBit;
    }
    classBeforePrev = prevClass;
    prevClass = charClass;
  }

  if (end > nameStart) {
    const mixed = stemMix(nameHash);
    signature[stemTable + (mixed & 1023)] |= blockBit;
    signature[stemTable + ((mixed >>> 10) & 1023)] |= blockBit;
  }

  lowerNames[writeAt] = originalNames[writeAt] = 10;
  index.pieceLength = writeAt + 1;
  if (index.nameOffsets.length < file + 2) {
    index.nameOffsets = grow32(index.nameOffsets, file + 2);
    index.fileDir = grow32(index.fileDir, file + 2);
  }

  index.nameOffsets[file + 1] = index.pieceStart + index.pieceLength;
  index.fileDir[file] = dir;
  // the start bits wait in pendingStartSlots (4 per file) until the block's smallest depth is known
  index.pendingPrefixCounts[index.pendingCount] = Math.min(nameLength, 4);
  index.pendingDepthLengths[index.pendingCount] = depthAndLength;
  index.pendingCount++;
  index.fileCount = file + 1;
  if (!(index.fileCount & (index.blockSize - 1))) {
    flushStart(index);
  }
  if ((index.fileCount & (index.filesPerPiece - 1)) === 0) {
    flushPiece(index);
  }
}

/** Write the pending start-table bits of the current block: names at its smallest depth in
 *  the first half, deeper ones in the second. Not final (block still filling): both halves, so
 *  queries on the partial index miss nothing. */
export function flushStart(index: Index, final = true): void {
  const pendingCount = index.pendingCount;
  if (!pendingCount) {
    return;
  }

  const block = (index.fileCount - 1) >> index.params.bs;
  const startTable = (block >> 5) * index.signatureBits + index.startTableOffset;
  const blockBit = 1 << (block & 31);
  const signature = index.signatures;

  if (index.startBitsProvisional) {
    for (let i = 0; i < START_BITS; i++) {
      signature[startTable + i] &= ~blockBit;
    }
  }
  index.startBitsProvisional = !final;

  const minDepth = index.blockMin[block] >> 8;
  let deeperMin = final ? 0xffff : index.blockMin[block];
  for (let j = 0; j < pendingCount; j++) {
    const depthAndLength = index.pendingDepthLengths[j];
    const deep = depthAndLength >> 8 > minDepth;
    if (deep && depthAndLength < deeperMin) {
      deeperMin = depthAndLength;
    }
    for (let k = 0; k < index.pendingPrefixCounts[j]; k++) {
      const startBit = index.pendingStartSlots[j * 4 + k];
      if (!final || !deep) {
        signature[startTable + startBit] |= blockBit;
      }
      if (!final || deep) {
        signature[startTable + START_HALF + startBit] |= blockBit;
      }
    }
  }

  index.blockDeepMin[block] = deeperMin;
  if (final) {
    index.pendingCount = 0;
  }
}

/** Close the current piece of names: decode it once, keep the string. */
function flushPiece(index: Index): void {
  index.pieces.push(decodeBytes(index.pieceBytes.subarray(0, index.pieceLength)));
  index.originalPieces.push(
    index.pieceHasUpper
      ? decodeBytes(index.originalPieceBytes.subarray(0, index.pieceLength))
      : null,
  );
  index.pieceStart += index.pieceLength;
  index.pieceLength = 0;
  index.pieceHasUpper = false;
}
