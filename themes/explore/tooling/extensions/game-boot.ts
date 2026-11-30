// boot.ts's game code (bootSource, games.ts re-exports it).
import type { G } from "./games.ts";
import { esc, re, S } from "./literals.ts";

/** x is one of vs, as code */
const oneOf = (x: string, vs: string[]) =>
  !vs.length
    ? "false"
    : vs.length === 1
      ? `(${x} === ${S(vs[0])})`
      : `/^(${vs.map(esc).join("|")})$/.test(${x})`;

/** boot.ts with its game code written out (declare lines are left alone), in place so the
 *  minifier treats the tables as it would hand-written ones:
 *    __ART__, __COLOR__     {game: hero art position} (games with art), {game: accent colour}
 *    __MAIN__               the main game's id
 *    __GR__                 a regex matching a game root segment
 *    __VIEW_GAME__(r)       game root r has path views
 *    __VIEW__(r, f)         the view folder f (its path under r/<channel>/) opens, or ""
 *    __CHAN__(k)            k ("lol/pbe") is a channel other than latest */
export function bootSource(code: string, gs: G[]) {
  const vg = gs.filter((g) => g.views?.length);
  // a plain ^path$ is compared as a string: shorter, and what it was written as
  const test = (src: string, f: string) => {
    const m = /^\^([^\\^$.|?*+()[\]{}]*)\$$/.exec(src);
    return m ? `${f} === ${S(m[1])}` : `${re(src)}.test(${f})`;
  };
  const chain = (g: G, f: string) =>
    `${(g.views || []).map((v) => `${test(v.path, f)} ? ${S(v.view)} : `).join("")}""`;
  const chans = gs.flatMap((g) =>
    g.channels.filter((c) => c !== "latest").map((c) => `${g.id}/${c}`),
  );
  const art = Object.fromEntries(gs.filter((g) => g.art).map((g) => [g.id, g.art?.position]));
  const color = Object.fromEntries(gs.map((g) => [g.id, g.color]));
  const main = S(gs.find((g) => g.main)?.id);
  return code
    .split("\n")
    .map((l) =>
      /^\s*declare\b/.test(l)
        ? l
        : l
            .replace(/\b__ART__\b/g, S(art))
            .replace(/\b__COLOR__\b/g, S(color))
            .replace(/\b__MAIN__\b/g, main)
            // any order matches the same; by id, last first, brotlis smallest in the boot script
            .replace(
              /\b__GR__\b/g,
              `/^(${gs
                .map((g) => esc(g.id))
                .sort()
                .reverse()
                .join("|")})$/`,
            )
            .replace(/\b__VIEW_GAME__\((\w+)\)/g, (_m, r: string) =>
              oneOf(
                r,
                vg.map((g) => g.id),
              ),
            )
            .replace(
              /\b__VIEW__\(\s*(\w+),\s*(\w+)\s*\)/g,
              (_m, r: string, f: string) =>
                `(${
                  vg.length === 1
                    ? chain(vg[0], f)
                    : `${vg.map((g) => `${r} === ${S(g.id)} ? (${chain(g, f)}) : `).join("")}""`
                })`,
            )
            .replace(/\b__CHAN__\(((?:[^()]|\([^()]*\))*)\)/g, (_m, x: string) => oneOf(x, chans)),
    )
    .join("\n");
}
