// boot.ts's game code (bootSource, games.ts re-exports it).
import type { BuildGame } from "./games.ts";
import { escapeRegex, regexLiteral, toSource } from "./literals.ts";

/** `expression` is one of `values`, as code */
function oneOf(expression: string, values: string[]) {
  if (!values.length) {
    return "false";
  }
  if (values.length === 1) {
    return `(${expression} === ${toSource(values[0])})`;
  }
  return `${regexLiteral(`^(${values.map(escapeRegex).join("|")})$`)}.test(${expression})`;
}

/** boot.ts with its game code written out (declare lines are left alone), in place so the
 *  minifier treats the tables as it would hand-written ones:
 *    __ART__, __COLOR__     {game: hero art position} (games with art), {game: accent colour}
 *    __MAIN__               the main game's id
 *    __GR__                 a regex matching a game root segment
 *    __VIEW_GAME__(r)       game root r has path views
 *    __VIEW__(r, f)         the view folder f (its path under r/<channel>/) opens, or ""
 *    __CHAN__(k)            k ("lol/pbe") is a channel other than latest */
export function bootSource(code: string, games: BuildGame[]) {
  const viewGames = games.filter((game) => game.views?.length);
  // a plain ^path$ is compared as a string: shorter, and what it was written as
  const test = (src: string, folder: string) => {
    const match = /^\^([^\\^$.|?*+()[\]{}]*)\$$/.exec(src);
    return match ? `${folder} === ${toSource(match[1])}` : `${regexLiteral(src)}.test(${folder})`;
  };
  const chain = (game: BuildGame, folder: string) =>
    `${(game.views || []).map((view) => `${test(view.path, folder)} ? ${toSource(view.view)} : `).join("")}""`;
  const otherChannels = games.flatMap((game) =>
    game.channels
      .filter((channel) => channel !== "latest")
      .map((channel) => `${game.id}/${channel}`),
  );
  const art = Object.fromEntries(
    games.filter((game) => game.art).map((game) => [game.id, game.art?.position]),
  );
  const color = Object.fromEntries(games.map((game) => [game.id, game.color]));
  const main = toSource(games.find((game) => game.main)?.id);
  return code
    .split("\n")
    .map((line) =>
      /^\s*declare\b/.test(line)
        ? line
        : line
            .replace(/\b__ART__\b/g, toSource(art))
            .replace(/\b__COLOR__\b/g, toSource(color))
            .replace(/\b__MAIN__\b/g, main)
            // any order matches the same; by id, last first, brotlis smallest in the boot script
            .replace(
              /\b__GR__\b/g,
              `/^(${games
                .map((game) => escapeRegex(game.id))
                .sort()
                .reverse()
                .join("|")})$/`,
            )
            .replace(/\b__VIEW_GAME__\((\w+)\)/g, (_m, root: string) =>
              oneOf(
                root,
                viewGames.map((game) => game.id),
              ),
            )
            .replace(
              /\b__VIEW__\(\s*(\w+),\s*(\w+)\s*\)/g,
              (_m, root: string, folder: string) =>
                `(${
                  viewGames.length === 1
                    ? chain(viewGames[0], folder)
                    : `${viewGames.map((game) => `${root} === ${toSource(game.id)} ? (${chain(game, folder)}) : `).join("")}""`
                })`,
            )
            .replace(/\b__CHAN__\(((?:[^()]|\([^()]*\))*)\)/g, (_m, expression: string) =>
              oneOf(expression, otherChannels),
            ),
    )
    .join("\n");
}
