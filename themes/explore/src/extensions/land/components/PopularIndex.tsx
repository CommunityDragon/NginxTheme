// The files people come for, grouped (a game's contributes.game.popular); paths are under
// <game>/latest/ unless they start with /
import type { FunctionComponent } from "preact";
import { t } from "../../../core/i18n";
import { iconOf } from "../../../lib/rows";
import type { Groups } from "../state/game";
import { openHref } from "../state/page";
import { bars } from "../state/placeholders";
import { PlaceholderBar } from "./PlaceholderBar";

/** PopularIndex's props */
export interface PopularIndexProps {
  CD: CDGlobal;
  /** the game */
  game: string;
  /** the groups: a heading's string key and its links */
  groups: Groups;
  /** placeholders in the group headings ("Set {n}") */
  headingValues?: Record<string, string | number>;
  /** the first group as bars (a {set} group, before the folder is known) */
  firstPending?: boolean;
}

/** the popular files, grouped, as an index of links */
export const PopularIndex: FunctionComponent<PopularIndexProps> = ({
  CD,
  game,
  groups,
  headingValues = {},
  firstPending,
}) => (
  <div class="popular-index">
    {groups.map(([heading, links], i) =>
      firstPending && !i ? (
        <div class="popular-index__group is-placeholder" key="sk">
          <h3>
            <PlaceholderBar />
          </h3>
          <div class="popular-index__links">
            {bars(links.length, (index) => (
              <span class="popular-index__placeholder" key={index}>
                <PlaceholderBar />
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div class="popular-index__group" key={heading}>
          <h3>{CD.format(t(heading), headingValues)}</h3>
          <div class="popular-index__links">
            {links.map(([path, label]) => {
              const isFolder = path.endsWith("/");
              const shownName =
                (label?.startsWith("land.") ? t(label) : label) ||
                path.replace(/\/$/, "").split("/").pop() ||
                path;
              const iconName = isFolder ? "folder" : iconOf(path);
              const mask = `var(--i-${iconName}) center/contain no-repeat`;
              const shortName = shownName.replace(/\.json$/, "");
              return (
                <a
                  href={openHref(path[0] === "/" ? path : `/${game}/latest/${path}`)}
                  title={path}
                  key={path}
                >
                  <span
                    class={isFolder ? "i mask-icon folder-icon" : "i mask-icon"}
                    style={`-webkit-mask:${mask};mask:${mask}`}
                    aria-hidden="true"
                  />
                  <span class="popular-index__name" style={`--w:${shortName.length}`}>
                    {shortName}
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
