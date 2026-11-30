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
    if (newline < 0) break;
    addLine(index, bytes, lineStart, newline);
    lineStart = newline + 1;
  }
  if (lineStart < bytes.length) index.carry = bytes.slice(lineStart);
}

/** Add the last line, flush the open piece and block, and trim every array to its size. */
export function finishBuild(index: Index): void {
  if (index.carry) addLine(index, index.carry, 0, index.carry.length);
  index.carry = null;
  if (index.pbLen) flushPiece(index);
  flushStart(index);
  index.nameOff = index.nameOff.slice(0, index.n + 1);
  index.fileDir = index.fileDir.slice(0, index.n);
  index.sig = index.sig.slice(0, ((index.blocks() + 31) >> 5) * index.W);
  index.bmin = index.bmin.slice(0, index.blocks());
  index.bmin2 = index.bmin2.slice(0, index.blocks());
  const dirCount = index.nd;
  index.dirOff = index.dirOff.slice(0, dirCount + 1);
  index.dirPar = index.dirPar.slice(0, dirCount);
  index.dirFirst = index.dirFirst.slice(0, dirCount);
  index.dirEnd = index.dirEnd.slice(0, dirCount);
  index.dirOwn0 = index.dirOwn0.slice(0, dirCount);
  index.dirOwn1 = index.dirOwn1.slice(0, dirCount);
  index.dirDepth = index.dirDepth.slice(0, dirCount);
  index.dirSeg = index.dirSeg.slice(0, dirCount);
  index.segOff = index.segOff.slice(0, index.ns + 1);
  syncDirs(index);
  index.hash.clear();
  index.segMap.clear();
  index.dirB = index.dirBO = index.pb = index.pbO = new Uint8Array(0);
  index.chain = new Int32Array(0);
  index.done = true;
}

/** Add one path (bytes[start, end), no newline) to the index. */
function addLine(index: Index, bytes: Uint8Array, start: number, end: number): void {
  if (end > start && bytes[end - 1] === 13) end--;
  let slash = end - 1;
  while (slash >= start && bytes[slash] !== 47) slash--;
  const nameStart = slash + 1;
  if (nameStart === end) return; // empty name / directory entry
  let dir = index.cur;
  if (
    nameStart - start !== index.dirOff[dir + 1] - 1 - index.dirOff[dir] ||
    !sameDir(index, dir, bytes, start, nameStart)
  )
    dir = index.cur = addDir(index, bytes, start, nameStart);
  const file = index.n;
  // subtree contiguity (== input sorted by path): every ancestor's last file must be file - 1
  for (let ancestor = dir; ; ancestor = index.dirPar[ancestor]) {
    const subtreeEnd = index.dirEnd[ancestor];
    if (subtreeEnd !== file && subtreeEnd !== 0) index.sorted = false;
    if (subtreeEnd === 0) index.dirFirst[ancestor] = file;
    index.dirEnd[ancestor] = file + 1;
    if (ancestor === 0) break;
  }
  if (!index.dirOwn1[dir]) index.dirOwn0[dir] = file;
  index.dirOwn1[dir] = file + 1;
  const nameLength = end - nameStart;
  if (index.pb.length < index.pbLen + nameLength + 1) {
    index.pb = grow8(index.pb, index.pbLen + nameLength + 1);
    index.pbO = grow8(index.pbO, index.pb.length);
  }
  const block = file >> index.p.bs;
  const groupWords = index.W;
  if (index.sig.length < ((block >> 5) + 1) * groupWords)
    index.sig = grow32(index.sig, ((block >> 5) + 1) * groupWords);
  if (index.bmin.length <= block) {
    const grown = new Uint16Array(index.bmin.length * 2);
    grown.set(index.bmin);
    index.bmin = grown;
    const grownDeeper = new Uint16Array(grown.length);
    grownDeeper.set(index.bmin2);
    index.bmin2 = grownDeeper;
  }
  // packed as depth (5 bits) * 256 + name length (8 bits): smaller ranks first (see bmin)
  const depthAndLength = Math.min(index.dirDepth[dir], 31) * 256 + Math.min(nameLength, 255);
  if (!(file & (index.B - 1)) || depthAndLength < index.bmin[block])
    index.bmin[block] = depthAndLength;
  const signature = index.sig;
  const groupBase = (block >> 5) * groupWords;
  const blockBit = 1 << (block & 31);
  const trigramBits = index.p.tri;
  const trigramShift = 32 - trigramBits;
  const lowerNames = index.pb;
  const originalNames = index.pbO;
  let writeAt = index.pbLen;
  // class 0 is "start of name": (0, first char) is an exact bigram; prefixes of 1..4 chars
  // also go to the small hashed start table, where sorted neighbours share most of them
  const stemTable = groupBase + index.T0;
  const pendingAt = index.pn * 4;
  let prefixKey = 0;
  let nameHash = 0x811c9dc5; // FNV-1a offset basis (16777619 below is its prime)
  let prevClass = 0;
  let classBeforePrev = 0;
  for (let i = nameStart; i < end; i++) {
    let byte = bytes[i];
    originalNames[writeAt] = byte;
    if (byte > 64 && byte < 91) {
      byte |= 32;
      index.pbUp = true;
    }
    if (byte === 46 && i > nameStart) {
      const mixed = stemMix(nameHash);
      signature[stemTable + (mixed & 1023)] |= blockBit;
      signature[stemTable + ((mixed >>> 10) & 1023)] |= blockBit;
    }
    nameHash = Math.imul(nameHash ^ byte, 16777619);
    lowerNames[writeAt++] = byte;
    const charClass = CHAR_CLASS[byte];
    const bigram = (prevClass << 6) | charClass;
    signature[groupBase + bigram] |= blockBit;
    const charIndex = i - nameStart;
    if (charIndex < 4) {
      prefixKey = (prefixKey << 6) | charClass;
      index.pendH[pendingAt + charIndex] = startHash(prefixKey, charIndex);
    }
    // trigram (class, class, class) as 18 bits, Fibonacci-hashed to its top `tri` bits
    if (trigramBits && charIndex > 1)
      signature[
        groupBase +
          BIGRAM_BITS +
          (Math.imul((classBeforePrev << 12) | bigram, 0x9e3779b1) >>> trigramShift)
      ] |= blockBit;
    classBeforePrev = prevClass;
    prevClass = charClass;
  }
  if (end > nameStart) {
    const mixed = stemMix(nameHash);
    signature[stemTable + (mixed & 1023)] |= blockBit;
    signature[stemTable + ((mixed >>> 10) & 1023)] |= blockBit;
  }
  lowerNames[writeAt] = originalNames[writeAt] = 10;
  index.pbLen = writeAt + 1;
  if (index.nameOff.length < file + 2) {
    index.nameOff = grow32(index.nameOff, file + 2);
    index.fileDir = grow32(index.fileDir, file + 2);
  }
  index.nameOff[file + 1] = index.gOff + index.pbLen;
  index.fileDir[file] = dir;
  // the start bits wait in pendH (4 slots per file) until the block's smallest depth is known
  index.pendC[index.pn] = Math.min(nameLength, 4);
  index.pendV[index.pn++] = depthAndLength;
  index.n = file + 1;
  if (!(index.n & (index.B - 1))) flushStart(index);
  if ((index.n & (index.PF - 1)) === 0) flushPiece(index);
}

