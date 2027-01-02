// Compiled conditions (compile.ts Condition): which fields there are, and match(), whether the page
// state a condition asks for holds (host.ts for the built-in extensions, runtime.ts for those that
// arrive at run time).
import type { Route } from "../route";
import type { Condition } from "./compile.ts";

/** the fields that describe page state (everything else is timing or interaction) */
export const STATE_FIELDS = [
  "page",
  "game",
  "root",
  "folder",
  "minWidth",
  "html",
  "exists",
  "rows",
  "saved",
  "stale",
] as const;

/** the fields that say when, once the state holds */
export const TIMING_FIELDS = ["at", "after"] as const;
/** the fields that make a condition wait for an interaction or a hook */
export const TRIGGER_FIELDS = ["press", "hover", "focus", "hook"] as const;

/** every field a condition may have (the build rejects others) */
export const CONDITION_KEYS = new Set<string>([
  ...STATE_FIELDS,
  ...TIMING_FIELDS,
  ...TRIGGER_FIELDS,
  "run",
]);

/** whether the page is in the state the condition asks for (its other fields are ignored) */
export function match(condition: Condition, CD: CDGlobal, route: Route): boolean {
  if (!isOnPage(condition, CD, route) || !showsState(condition, CD)) {
    return false;
  }
  if (isSet(condition.saved) && !CD.getStored(condition.saved)) {
    return false;
  }
  return !isSet(condition.stale) || isStale(condition.stale, CD);
}

/** page, game, root and folder: where the visitor is */
function isOnPage(condition: Condition, CD: CDGlobal, route: Route): boolean {
  if (isSet(condition.page) && !listHas(condition.page, CD.pageType)) {
    return false;
  }
  if (isSet(condition.game) && !listHas(condition.game, CD.game)) {
    return false;
  }
  if (isSet(condition.folder) && !new RegExp(condition.folder).test(route.folder.slice(1))) {
    return false;
  }
  const isGameRoot = CD.pageType === "game" && !CD.segments[1];
  return !isSet(condition.root) || condition.root === isGameRoot;
}

/** minWidth, html, exists and rows: what the document shows */
function showsState(condition: Condition, CD: CDGlobal): boolean {
  const { minWidth, html, exists, rows } = condition;
  if (isSet(minWidth) && !matchMedia(`(min-width:${minWidth}px)`).matches) {
    return false;
  }
  if (isSet(html) && !document.documentElement.classList.contains(html)) {
    return false;
  }
  if (isSet(exists) && document.querySelector(exists) === null) {
    return false;
  }
  return !isSet(rows) || rows === CD.rowCount > 0;
}

/** stale: the stored copy is older than `ms` (its "at"), or (root) does not hold this game root */
function isStale(stale: NonNullable<Condition["stale"]>, CD: CDGlobal): boolean {
  const stored = CD.getStored(stale.key) ?? "";
  const savedAt = Number(/"at":(\d+)/.exec(stored)?.[1] ?? 0);
  if (Date.now() - savedAt > stale.ms) {
    return true;
  }
  const hasThisRoot = stored.includes(`"${CD.gameRoot}/`);
  return stale.root === true && CD.gameRoot !== "" && !hasThisRoot;
}

/** a field the condition has (a manifest may also write null for "not set") */
function isSet<T>(value: T | null | undefined): value is T {
  return value !== undefined && value !== null;
}

function listHas(values: string | string[], value: string): boolean {
  return asList(values).includes(value);
}

/** a field's value as a list: most take one value or several */
function asList(value: string | string[]): string[] {
  return Array.isArray(value) ? value : [value];
}
