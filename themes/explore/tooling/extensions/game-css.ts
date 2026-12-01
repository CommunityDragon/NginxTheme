// A stylesheet's game tokens (gameCss, games.ts re-exports it): its selector lists spread over the
// games, its values written once per game.
import type { BuildGame } from "./games.ts";

/** selector tokens: the games each stands for */
const SELECTOR_TOKENS: Record<string, (game: BuildGame) => boolean> = {
  game: () => true,
  main: (game) => !!game.main,
  other: (game) => !game.main,
  nopbe: (game) => !game.channels.includes("pbe"),
  set: (game) => !!game.popular[0]?.[1].some(([path]) => path.includes("{set}")),
};
/** value tokens */
const VALUE_TOKENS: Record<string, (game: BuildGame) => string | undefined> = {
  color: (game) => game.color,
  shade: (game) => game.shade,
  phone: (game) => game.art?.phone,
  landh: (game) => `${game.landHeight.base}px`,
};
const TOKEN = /__([a-z]+)__/g;

/** [start, end) of each top-level item of the selector list `selector`[from, to) */
function listItems(selector: string, from: number, to: number) {
  const out: [number, number][] = [];
  let depth = 0;
  let quote = "";
  let start = from;
  for (let i = from; i < to; i++) {
    const char = selector[i];
    if (quote) {
      if (char === "\\") {
        i++;
      } else if (char === quote) {
        quote = "";
      }
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === "(" || char === "[") {
      depth++;
    } else if (char === ")" || char === "]") {
      depth--;
    } else if (char === "," && !depth) {
      out.push([start, i]);
      start = i + 1;
    }
  }
  out.push([start, to]);
  return out;
}
/** the parentheses around `position`: [after "(", before ")"], or the whole selector */
function enclosingGroup(selector: string, position: number): [number, number] {
  let depth = 0;
  let start = 0;
  for (let i = position - 1; i >= 0; i--) {
    if (selector[i] === ")") {
      depth++;
    } else if (selector[i] === "(" && !depth--) {
      start = i + 1;
      break;
    }
  }
  depth = 0;
  for (let i = position; i < selector.length; i++) {
    if (selector[i] === "(") {
      depth++;
    } else if (selector[i] === ")" && !depth--) {
      return [start, i];
    }
  }
  return [start, selector.length];
}
/** `selector` with each of its set tokens (__game__, __other__ …) replaced by the game's id */
const withGameId = (selector: string, game: BuildGame) =>
  selector.replace(TOKEN, (match, token: string) => (token in SELECTOR_TOKENS ? game.id : match));

/** a selector's set tokens: the list item around each, once per game of its set; null when a set
 *  is empty and its item was the only one */
function spread(source: string, games: BuildGame[]): string | null {
  let selector = source;
  for (let match = TOKEN.exec(selector); match; match = TOKEN.exec(selector)) {
    TOKEN.lastIndex = 0;
    const [groupStart, groupEnd] = enclosingGroup(selector, match.index);
    const itemRanges = listItems(selector, groupStart, groupEnd);
    const [start, end] = itemRanges.find(
      ([itemStart, itemEnd]) => itemStart <= match.index && match.index < itemEnd,
    ) as [number, number];
    const item = selector.slice(start, end);
    const tokenGames = games.filter(SELECTOR_TOKENS[match[1]]);
    let replacement = tokenGames.map((game) => withGameId(item, game)).join(",");
    if (!tokenGames.length) {
      if (itemRanges.length === 1) {
        return null;
      }
      // and the comma next to it
      replacement = "";
      if (end < groupEnd) {
        selector = selector.slice(0, start) + selector.slice(end + 1);
      } else {
        selector = selector.slice(0, start - 1) + selector.slice(end);
      }
      continue;
    }
    selector = selector.slice(0, start) + replacement + selector.slice(end);
  }
  TOKEN.lastIndex = 0;
  return selector;
}

