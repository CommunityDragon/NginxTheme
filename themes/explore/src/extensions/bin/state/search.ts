import { inIdleTime } from "../../../lib/idle";
import type { Entry } from "./data";

/** search / type filter over a file's objects: matching runs in idle slices, and a newer search
 *  drops the one still running */
export function createSearch(all: Entry[]) {
  const low = new Map<string, string>(); // lowercased JSON per object, built on first search
  let gen = 0;
  /** `done` gets the objects of `type` ("" for any) whose key or JSON holds the query */
  return (query: string, type: string, done: (rows: Entry[], q: string) => void) => {
    const my = ++gen;
    const q = query.trim().toLowerCase();
    const out: Entry[] = [];
    let i = 0;
    const step = (until: number) => {
      if (my !== gen) return;
      while (i < all.length && performance.now() < until) {
        const e = all[i++];
        if (type && String(e[1].__type ?? "") !== type) continue;
        if (q && !e[0].toLowerCase().includes(q)) {
          let s = low.get(e[0]);
          if (s === undefined) {
            s = JSON.stringify(e[1]).toLowerCase();
            low.set(e[0], s);
          }
          if (!s.includes(q)) continue;
        }
        out.push(e);
      }
      if (i < all.length) return inIdleTime(step);
      done(out, q);
    };
    step(performance.now() + 8);
  };
}
