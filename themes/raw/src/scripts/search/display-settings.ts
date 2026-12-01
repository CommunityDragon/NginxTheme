// The Display menu's two settings: how result paths read, and how many results to draw.
//
// Both are remembered in localStorage under the short keys earlier builds used: "sv" for the path
// view, "sn" for the result limit. Other files read them through currentPathView() and
// currentResultLimit(), and change them only through choosePathView() and chooseResultLimit(),
// which also save them. The menu itself is built in results-head.ts.

/** The path views, with their labels in the menu. */
export const PATH_VIEWS = {
  name: "Name and folder",
  full: "Full path",
  grouped: "Grouped by folder",
};

/** A path view: a key of PATH_VIEWS. */
export type PathView = keyof typeof PATH_VIEWS;

/** The result limits the menu offers. */
export const RESULT_LIMITS = [1000, 10000, 50000];
const DEFAULT_RESULT_LIMIT = 10000;

/** One-letter path views that earlier builds stored, and what they are called now. */
const OLD_PATH_VIEW_CODES: Record<string, PathView> = { s: "name", f: "full", g: "grouped" };

/** How result paths read. */
let pathView = readPathView();

/** How many results to draw: one of RESULT_LIMITS. */
let resultLimit = readResultLimit();

/** How result paths read. */
export const currentPathView = () => pathView;

/** How many results to draw: one of RESULT_LIMITS. */
export const currentResultLimit = () => resultLimit;

/** Picks how result paths read, and remembers it. */
export function choosePathView(view: PathView) {
  pathView = view;
  try {
    localStorage.sv = view;
  } catch {}
}

/** Picks how many results to draw, and remembers it. */
export function chooseResultLimit(limit: number) {
  resultLimit = limit;
  try {
    localStorage.sn = limit;
  } catch {}
}

/** The stored path view, or "name" if none is stored (or it isn't one of PATH_VIEWS). */
function readPathView(): PathView {
  const stored = readStored("sv") ?? "";
  const view = OLD_PATH_VIEW_CODES[stored] ?? stored;
  return view in PATH_VIEWS ? (view as PathView) : "name";
}

/** The stored result limit, or 10,000 if none is stored (or it isn't one of RESULT_LIMITS). */
function readResultLimit() {
  const stored = Number(readStored("sn"));
  return RESULT_LIMITS.includes(stored) ? stored : DEFAULT_RESULT_LIMIT;
}

/** Reads localStorage[key]; undefined when it isn't set or storage is blocked. */
function readStored(key: string): string | undefined {
  try {
    return localStorage[key];
  } catch {
    return undefined;
  }
}
