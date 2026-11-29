// File previews for the details panel: capped text / JSON snippets and .bin object counts, cached
// in IndexedDB with a small LRU index so a revisit costs no request. Images, audio and video are
// plain elements and need nothing from here. A chunk of its own (index.tsx imports it on demand):
// only text previews need the fetch, cache and highlighter.
import { idbDel, idbGet, idbSet } from "../../../core/store";
import { json, text } from "./highlight";
import { counter, read } from "./stream";

const CAP = 16384; // bytes of a text file to read for its preview
const BIN_CAP = 4 << 20; // a .bin.json sibling is scanned as it streams, never parsed whole
const LRU_BYTES = 2 << 20;
const LRU_N = 200;

interface Pv {
  /** text snippet (text files, or a .bin.json too big to count) */
  x?: string;
  /** number of objects in a .bin (from its .bin.json) */
  c?: number;
}
interface Hit extends Pv {
  d: string;
}

/** a loaded preview: a .bin's object count, or the highlighted markup of a file's start */
export type Preview = { count: number } | { html: string };

// ---- LRU over IndexedDB: index = [key, bytes, lastUsed][] under "pv:idx" ------------------------
type Idx = [string, number, number][];
let idx: Promise<Idx> | undefined;
const loadIdx = () => (idx ??= idbGet<Idx>("pv:idx").then((v) => v || []));
const touch = async (k: string, n?: number) => {
  const l = await loadIdx();
  const i = l.findIndex((e) => e[0] === k);
  const e: [string, number, number] = [k, n ?? (i < 0 ? 0 : l[i][1]), Date.now()];
  if (i >= 0) l.splice(i, 1);
  l.push(e);
  let tot = l.reduce((a, x) => a + x[1], 0);
  while (l.length > LRU_N || (tot > LRU_BYTES && l.length > 1)) {
    const [old] = l.splice(0, 1);
    tot -= old[1];
    idbDel(old[0]);
  }
  idbSet("pv:idx", l);
};

const inflight = new Map<string, Promise<Pv>>();
/** text snippet for a text file, or the object count of a .bin through its .bin.json sibling */
function load(url: string, date: string, bin: boolean): Promise<Pv> {
  const k = `pv:${url}`;
  let p = inflight.get(k);
  if (p) return p;
  p = (async () => {
    const hit = await idbGet<Hit>(k);
    if (hit && hit.d === date) {
      touch(k);
      return hit;
    }
    let v: Pv;
    if (bin) {
      const cnt = counter();
      let head = "";
      const r = await read(url, BIN_CAP, (s) => {
        cnt.feed(s);
        if (head.length < CAP) head += s.slice(0, CAP - head.length);
      });
      v = r.full ? { c: cnt.n } : { x: head };
    } else v = { x: (await read(url, CAP)).s };
    const val: Hit = { ...v, d: date };
    idbSet(k, val);
    touch(k, (v.x?.length || 0) + 64);
    return val;
  })();
  p.finally(() => inflight.delete(k));
  inflight.set(k, p);
  return p;
}

/** the preview of the file at `url` (modified `date`); `bin` reads it as a .bin's .bin.json */
export const preview = (url: string, date: string, bin: boolean): Promise<Preview> =>
  load(url, date, bin).then((v) => {
    if (v.c != null) return { count: v.c };
    const s = v.x || "";
    // the highlighter's markup escapes the file's text
    return { html: /^\s*[[{]/.test(s) ? json(s) : text(s) };
  });
