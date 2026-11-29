// The network side of a preview: read the start of a file and stop, or count a .bin.json's objects
// as it streams by.

// read at most `cap` bytes, then cancel (nginx ignores Range on gzipped files)
export async function read(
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
export function counter() {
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
