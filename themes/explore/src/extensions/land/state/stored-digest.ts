// The digest as localStorage keeps it (cd.feed): a few KB under one-letter keys. The stored format
// never changes (the patch popover, extensions/patch, reads its `p` too), so the code reads the full
// names of digest.ts and only this file knows the letters: fromStored() reads them, toStored() writes
// them back, byte for byte as before.
import type { Champion, Digest, ExportStats, Folder, PatchEntry, PatchHistory } from "./digest";

const STORAGE_KEY = "cd.feed";
/** the format; an older one (2: other games without their patch lists) is refetched */
const FORMAT = 3;

/** cd.feed's JSON, key by key in the order it is written */
interface StoredDigest {
  v: typeof FORMAT;
  /** fetchedAt */
  at: number;
  /** patches */
  p: Folder[];
  /** otherFolders */
  f: string[];
  /** live: changedAt, version, build, branch */
  lt?: number;
  lv?: string;
  lb?: string;
  lr?: string;
  /** pbe: changedAt, version, build, branch */
  pt?: number;
  pv?: string;
  pb?: string;
  pr?: string;
  /** checkedAt */
  c?: number;
  /** liveFolders */
  x: Partial<Record<string, Folder>>;
  /** histories */
  y: Partial<Record<string, StoredHistory>>;
  /** home: exports, newOnLive, newOnPbe */
  hm?: {
    e: Partial<Record<string, StoredExport>>;
    nl: StoredChampion[];
    np: StoredChampion[];
  };
}

/** PatchHistory: dated, backfilled, pbeFolder, folderCount, shape */
interface StoredHistory {
  h: PatchEntry[];
  u: PatchEntry[];
  pb?: Folder;
  n: number;
  s?: [number, number];
}

/** ExportStats: files, bytes, images, took, build */
interface StoredExport {
  f?: number;
  b?: number;
  i?: number;
  d?: string;
  n?: string;
}

/** Champion: id, name, portrait */
type StoredChampion = [number, string, string];

/** the cached digest, if it is in the current format */
export function readDigest(CD: CDGlobal): Digest | null {
  try {
    const cached = JSON.parse(CD.getStored(STORAGE_KEY) || "null");
    return cached?.v === FORMAT && cached.p?.length ? fromStored(cached) : null;
  } catch {
    return null;
  }
}

/** caches the digest */
export function saveDigest(CD: CDGlobal, digest: Digest) {
  CD.setStored(STORAGE_KEY, JSON.stringify(toStored(digest)));
}

function fromStored(stored: StoredDigest): Digest {
  return {
    fetchedAt: stored.at,
    patches: stored.p,
    otherFolders: stored.f,
    live: { changedAt: stored.lt, version: stored.lv, build: stored.lb, branch: stored.lr },
    pbe: { changedAt: stored.pt, version: stored.pv, build: stored.pb, branch: stored.pr },
    checkedAt: stored.c,
    liveFolders: stored.x,
    histories: mapValues(stored.y, (history) => ({
      dated: history.h,
      backfilled: history.u,
      pbeFolder: history.pb,
      folderCount: history.n,
      shape: history.s,
    })),
    home: stored.hm && {
      exports: mapValues(stored.hm.e, (stats) => ({
        files: stats.f,
        bytes: stats.b,
        images: stats.i,
        took: stats.d,
        build: stats.n,
      })),
      newOnLive: stored.hm.nl.map(([id, name, portrait]) => ({ id, name, portrait })),
      newOnPbe: stored.hm.np.map(([id, name, portrait]) => ({ id, name, portrait })),
    },
  };
}

// JSON.stringify leaves out undefined values, as it did when the digest itself was stored
function toStored(digest: Digest): StoredDigest {
  const { live, pbe, home } = digest;
  return {
    v: FORMAT,
    at: digest.fetchedAt,
    p: digest.patches,
    f: digest.otherFolders,
    lt: live.changedAt,
    lv: live.version,
    lb: live.build,
    lr: live.branch,
    pt: pbe.changedAt,
    pv: pbe.version,
    pb: pbe.build,
    pr: pbe.branch,
    c: digest.checkedAt,
    x: digest.liveFolders,
    y: mapValues(
      digest.histories,
      (history: PatchHistory): StoredHistory => ({
        h: history.dated,
        u: history.backfilled,
        pb: history.pbeFolder,
        n: history.folderCount,
        s: history.shape,
      }),
    ),
    hm: home && {
      e: mapValues(
        home.exports,
        (stats: ExportStats): StoredExport => ({
          f: stats.files,
          b: stats.bytes,
          i: stats.images,
          d: stats.took,
          n: stats.build,
        }),
      ),
      nl: home.newOnLive.map(storedChampion),
      np: home.newOnPbe.map(storedChampion),
    },
  };
}

const storedChampion = ({ id, name, portrait }: Champion): StoredChampion => [id, name, portrait];

/** the record with each value converted, keys in the same order */
function mapValues<Value, Converted>(
  record: Partial<Record<string, Value>>,
  convert: (value: Value) => Converted,
): Partial<Record<string, Converted>> {
  const converted: Partial<Record<string, Converted>> = {};
  for (const [key, value] of Object.entries(record)) {
    if (value !== undefined) {
      converted[key] = convert(value);
    }
  }
  return converted;
}
