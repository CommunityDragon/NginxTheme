// Manifest conditions (api.ts Condition): which fields there are, and match(), whether the page
// state a condition asks for holds (host.ts for the built-in extensions, runtime.ts for those that
// arrive at run time).
import type { Route } from "../route";
import type { Condition } from "./api";

/** the fields that describe page state (everything else is timing or interaction) */
export const STATE_FIELDS = [
  "page",
  "view",
  "game",
  "root",
  "minWidth",
  "html",
  "exists",
  "rows",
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

// a field's value as a list: most take one value or several
const asList = (value: string | string[]) => (Array.isArray(value) ? value : [value]);
const listHas = (values: string | string[], value: string) => asList(values).includes(value);
/** whether the page is in the state the condition asks for (its other fields are ignored) */
export function match(condition: Condition, CD: CDGlobal, route: Route): boolean {
  if (condition.page != null && !listHas(condition.page, CD.pageType)) return false;
  if (condition.view != null && !listHas(condition.view, route.view)) return false;
  if (condition.game != null && !listHas(condition.game, CD.game)) return false;
  if (condition.root != null && condition.root !== (CD.pageType === "game" && !CD.segments[1]))
    return false;
  if (condition.minWidth != null && !matchMedia(`(min-width:${condition.minWidth}px)`).matches)
    return false;
  if (condition.html != null && !document.documentElement.classList.contains(condition.html))
    return false;
  if (condition.exists != null && !document.querySelector(condition.exists)) return false;
  if (condition.rows != null && condition.rows !== CD.rowCount > 0) return false;
  if (condition.stale) {
    const stored = CD.getStored(condition.stale.key) || "";
    const savedAt = Number(/"at":(\d+)/.exec(stored)?.[1] || 0);
    if (
      !(
        Date.now() - savedAt > condition.stale.ms ||
        (condition.stale.root && !!CD.gameRoot && !stored.includes(`"${CD.gameRoot}/`))
      )
    )
      return false;
  }
  return true;
}
