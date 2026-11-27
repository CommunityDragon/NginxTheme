// File previews for the details panel: capped text / JSON snippets and .bin object counts, cached
// in IndexedDB with a small LRU index so a revisit costs no request. Images, audio and video are
// plain elements and need nothing from here.
import { idbDel, idbGet, idbSet } from "../../core/store";

const CAP = 16384; // bytes of a text file to read for its preview
const BIN_CAP = 4 << 20; // a .bin.json sibling is scanned as it streams, never parsed whole
const LRU_BYTES = 2 << 20;
const LRU_N = 200;

export interface Pv {
  /** text snippet (text files, or a .bin.json too big to count) */
  x?: string;
  /** number of objects in a .bin (from its .bin.json) */
  c?: number;
}
interface Hit extends Pv {
  d: string;
}

// ---- LRU over IndexedDB: index = [key, bytes, lastUsed][] under "pv:idx" ------------------------
type Idx = [string, number, number][];
let idx: Promise<Idx> | undefined;
const loadIdx = () => (idx ??= idbGet<Idx>("pv:idx").then((v) => v || []));
const touch = async (k: string, n?: number) => {
  const l = await loadIdx();
  const i = l.findIndex((e) => e[0] === k);
  const e: [string, number, number] = [
    k,
    n ?? (i < 0 ? 0 : l[i][1]),
    Date.now(),
  ];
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

// ---- network: read at most `cap` bytes, then cancel (nginx ignores Range on gzipped files) ------
async function read(
  url: string,
  cap: number,
  each?: (s: string) => void,
): Promise<{ s: string; full: boolean }> {
  const res = await fetch(url, { headers: { Range: `bytes=0-${cap - 1}` } });
  if (!res.ok || !res.body) throw new Error(String(res.status));
  const rd = res.body.getReader();
  const dec = new TextDecoder();
  let s = "";
  let n = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) {
      const rest = dec.decode();
      s += rest;
      each?.(rest);
      // 206 means the server cut it at our range: full only if it says the file is that small
      const tot = /\/(\d+)$/.exec(res.headers.get("content-range") || "")?.[1];
      return { s, full: res.status !== 206 || (!!tot && +tot <= cap) };
    }
    n += value.length;
    const part = dec.decode(value, { stream: true });
    each?.(part);
    if (!each) s += part;
    if (n >= cap) {
      rd.cancel().catch(() => {});
      return { s: s.slice(0, cap), full: false };
    }
  }
}

// counts top-level keys of a JSON object while it streams (skipping "__linked"), O(1) memory
function counter() {
  let depth = 0;
  let str = false;
  let esc = false;
  let key = "";
  let k = false;
  let c = 0;
  return {
    feed(s: string) {
      for (let i = 0; i < s.length; i++) {
        const ch = s.charCodeAt(i);
        if (str) {
          if (esc) esc = false;
          else if (ch === 92) esc = true;
          else if (ch === 34) str = false;
          else if (k && key.length < 9) key += s[i];
          continue;
        }
        if (ch === 34) {
          str = true;
          k = depth === 1;
          key = "";
        } else if (ch === 123 || ch === 91) depth++;
        else if (ch === 125 || ch === 93) depth--;
        else if (ch === 58 && depth === 1 && key !== "__linked") c++;
      }
    },
    get n() {
      return c;
    },
  };
}

const inflight = new Map<string, Promise<Pv>>();
/** text snippet for a text file, or the object count of a .bin through its .bin.json sibling */
export function load(url: string, date: string, bin: boolean): Promise<Pv> {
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

const escH = (s: string) =>
  s.replace(/[&<>]/g, (c) =>
    c === "&" ? "&amp;" : c === "<" ? "&lt;" : "&gt;",
  );

/**
 * Pretty-prints and highlights possibly truncated JSON, one character at a time (no JSON.parse,
 * so a cut-off file still shows), stopping after `max` lines. Classes: k key, s string, n number,
 * b true/false/null.
 */
export function json(src: string, max = 60): string {
  let o = "";
  let ind = 0;
  let lines = 0;
  let i = 0;
  const n = src.length;
  const ws = (c: string) => c === " " || c === "\n" || c === "\r" || c === "\t";
  const nl = () => {
    o += `\n${"  ".repeat(ind)}`;
    lines++;
  };
  while (i < n && lines < max) {
    const c = src[i];
    if (c === '"') {
      let j = i + 1;
      while (j < n && src[j] !== '"') j += src[j] === "\\" ? 2 : 1;
      const s = src.slice(i, j + 1);
      i = j + 1;
      let k = i;
      while (k < n && ws(src[k])) k++;
      o += `<span class=${src[k] === ":" ? "k" : "s"}>${escH(s)}</span>`;
    } else if (c === "{" || c === "[") {
      let k = i + 1;
      while (k < n && ws(src[k])) k++;
      if (src[k] === (c === "{" ? "}" : "]")) {
        o += c + src[k];
        i = k + 1;
      } else {
        o += c;
        ind++;
        i++;
        nl();
      }
    } else if (c === "}" || c === "]") {
      ind = Math.max(0, ind - 1);
      nl();
      o += c;
      i++;
    } else if (c === ",") {
      o += ",";
      i++;
      nl();
    } else if (c === ":") {
      o += ": ";
      i++;
    } else if (ws(c)) i++;
    else {
      let j = i;
      while (j < n && !/[\s,\]}:]/.test(src[j])) j++;
      const w = src.slice(i, j || i + 1);
      i = Math.max(j, i + 1);
      o += /^(true|false|null)$/.test(w)
        ? `<span class=b>${w}</span>`
        : /^-?\d/.test(w)
          ? `<span class=n>${escH(w)}</span>`
          : escH(w);
    }
  }
  return o;
}

/** first `max` lines of plain text, escaped */
export const text = (s: string, max = 60) =>
  escH(s.split("\n", max).join("\n"));
