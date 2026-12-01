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
  const dirBytes = index.dirBytes;
  const offset = index.dirOffsets[dir] - start;
  for (let i = end - 1; i >= start; i--) {
    let byte = bytes[i];
    if (byte > 64 && byte < 91) {
      byte |= 32;
    }
    if (dirBytes[offset + i] !== byte) {
      return false;
    }
  }
  return true;
}

/** Find or create dir bytes[start, end) (ends with "/"), creating ancestors first. Dirs are
 *  found by an FNV-1a hash of the lowercased path, collisions chained through `chain`. */
export function addDir(index: Index, bytes: Uint8Array, start: number, end: number): number {
  let hash = 0x811c9dc5;
  for (let i = start; i < end; i++) {
    let byte = bytes[i];
    if (byte > 64 && byte < 91) {
      byte |= 32;
    }
    hash = Math.imul(hash ^ byte, 16777619);
  }
  for (
    let candidate = index.dirByHash.get(hash) ?? -1;
    candidate >= 0;
    candidate = index.hashChain[candidate]
  ) {
    if (
      index.dirOffsets[candidate + 1] - 1 - index.dirOffsets[candidate] === end - start &&
      sameDir(index, candidate, bytes, start, end)
    ) {
      return candidate;
    }
  }

  let slash = end - 2;
  while (slash >= start && bytes[slash] !== 47) {
    slash--;
  }
  const parent = slash < start ? 0 : addDir(index, bytes, start, slash + 1);
  const dir = index.dirCount;
  index.dirCount++;
  const capacity = dir + 2;
  if (index.dirOffsets.length < capacity) {
    index.dirOffsets = grow32(index.dirOffsets, capacity);
    index.dirParent = grow32(index.dirParent, capacity);
    index.dirFirst = grow32(index.dirFirst, capacity);
    index.dirEnd = grow32(index.dirEnd, capacity);
    index.dirOwnFirst = grow32(index.dirOwnFirst, capacity);
    index.dirOwnEnd = grow32(index.dirOwnEnd, capacity);
    index.dirSegment = grow32(index.dirSegment, capacity);
    const depths = new Uint8Array(index.dirOffsets.length);
    depths.set(index.dirDepth);
    index.dirDepth = depths;
    const chain = new Int32Array(index.dirOffsets.length);
    chain.set(index.hashChain);
    index.hashChain = chain;
  }

  const pathLength = end - start;
  index.dirBytes = grow8(index.dirBytes, index.dirBytesLength + pathLength + 1);
  index.originalDirBytes = grow8(index.originalDirBytes, index.dirBytes.length);
  let writeAt = index.dirBytesLength;
  for (let i = start; i < end; i++) {
    let byte = bytes[i];
    index.originalDirBytes[writeAt] = byte;
    if (byte > 64 && byte < 91) {
      byte |= 32;
      index.dirsHaveUpper = true;
    }
    index.dirBytes[writeAt] = byte;
    writeAt++;
  }

  index.dirBytes[writeAt] = index.originalDirBytes[writeAt] = 10;
  index.dirBytesLength = writeAt + 1;
  index.dirOffsets[dir + 1] = index.dirBytesLength;
  index.dirParent[dir] = parent;
  index.dirDepth[dir] = index.dirDepth[parent] + 1;

  const segment = decodeBytes(
    index.dirBytes.subarray(index.dirOffsets[dir] + slash + 1 - start, writeAt - 1),
  );
  let segmentId = index.segmentIds.get(segment);
  if (segmentId === undefined) {
    segmentId = index.segmentCount;
    index.segmentCount++;
    index.segmentIds.set(segment, segmentId);
    index.newSegments.push(segment);
    index.segmentOffsets = grow32(index.segmentOffsets, segmentId + 2);
    index.segmentOffsets[segmentId + 1] = index.segmentOffsets[segmentId] + segment.length + 1;
  }

  index.dirSegment[dir] = segmentId;
  index.hashChain[dir] = index.dirByHash.get(hash) ?? -1;
  index.dirByHash.set(hash, dir);
  return dir;
}

/** dirPaths + subtree ends, refreshed lazily while streaming. */
export function syncDirs(index: Index): void {
  if (index.syncedDirCount === index.dirCount) {
    return;
  }
  const dirCount = index.dirCount;
  if (!index.done) {
    index.dirPaths = decodeBytes(index.dirBytes.subarray(0, index.dirBytesLength));
    index.originalDirPaths = index.dirsHaveUpper
      ? decodeBytes(index.originalDirBytes.subarray(0, index.dirBytesLength))
      : null;
    if (index.newSegments.length) {
      index.segmentText += `${index.newSegments.join("\n")}\n`;
    }
    index.newSegments = [];
  }

  const subtreeEnd = new Uint32Array(dirCount);
  for (let dir = 0; dir < dirCount; dir++) {
    subtreeEnd[dir] = dir + 1;
  }
  for (let dir = dirCount - 1; dir > 0; dir--) {
    if (subtreeEnd[dir] > subtreeEnd[index.dirParent[dir]]) {
      subtreeEnd[index.dirParent[dir]] = subtreeEnd[dir];
    }
  }

  index.subtreeEndDir = subtreeEnd;
  index.dirMatches = new Uint32Array(dirCount);
  index.headDirMatches = new Uint32Array(dirCount);
  index.ownMatches = new Uint32Array(dirCount);

  // dirs by segment, so a query touches only the dirs whose names match
  const segmentCount = index.segmentCount;
  const dirSegment = index.dirSegment;
  const segmentStart = new Uint32Array(segmentCount + 1);
  for (let dir = 0; dir < dirCount; dir++) {
    segmentStart[dirSegment[dir] + 1]++;
  }
  for (let segment = 0; segment < segmentCount; segment++) {
    segmentStart[segment + 1] += segmentStart[segment];
  }
  const fillAt = segmentStart.slice(0, segmentCount);
  const dirsBySegment = new Uint32Array(dirCount);
  for (let dir = 0; dir < dirCount; dir++) {
    const segment = dirSegment[dir];
    dirsBySegment[fillAt[segment]] = dir;
    fillAt[segment]++;
  }

  index.segmentDirStart = segmentStart;
  index.dirsBySegment = dirsBySegment;
  index.syncedDirCount = dirCount;
}

/** Dir id of a folder path like "game/assets/" ("" = root), or -1. */
export function findDir(index: Index, path: string): number {
  syncDirs(index);
  if (!path) {
    return 0;
  }
  const at = index.dirPaths.indexOf(`\n${encode(path)}\n`);
  if (at < 0) {
    return -1;
  }

  // dirs are "\n"-separated, so the match start is the end of the previous dir
  let low = 0;
  let high = index.dirCount;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (index.dirOffsets[mid] <= at + 1) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }
  return low - 1;
}

/** True when a folder findDir() can't find yet never will: the list is complete, or it is
 *  sorted by path and the newest file already sorts past everything under `path`. */
export function passed(index: Index, path: string): boolean {
  if (index.done) {
    return true;
  }
  if (!index.sorted || !index.fileCount) {
    return false;
  }
  syncDirs(index);
  const current = index.currentDir;
  const currentDir = index.dirPaths.slice(
    index.dirOffsets[current],
    index.dirOffsets[current + 1] - 1,
  );
  // in a sorted list the newest file's dir only steps back to one of its own parents
  if (currentDir < index.lastSeenDir && !index.lastSeenDir.startsWith(currentDir)) {
    index.pathOrderHolds = false;
  }
  index.lastSeenDir = currentDir;
  const target = encode(path);
  return index.pathOrderHolds && currentDir > target && !currentDir.startsWith(target);
}
