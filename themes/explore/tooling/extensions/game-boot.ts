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
 *    __CHAN__(k)            k ("lol/pbe") is a channel other than latest */
export function bootSource(code: string, games: BuildGame[]) {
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
            .replace(/\b__CHAN__\(((?:[^()]|\([^()]*\))*)\)/g, (_m, expression: string) =>
              oneOf(expression, otherChannels),
            ),
    )
    .join("\n");
}