/** one rule with its tokens written out: set tokens spread over the games (spread()), a value token
 *  one rule per game that has the value; "" when no game is left */
function rule(selector: string, body: string, games: BuildGame[]) {
  const tokens = [...`${selector}{${body}}`.matchAll(TOKEN)].map((match) => match[1]);
  for (const token of tokens) {
    if (!(token in SELECTOR_TOKENS) && !(token in VALUE_TOKENS)) {
      throw new Error(`CSS: unknown __${token}__`);
    }
  }
  const valueTokens = tokens.filter((token) => token in VALUE_TOKENS);
  if (!valueTokens.length) {
    const spreadSelector = spread(selector, games);
    return spreadSelector === null ? "" : `${spreadSelector}{${body}}`;
  }
  // a value: one rule per game
  if (listItems(selector, 0, selector.length).length > 1) {
    throw new Error(`CSS: a rule with a value token has one selector: ${selector}`);
  }
  const setToken = tokens.find((token) => token in SELECTOR_TOKENS);
  const tokenGames = games.filter(setToken ? SELECTOR_TOKENS[setToken] : SELECTOR_TOKENS.main);
  const ruleFor = (game: BuildGame, height?: number) => {
    const filledBody = body.replace(TOKEN, (match, token: string) => {
      if (token === "landh" && height) {
        return `${height}px`;
      }
      if (token in VALUE_TOKENS) {
        return VALUE_TOKENS[token](game) as string;
      }
      return match;
    });
    return `${withGameId(selector, game)}{${filledBody}}`;
  };
  const withValues = tokenGames.filter((game) =>
    valueTokens.every((token) => VALUE_TOKENS[token](game) !== undefined),
  );
  let out = withValues.map((game) => ruleFor(game)).join("");
  // --landh: then each max-width step, widest first, the games that change there together
  if (valueTokens.includes("landh")) {
    const widths = [
      ...new Set(
        withValues.flatMap((game) =>
          Object.keys(game.landHeight)
            .filter((key) => key !== "base")
            .map(Number),
        ),
      ),
    ].sort((a, b) => b - a);
    for (const w of widths) {
      out += `@media (max-width:${w}px){${withValues
        .filter((game) => game.landHeight[w])
        .map((game) => ruleFor(game, game.landHeight[w]))
        .join("")}}`;
    }
  }
  return out;
}

/** a stylesheet with its game tokens filled in, or null when it has none. In a selector, __game__
 *  is every game, __main__ the main one, __other__ every other, __nopbe__ those without a pbe
 *  channel and __set__ those whose popular files use {set}: the selector-list item around it is
 *  written once for each (`:is(.g-__other__)` -> `:is(.g-tft,.g-val)`; none: the item goes, and the
 *  rule with it when it was alone). A value, __color__, __shade__, __phone__ (art.phone) or
 *  __landh__ (landHeight), makes it a rule per game of its selector's set (the main game when it
 *  names none) that has the value; __landh__ adds the max-width steps as @media rules right after
 *  them. */
export function gameCss(css: string, games: BuildGame[]): string | null {
  if (!/__[a-z]+__/.test(css)) {
    return null;
  }
  return css
    .replace(/\/\*(?!!)[\s\S]*?\*\//g, "")
    .replace(/([^{}]*)\{([^{}]*)\}/g, (match, before: string, body: string) => {
      if (!/__[a-z]+__/.test(match)) {
        return match;
      }
      // the selector: after an at-statement (@import …;) or a kept comment
      const commentEnd = before.lastIndexOf("*/");
      const cut = Math.max(before.lastIndexOf(";") + 1, commentEnd < 0 ? 0 : commentEnd + 2);
      const selector = before.slice(cut);
      const indent = /^\s*/.exec(selector)?.[0] || "";
      return before.slice(0, cut) + indent + rule(selector.trim(), body, games);
    });
}
