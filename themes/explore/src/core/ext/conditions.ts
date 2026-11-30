// Manifest conditions (api.ts Condition), two ways that must agree:
//   compile()  build time (tooling/extensions/manifests.ts): the state part as a JS expression,
//              baked into core, so core carries no interpreter. The expression's names are those
//              of the generated test(C, r): C = window.CD, r = the route (host.ts passes both);
//              `v` is the stored cache a `stale` test reads.
//   match()    run time (runtime.ts): the same test for manifests that arrive at run time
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
const stringify = JSON.stringify;
// an expression testing that `expression` equals one of the values
const oneOf = (expression: string, values: string | string[]) => {
  const options = asList(values);
  return options.length === 1
    ? `${expression}===${stringify(options[0])}`
    : `${stringify(options)}.includes(${expression})`;
};

/** the state part of a condition as an expression, "" when it has none (always true) */
export function compile(condition: Condition): string {
  const terms: string[] = [];
  if (condition.page != null) terms.push(oneOf("C.pageType", condition.page));
  if (condition.view != null) terms.push(oneOf("r.view", condition.view));
  if (condition.game != null) terms.push(oneOf("C.game", condition.game));
  if (condition.root != null)
    terms.push(`${condition.root ? "" : "!"}(C.pageType==="game"&&!C.segments[1])`);
  if (condition.minWidth != null)
    terms.push(`matchMedia(${stringify(`(min-width:${condition.minWidth}px)`)}).matches`);
  if (condition.html != null)
    terms.push(`document.documentElement.classList.contains(${stringify(condition.html)})`);
  if (condition.exists != null)
    terms.push(`!!document.querySelector(${stringify(condition.exists)})`);
  if (condition.rows != null) terms.push(condition.rows ? "C.rowCount>0" : "!C.rowCount");
  if (condition.stale)
    terms.push(
      `(v=>Date.now()-+(/"at":(\\d+)/.exec(v)||[0,0])[1]>${condition.stale.ms}${
        condition.stale.root ? `||!!C.gameRoot&&!v.includes('"'+C.gameRoot+"/")` : ""
      })(C.getStored(${stringify(condition.stale.key)})||"")`,
    );
  return terms.join("&&");
}

const listHas = (values: string | string[], value: string) => asList(values).includes(value);
/** compile(), interpreted */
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
