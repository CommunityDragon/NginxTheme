/* the files people come for, grouped (a game's contributes.game.popular); paths are under
   <game>/latest/ unless they start with / */
import GAMES from "virtual:cd-games-land";
import { t } from "../../../core/i18n";
import { icon } from "../../../lib/rows";
import { Bar, bars, open } from "../ui";
import { type Game, sets } from "./data";

// [path, label when the file name alone is ambiguous: a land.c.* caption, or a shorter path]
type Groups = [string, ([string] | [string, string])[]][];
function Index({
  CD,
  gm,
  groups,
  vars = {},
  ph,
}: {
  CD: CDGlobal;
  gm: string;
  groups: Groups;
  /** placeholders in the group headings ("Set {n}") */
  vars?: Record<string, string | number>;
  /** the first group as bars (a {set} group, before the folder is known) */
  ph?: boolean;
}) {
  return (
    <div class="idx">
      {groups.map(([g, l], i) =>
        ph && !i ? (
          <div class="ig sk" key="sk">
            <h3>
              <Bar />
            </h3>
            <div class="il">
              {bars(l.length, (j) => (
                <span class="ph" key={j}>
                  <Bar />
                </span>
              ))}
            </div>
          </div>
        ) : (
          <div class="ig" key={g}>
            <h3>{CD.f(t(g), vars)}</h3>
            <div class="il">
              {l.map(([p, label]) => {
                const dir = p.endsWith("/");
                const n =
                  (label?.startsWith("land.") ? t(label) : label) ||
                  p.replace(/\/$/, "").split("/").pop() ||
                  p;
                const k = dir ? "folder" : icon(p);
                const m = `var(--i-${k}) center/contain no-repeat`;
                const q = n.replace(/\.json$/, "");
                return (
                  <a
                    href={open(p[0] === "/" ? p : `/${gm}/latest/${p}`)}
                    title={p}
                    key={p}
                  >
                    <span
                      class={dir ? "i mk fo" : "i mk"}
                      style={`-webkit-mask:${m};mask:${m}`}
                      aria-hidden="true"
                    />
                    <span class="qn" style={`--w:${q.length}`}>
                      {q}
                    </span>
                  </a>
                );
              })}
            </div>
          </div>
        ),
      )}
    </div>
  );
}

/** a game's popular files. `{set}` in its first group is the newest set_<n> folder of latest/:
 *  bars before a first fetch, the group left out when there is none */
export function Popular({ x, gm, CD }: { x?: Game; gm: string; CD: CDGlobal }) {
  const groups: Groups = GAMES[gm].p;
  if (!sets(gm)) return <Index CD={CD} gm={gm} groups={groups} />;
  if (!x) return <Index CD={CD} gm={gm} groups={groups} ph />;
  const set = x.f
    .map((n) => /^set_(\d+)$/.exec(n))
    .filter((m) => m)
    .sort((a, b) => +(b as string[])[1] - +(a as string[])[1])[0];
  return (
    <Index
      CD={CD}
      gm={gm}
      groups={
        set
          ? groups.map(
              ([h, l]) =>
                [
                  h,
                  l.map(([p, n]) =>
                    n
                      ? [p.replace("{set}", set[0]), n]
                      : [p.replace("{set}", set[0])],
                  ),
                ] as Groups[number],
            )
          : groups.slice(1)
      }
      vars={{ n: set ? set[1] : "" }}
    />
  );
}

/** the game's popular folders: in the sidebar, or under a short row of versions (few) */
export function GamePop({
  x,
  gm,
  CD,
  cls,
}: {
  x?: Game;
  gm: string;
  CD: CDGlobal;
  cls: string;
}) {
  return (
    <section class={cls}>
      <h2>{t("land.popular")}</h2>
      <Popular x={x} gm={gm} CD={CD} />
    </section>
  );
}
