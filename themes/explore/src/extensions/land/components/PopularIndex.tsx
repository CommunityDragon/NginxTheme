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
      firstPending && i === 0 ? (
        <PendingGroup linkCount={links.length} key="sk" />
      ) : (
        <PopularGroup
          heading={CD.format(t(heading), headingValues)}
          links={links}
          game={game}
          key={heading}
        />
      ),
    )}
  </div>
);

if (import.meta.env.MODE === "development") {
  PopularIndex.displayName = "PopularIndex";
}

/** a group whose folder is not known yet: bars for its heading and links */
function PendingGroup({ linkCount }: { linkCount: number }) {
  return (
    <div class="popular-index__group is-placeholder">
      <h3>
        <PlaceholderBar />
      </h3>
      <div class="popular-index__links">
        {bars(linkCount, (index) => (
          <span class="popular-index__placeholder" key={index}>
            <PlaceholderBar />
          </span>
        ))}
      </div>
    </div>
  );
}

/** PopularGroup's props */
interface PopularGroupProps {
  heading: string;
  links: Groups[number][1];
  game: string;
}

/** a heading over its links */
function PopularGroup({ heading, links, game }: PopularGroupProps) {
  return (
    <div class="popular-index__group">
      <h3>{heading}</h3>
      <div class="popular-index__links">
        {links.map(([path, label]) => (
          <PopularLink path={path} label={label} game={game} key={path} />
        ))}
      </div>
    </div>
  );
}

/** PopularLink's props */
interface PopularLinkProps {
  /** under <game>/latest/, unless it starts with / */
  path: string;
  /** its name: a string key ("land.…") or the text; none: the path's last part */
  label?: string;
  game: string;
}

/** a file or folder: its icon and its name, without .json */
function PopularLink({ path, label, game }: PopularLinkProps) {
  const isFolder = path.endsWith("/");
  const iconName = isFolder ? "folder" : iconOf(path);
  const mask = `var(--i-${iconName}) center/contain no-repeat`;
  const shortName = linkName(path, label).replace(/\.json$/, "");
  return (
    <a href={openHref(path[0] === "/" ? path : `/${game}/latest/${path}`)} title={path}>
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
}

/** the label (a string key or the text), else the path's last part */
function linkName(path: string, label: string | undefined) {
  const text = label?.startsWith("land.") ? t(label) : label;
  return text || path.replace(/\/$/, "").split("/").pop() || path;
}
