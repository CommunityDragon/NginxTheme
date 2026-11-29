// Manifest conditions (api.ts Condition), two ways that must agree:
//   compile()  build time (scripts/ext.ts): the state part as a JS expression over (C = window.CD,
//              r = route), baked into core, so core carries no interpreter
//   match()    run time (runtime.ts): the same test for manifests that arrive at run time
import type { Route } from "../route";
import type { Condition } from "./api";

/** the fields that describe page state (everything else is timing or interaction) */
export const STATE = [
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
export const TIMING = ["at", "after"] as const;
export const TRIGGERS = ["press", "hover", "focus", "hook"] as const;
export const KEYS = new Set<string>([...STATE, ...TIMING, ...TRIGGERS, "run"]);

const list = (v: string | string[]) => (Array.isArray(v) ? v : [v]);
const S = JSON.stringify;
const oneOf = (x: string, v: string | string[]) => {
  const l = list(v);
  return l.length === 1 ? `${x}===${S(l[0])}` : `${S(l)}.includes(${x})`;
};

/** the state part of a condition as an expression, "" when it has none (always true) */
export function compile(c: Condition): string {
  const t: string[] = [];
  if (c.page != null) t.push(oneOf("C.pt", c.page));
  if (c.view != null) t.push(oneOf("r.view", c.view));
  if (c.game != null) t.push(oneOf("C.g", c.game));
  if (c.root != null) t.push(`${c.root ? "" : "!"}(C.pt==="game"&&!C.seg[1])`);
  if (c.minWidth != null)
    t.push(`matchMedia(${S(`(min-width:${c.minWidth}px)`)}).matches`);
  if (c.html != null)
    t.push(`document.documentElement.classList.contains(${S(c.html)})`);
  if (c.exists != null) t.push(`!!document.querySelector(${S(c.exists)})`);
  if (c.rows != null) t.push(c.rows ? "C.n>0" : "!C.n");
  if (c.stale)
    t.push(
      `(v=>Date.now()-+(/"at":(\\d+)/.exec(v)||[0,0])[1]>${c.stale.ms}${
        c.stale.root ? `||!!C.r&&!v.includes('"'+C.r+"/")` : ""
      })(C.get(${S(c.stale.key)})||"")`,
    );
  return t.join("&&");
}

const has = (v: string | string[], x: string) => list(v).includes(x);
/** compile(), interpreted */
export function match(c: Condition, C: CDGlobal, r: Route): boolean {
  if (c.page != null && !has(c.page, C.pt)) return false;
  if (c.view != null && !has(c.view, r.view)) return false;
  if (c.game != null && !has(c.game, C.g)) return false;
  if (c.root != null && c.root !== (C.pt === "game" && !C.seg[1])) return false;
  if (c.minWidth != null && !matchMedia(`(min-width:${c.minWidth}px)`).matches)
    return false;
  if (c.html != null && !document.documentElement.classList.contains(c.html))
    return false;
  if (c.exists != null && !document.querySelector(c.exists)) return false;
  if (c.rows != null && c.rows !== C.n > 0) return false;
  if (c.stale) {
    const v = C.get(c.stale.key) || "";
    const at = Number(/"at":(\d+)/.exec(v)?.[1] || 0);
    if (
      !(
        Date.now() - at > c.stale.ms ||
        (c.stale.root && !!C.r && !v.includes(`"${C.r}/`))
      )
    )
      return false;
  }
  return true;
}
