// The filter: finds the objects whose key or JSON holds the text, in idle-time slices.
import { inIdleTime } from "../../../lib/idle";
import type { Entry } from "./data";

/** search / type filter over a file's objects: matching runs in idle slices, and a newer search
 *  drops the one still running */
export function createSearch(all: Entry[]) {
  const lowercased = new Map<string, string>(); // lowercased JSON per object, built on first search
  let generation = 0;
  /** `done` gets the objects of `type` ("" for any) whose key or JSON holds the query */
  return (query: string, type: string, done: (rows: Entry[], needle: string) => void) => {
    const thisSearch = ++generation;
    const needle = query.trim().toLowerCase();
    const matches: Entry[] = [];
    let i = 0;
    const step = (until: number) => {
      if (thisSearch !== generation) return;
      while (i < all.length && performance.now() < until) {
        const entry = all[i++];
        if (type && String(entry[1].__type ?? "") !== type) continue;
        if (needle && !entry[0].toLowerCase().includes(needle)) {
          let json = lowercased.get(entry[0]);
          if (json === undefined) {
            json = JSON.stringify(entry[1]).toLowerCase();
            lowercased.set(entry[0], json);
          }
          if (!json.includes(needle)) continue;
        }
        matches.push(entry);
      }
      if (i < all.length) return inIdleTime(step);
      done(matches, needle);
    };
    step(performance.now() + 8);
  };
}
