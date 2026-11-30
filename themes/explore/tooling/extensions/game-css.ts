// A stylesheet's game tokens (gameCss, games.ts re-exports it): its selector lists spread over the
// games, its values written once per game.
import type { G } from "./games.ts";

/** selector tokens: the games each stands for */
const SET: Record<string, (g: G) => boolean> = {
  game: () => true,
  main: (g) => !!g.main,
  other: (g) => !g.main,
  nopbe: (g) => !g.channels.includes("pbe"),
  set: (g) => !!g.popular[0]?.[1].some(([p]) => p.includes("{set}")),
};
/** value tokens */
const VAL: Record<string, (g: G) => string | undefined> = {
  color: (g) => g.color,
  shade: (g) => g.shade,
  phone: (g) => g.art?.phone,
  landh: (g) => `${g.landHeight.base}px`,
};
const TOK = /__([a-z]+)__/g;

/** [start, end) of each top-level item of a selector list s[from, to) */
function items(s: string, from: number, to: number) {
  const out: [number, number][] = [];
  let depth = 0;
  let q = "";
  let a = from;
  for (let i = from; i < to; i++) {
    const c = s[i];
    if (q) {
      if (c === "\\") i++;
      else if (c === q) q = "";
    } else if (c === '"' || c === "'") q = c;
    else if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (c === "," && !depth) {
      out.push([a, i]);
      a = i + 1;
    }
  }
  out.push([a, to]);
  return out;
}
/** the parentheses around position at: [after "(", before ")"], or the whole selector */
function group(s: string, at: number): [number, number] {
  let depth = 0;
  let a = 0;
  for (let i = at - 1; i >= 0; i--)
    if (s[i] === ")") depth++;
    else if (s[i] === "(" && !depth--) {
      a = i + 1;
      break;
    }
  depth = 0;
  for (let i = at; i < s.length; i++)
    if (s[i] === "(") depth++;
    else if (s[i] === ")" && !depth--) return [a, i];
  return [a, s.length];
}
const ids = (s: string, g: G) => s.replace(TOK, (m, t: string) => (t in SET ? g.id : m));

/** a selector's set tokens: the list item around each, once per game of its set; null when a set
 *  is empty and its item was the only one */
function spread(sel: string, gs: G[]): string | null {
  for (let m = TOK.exec(sel); m; m = TOK.exec(sel)) {
    TOK.lastIndex = 0;
    const [ga, gb] = group(sel, m.index);
    const its = items(sel, ga, gb);
    const [a, b] = its.find(([a, b]) => a <= m.index && m.index < b) as [number, number];
    const it = sel.slice(a, b);
    const set = gs.filter(SET[m[1]]);
    let rep = set.map((g) => ids(it, g)).join(",");
    if (!set.length) {
      if (its.length === 1) return null;
      // and the comma next to it
      rep = "";
      if (b < gb) sel = sel.slice(0, a) + sel.slice(b + 1);
      else sel = sel.slice(0, a - 1) + sel.slice(b);
      continue;
    }
    sel = sel.slice(0, a) + rep + sel.slice(b);
  }
  TOK.lastIndex = 0;
  return sel;
}

function rule(sel: string, body: string, gs: G[]) {
  const toks = [...`${sel}{${body}}`.matchAll(TOK)].map((m) => m[1]);
  for (const t of toks) if (!(t in SET) && !(t in VAL)) throw new Error(`CSS: unknown __${t}__`);
  const vals = toks.filter((t) => t in VAL);
  if (!vals.length) {
    const s = spread(sel, gs);
    return s === null ? "" : `${s}{${body}}`;
  }
  // a value: one rule per game
  if (items(sel, 0, sel.length).length > 1)
    throw new Error(`CSS: a rule with a value token has one selector: ${sel}`);
  const t = toks.find((t) => t in SET);
  const set = gs.filter(t ? SET[t] : SET.main);
  const one = (g: G, lh?: number) => {
    const b = body.replace(TOK, (m, k: string) =>
      k === "landh" && lh ? `${lh}px` : k in VAL ? (VAL[k](g) as string) : m,
    );
    return `${ids(sel, g)}{${b}}`;
  };
  const has = set.filter((g) => vals.every((k) => VAL[k](g) !== undefined));
  let out = has.map((g) => one(g)).join("");
  // --landh: then each max-width step, widest first, the games that change there together
  if (vals.includes("landh")) {
    const ws = [
      ...new Set(
        has.flatMap((g) =>
          Object.keys(g.landHeight)
            .filter((k) => k !== "base")
            .map(Number),
        ),
      ),
    ].sort((a, b) => b - a);
    for (const w of ws)
      out += `@media (max-width:${w}px){${has
        .filter((g) => g.landHeight[w])
        .map((g) => one(g, g.landHeight[w]))
        .join("")}}`;
  }
  return out;
}

/** a stylesheet with its game tokens filled in, or null when it has none. In a selector, __game__
 *  is every game, __main__ the main one, __other__ every other, __nopbe__ those without a pbe
 *  channel and __set__ those whose popular files use {set}: the selector-list item around it is
 *  written once for each (`:is(.g-__other__)` -> `:is(.g-tft,.g-val)`; none: the item goes, and the
 *  rule with it when it was alone). A value, __color__, __shade__, __phone__ (art.phone) or __landh__
 *  (landHeight), makes it a rule per game of its selector's set (the main game when it names none)
 *  that has the value; __landh__ adds the max-width steps as @media rules right after them. */
export function gameCss(css: string, gs: G[]): string | null {
  if (!/__[a-z]+__/.test(css)) return null;
  return css
    .replace(/\/\*(?!!)[\s\S]*?\*\//g, "")
    .replace(/([^{}]*)\{([^{}]*)\}/g, (m, pre: string, body: string) => {
      if (!/__[a-z]+__/.test(m)) return m;
      // the selector: after an at-statement (@import …;) or a kept comment
      const c = pre.lastIndexOf("*/");
      const cut = Math.max(pre.lastIndexOf(";") + 1, c < 0 ? 0 : c + 2);
      const sel = pre.slice(cut);
      const lead = /^\s*/.exec(sel)?.[0] || "";
      return pre.slice(0, cut) + lead + rule(sel.trim(), body, gs);
    });
}
