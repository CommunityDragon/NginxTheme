// The files people come for, grouped (a game's contributes.game.popular); paths are under
// <game>/latest/ unless they start with /
import type { FunctionComponent } from "preact";
import { t } from "../../../../core/i18n";
import { iconOf } from "../../../../lib/rows";
import type { Groups } from "../../state/game";
import { bars, open } from "../../state/util";
import { PlaceholderBar } from "../placeholder-bar";

export interface Props {
  CD: CDGlobal;
  /** the game */
  game: string;
  /** the groups: a heading's string key and its links */
  groups: Groups;
  /** placeholders in the group headings ("Set {n}") */
  vars?: Record<string, string | number>;
  /** the first group as bars (a {set} group, before the folder is known) */
  firstPending?: boolean;
}

export const PopularIndex: FunctionComponent<Props> = ({
  CD,
  game: gm,
  groups,
  vars = {},
  firstPending,
}) => (
  <div class="popular-index">
    {groups.map(([g, l], i) =>
      firstPending && !i ? (
        <div class="popular-index__group is-placeholder" key="sk">
          <h3>
            <PlaceholderBar />
          </h3>
          <div class="popular-index__links">
            {bars(l.length, (j) => (
              <span class="popular-index__placeholder" key={j}>
                <PlaceholderBar />
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div class="popular-index__group" key={g}>
          <h3>{CD.format(t(g), vars)}</h3>
          <div class="popular-index__links">
            {l.map(([p, label]) => {
              const dir = p.endsWith("/");
              const n =
                (label?.startsWith("land.") ? t(label) : label) ||
                p.replace(/\/$/, "").split("/").pop() ||
                p;
              const k = dir ? "folder" : iconOf(p);
              const m = `var(--i-${k}) center/contain no-repeat`;
              const q = n.replace(/\.json$/, "");
              return (
                <a href={open(p[0] === "/" ? p : `/${gm}/latest/${p}`)} title={p} key={p}>
                  <span
                    class={dir ? "i mask-icon fo" : "i mask-icon"}
                    style={`-webkit-mask:${m};mask:${m}`}
                    aria-hidden="true"
                  />
                  <span class="popular-index__name" style={`--w:${q.length}`}>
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

if (import.meta.env.MODE === "development") PopularIndex.displayName = "PopularIndex";
