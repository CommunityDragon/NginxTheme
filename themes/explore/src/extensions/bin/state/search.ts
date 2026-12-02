// The filter: finds the objects whose key or JSON holds the text, in idle-time slices.
import { inIdleTime } from "../../../lib/idle";
import type { Entry } from "./data";

/** the first slice of a search runs at once, for this long */
const FIRST_SLICE_MS = 8;

/** what a search looks for: the objects of a type ("" for any) holding the lowercased text */
interface Filter {
  type: string;
  needle: string;
}

/** search / type filter over a file's objects: matching runs in idle slices, and a newer search
 *  drops the one still running, and so does turning the extension off (signal) */
export function createSearch(all: Entry[], signal: AbortSignal) {
  const lowercased = new Map<string, string>(); // lowercased JSON per object, built on first search
  let generation = 0;
  /** `done` gets the objects of `type` ("" for any) whose key or JSON holds the query */
  return (query: string, type: string, done: (rows: Entry[], needle: string) => void) => {
    generation += 1;
    const thisSearch = generation;
    const filter: Filter = { type, needle: query.trim().toLowerCase() };
    const matches: Entry[] = [];
    let i = 0;

    const step = (until: number) => {
      if (thisSearch !== generation || signal.aborted) {
        return;
      }
      while (i < all.length && performance.now() < until) {
        const entry = all[i];
        i += 1;
        if (isMatch(entry, filter, lowercased)) {
          matches.push(entry);
        }
      }
      if (i < all.length) {
        inIdleTime(step);
        return;
      }
      done(matches, filter.needle);
    };

    step(performance.now() + FIRST_SLICE_MS);
  };
}

/** the object is of the type, and its key or JSON holds the text */
function isMatch(entry: Entry, { type, needle }: Filter, lowercased: Map<string, string>) {
  if (type && String(entry[1].__type ?? "") !== type) {
    return false;
  }
  if (!needle || entry[0].toLowerCase().includes(needle)) {
    return true;
  }
  return lowercasedJson(entry, lowercased).includes(needle);
}

/** the object's JSON lowercased, kept for the next search */
function lowercasedJson([key, object]: Entry, lowercased: Map<string, string>) {
  let json = lowercased.get(key);
  if (json === undefined) {
    json = JSON.stringify(object).toLowerCase();
    lowercased.set(key, json);
  }
  return json;
}