/** Write the pending start-table bits of the current block: names at its smallest depth in
 *  the first half, deeper ones in the second. Not final (block still filling): both halves, so
 *  queries on the partial index miss nothing. */
export function flushStart(index: Index, final = true): void {
  const pendingCount = index.pn;
  if (!pendingCount) return;
  const block = (index.n - 1) >> index.p.bs;
  const startTable = (block >> 5) * index.W + index.S0;
  const blockBit = 1 << (block & 31);
  const signature = index.sig;
  if (index.pendDirty) for (let i = 0; i < START_BITS; i++) signature[startTable + i] &= ~blockBit;
  index.pendDirty = !final;
  const minDepth = index.bmin[block] >> 8;
  let deeperMin = final ? 0xffff : index.bmin[block];
  for (let j = 0; j < pendingCount; j++) {
    const depthAndLength = index.pendV[j];
    const deep = depthAndLength >> 8 > minDepth;
    if (deep && depthAndLength < deeperMin) deeperMin = depthAndLength;
    for (let k = 0; k < index.pendC[j]; k++) {
      const startBit = index.pendH[j * 4 + k];
      if (!final || !deep) signature[startTable + startBit] |= blockBit;
      if (!final || deep) signature[startTable + START_HALF + startBit] |= blockBit;
    }
  }
  index.bmin2[block] = deeperMin;
  if (final) index.pn = 0;
}

/** Close the current piece of names: decode it once, keep the string. */
function flushPiece(index: Index): void {
  index.pieces.push(decodeBytes(index.pb.subarray(0, index.pbLen)));
  index.piecesO.push(index.pbUp ? decodeBytes(index.pbO.subarray(0, index.pbLen)) : null);
  index.gOff += index.pbLen;
  index.pbLen = 0;
  index.pbUp = false;
}
