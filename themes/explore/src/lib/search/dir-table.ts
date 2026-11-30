// The dir table: dirs are created in preorder while the list streams in (a dir's subtree is a
// contiguous dir-id range), found again by path hash, and looked up by path for scoped queries.
import type { Index } from "./search-index.ts";
import { decodeBytes, encode, grow8, grow32 } from "./text.ts";

/** Is dir `dir` the path bytes[start, end) (compared lowercased)? */
export function sameDir(
  index: Index,
  dir: number,
  bytes: Uint8Array,
  start: number,
  end: number,
): boolean {
  const dirBytes = index.dirB;
  const offset = index.dirOff[dir] - start;
  for (let i = end - 1; i >= start; i--) {
    let byte = bytes[i];
    if (byte > 64 && byte < 91) byte |= 32;
    if (dirBytes[offset + i] !== byte) return false;
  }
  return true;
}

/** Find or create dir bytes[start, end) (ends with "/"), creating ancestors first. Dirs are
 *  found by an FNV-1a hash of the lowercased path, collisions chained through `chain`. */
export function addDir(index: Index, bytes: Uint8Array, start: number, end: number): number {
  let hash = 0x811c9dc5;
  for (let i = start; i < end; i++) {
    let byte = bytes[i];
    if (byte > 64 && byte < 91) byte |= 32;
    hash = Math.imul(hash ^ byte, 16777619);
  }
  for (
    let candidate = index.hash.get(hash) ?? -1;
    candidate >= 0;
    candidate = index.chain[candidate]
  )
    if (
      index.dirOff[candidate + 1] - 1 - index.dirOff[candidate] === end - start &&
      sameDir(index, candidate, bytes, start, end)
    )
      return candidate;
  let slash = end - 2;
  while (slash >= start && bytes[slash] !== 47) slash--;
  const parent = slash < start ? 0 : addDir(index, bytes, start, slash + 1);
  const dir = index.nd++;
  const capacity = dir + 2;
  if (index.dirOff.length < capacity) {
    index.dirOff = grow32(index.dirOff, capacity);
    index.dirPar = grow32(index.dirPar, capacity);
    index.dirFirst = grow32(index.dirFirst, capacity);
    index.dirEnd = grow32(index.dirEnd, capacity);
    index.dirOwn0 = grow32(index.dirOwn0, capacity);
    index.dirOwn1 = grow32(index.dirOwn1, capacity);
    index.dirSeg = grow32(index.dirSeg, capacity);
    const depths = new Uint8Array(index.dirOff.length);
    depths.set(index.dirDepth);
    index.dirDepth = depths;
    const chain = new Int32Array(index.dirOff.length);
    chain.set(index.chain);
    index.chain = chain;
  }
  const pathLength = end - start;
  index.dirB = grow8(index.dirB, index.dirLen + pathLength + 1);
  index.dirBO = grow8(index.dirBO, index.dirB.length);
  let writeAt = index.dirLen;
  for (let i = start; i < end; i++) {
    let byte = bytes[i];
    index.dirBO[writeAt] = byte;
    if (byte > 64 && byte < 91) {
      byte |= 32;
      index.dirUp = true;
    }
    index.dirB[writeAt++] = byte;
  }
  index.dirB[writeAt] = index.dirBO[writeAt] = 10;
  index.dirLen = writeAt + 1;
  index.dirOff[dir + 1] = index.dirLen;
  index.dirPar[dir] = parent;
  index.dirDepth[dir] = index.dirDepth[parent] + 1;
  const segment = decodeBytes(
    index.dirB.subarray(index.dirOff[dir] + slash + 1 - start, writeAt - 1),
  );
  let segmentId = index.segMap.get(segment);
  if (segmentId === undefined) {
    segmentId = index.ns++;
    index.segMap.set(segment, segmentId);
    index.segParts.push(segment);
    index.segOff = grow32(index.segOff, segmentId + 2);
    index.segOff[segmentId + 1] = index.segOff[segmentId] + segment.length + 1;
  }
  index.dirSeg[dir] = segmentId;
  index.chain[dir] = index.hash.get(hash) ?? -1;
  index.hash.set(hash, dir);
  return dir;
}

/** dirStr + subtree ends, refreshed lazily while streaming. */
export function syncDirs(index: Index): void {
  if (index.dirN === index.nd) return;
  const dirCount = index.nd;
  if (!index.done) {
    index.dirStr = decodeBytes(index.dirB.subarray(0, index.dirLen));
    index.dirStrO = index.dirUp ? decodeBytes(index.dirBO.subarray(0, index.dirLen)) : null;
    if (index.segParts.length) index.segStr += `${index.segParts.join("\n")}\n`;
    index.segParts = [];
  }
  const subtreeEnd = new Uint32Array(dirCount);
  for (let dir = 0; dir < dirCount; dir++) subtreeEnd[dir] = dir + 1;
  for (let dir = dirCount - 1; dir > 0; dir--)
    if (subtreeEnd[dir] > subtreeEnd[index.dirPar[dir]])
      subtreeEnd[index.dirPar[dir]] = subtreeEnd[dir];
  index.subEnd = subtreeEnd;
  index.dm = new Uint32Array(dirCount);
  index.dc = new Uint32Array(dirCount);
  index.own = new Uint32Array(dirCount);
  // dirs by segment, so a query touches only the dirs whose names match
  const segmentCount = index.ns;
  const dirSegment = index.dirSeg;
  const segmentStart = new Uint32Array(segmentCount + 1);
  for (let dir = 0; dir < dirCount; dir++) segmentStart[dirSegment[dir] + 1]++;
  for (let segment = 0; segment < segmentCount; segment++)
    segmentStart[segment + 1] += segmentStart[segment];
  const fillAt = segmentStart.slice(0, segmentCount);
  const dirsBySegment = new Uint32Array(dirCount);
  for (let dir = 0; dir < dirCount; dir++) dirsBySegment[fillAt[dirSegment[dir]]++] = dir;
  index.segDir0 = segmentStart;
  index.segDirs = dirsBySegment;
  index.dirN = dirCount;
}

/** Dir id of a folder path like "game/assets/" ("" = root), or -1. */
export function findDir(index: Index, path: string): number {
  syncDirs(index);
  if (!path) return 0;
  const at = index.dirStr.indexOf(`\n${encode(path)}\n`);
  if (at < 0) return -1;
  // dirs are "\n"-separated, so the match start is the end of the previous dir
  let low = 0;
  let high = index.nd;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (index.dirOff[mid] <= at + 1) low = mid + 1;
    else high = mid;
  }
  return low - 1;
}

/** True when a folder findDir() can't find yet never will: the list is complete, or it is
 *  sorted by path and the newest file already sorts past everything under `path`. */
export function passed(index: Index, path: string): boolean {
  if (index.done) return true;
  if (!index.sorted || !index.n) return false;
  syncDirs(index);
  const current = index.cur;
  const currentDir = index.dirStr.slice(index.dirOff[current], index.dirOff[current + 1] - 1);
  // in a sorted list the newest file's dir only steps back to one of its own parents
  if (currentDir < index.passD && !index.passD.startsWith(currentDir)) index.passOk = false;
  index.passD = currentDir;
  const target = encode(path);
  return index.passOk && currentDir > target && !currentDir.startsWith(target);
}
