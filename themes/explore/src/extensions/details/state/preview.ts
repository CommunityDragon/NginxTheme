// File previews for the details panel: capped text / JSON snippets and .bin object counts, cached
// in IndexedDB with a small LRU index so a revisit costs no request. Images, audio and video are
// plain elements and need nothing from here. A chunk of its own (index.tsx imports it on demand):
// only text previews need the fetch, cache and highlighter.
import { idbDel, idbGet, idbSet } from "../../../lib/store.ts";
import { json, text } from "./highlight.ts";
import { counter, read } from "./stream.ts";

const TEXT_CAP_BYTES = 16384; // bytes of a text file to read for its preview
const BIN_CAP_BYTES = 4 << 20; // a .bin.json sibling is scanned as it streams, never parsed whole
const LRU_MAX_BYTES = 2 << 20;
const LRU_MAX_ENTRIES = 200;

// stored in IndexedDB under pv:text:<url> or pv:count:<url>: the field names are the stored format
interface PreviewRecord {
  /** text snippet (text files, or a .bin.json too big to count) */
  x?: string;
  /** number of objects in a .bin (from its .bin.json) */
  c?: number;
}

interface StoredPreview extends PreviewRecord {
  /** the file's date when it was read: a newer file is read again */
  d: string;
}

/** a loaded preview: a .bin's object count, or the highlighted markup of a file's start */
export type Preview = { count: number } | { html: string };

// ---- LRU over IndexedDB: index = [key, bytes, lastUsed][] under "pv:idx" ------------------------
type LruIndex = [string, number, number][];
let lruIndex: Promise<LruIndex> | undefined;
const loadLruIndex = () => (lruIndex ??= idbGet<LruIndex>("pv:idx").then((stored) => stored || []));

const touch = async (key: string, bytes?: number) => {
  const entries = await loadLruIndex();
  const i = entries.findIndex((entry) => entry[0] === key);
  const record: [string, number, number] = [key, bytes ?? (i < 0 ? 0 : entries[i][1]), Date.now()];
  if (i >= 0) {
    entries.splice(i, 1);
  }
  entries.push(record);
  let totalBytes = entries.reduce((sum, entry) => sum + entry[1], 0);
  while (entries.length > LRU_MAX_ENTRIES || (totalBytes > LRU_MAX_BYTES && entries.length > 1)) {
    const [old] = entries.splice(0, 1);
    totalBytes -= old[1];
    idbDel(old[0]);
  }
  idbSet("pv:idx", entries);
};

const inflight = new Map<string, Promise<PreviewRecord>>();

/** text snippet for a text file, or the object count of a .bin through its .bin.json sibling */
function load(url: string, date: string, bin: boolean): Promise<PreviewRecord> {
  // a .bin.json has two previews: its own text, and the count that its .bin shows
  const key = `pv:${bin ? "count" : "text"}:${url}`;
  let pending = inflight.get(key);
  if (pending) {
    return pending;
  }

  pending = (async () => {
    const hit = await idbGet<StoredPreview>(key);
    if (hit && hit.d === date) {
      touch(key);
      return hit;
    }

    let record: PreviewRecord;
    if (bin) {
      const objectCounter = counter();
      let head = "";
      const result = await read(url, BIN_CAP_BYTES, (chunk) => {
        objectCounter.feed(chunk);
        if (head.length < TEXT_CAP_BYTES) {
          head += chunk.slice(0, TEXT_CAP_BYTES - head.length);
        }
      });
      record = result.full ? { c: objectCounter.count } : { x: head };
    } else {
      record = { x: (await read(url, TEXT_CAP_BYTES)).text };
    }

    const stored: StoredPreview = { ...record, d: date };
    idbSet(key, stored);
    touch(key, (record.x?.length || 0) + 64);
    return stored;
  })();

  pending.finally(() => inflight.delete(key));
  inflight.set(key, pending);
  return pending;
}

/** the preview of the file at `url` (modified `date`); `bin` reads it as a .bin's .bin.json */
export const preview = (url: string, date: string, bin: boolean): Promise<Preview> =>
  load(url, date, bin).then((record) => {
    if (record.c != null) {
      return { count: record.c };
    }
    const snippet = record.x || "";
    // the highlighter's markup escapes the file's text
    return { html: /^\s*[[{]/.test(snippet) ? json(snippet) : text(snippet) };
  });
