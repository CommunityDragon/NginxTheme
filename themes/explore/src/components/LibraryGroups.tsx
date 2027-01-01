// Everything there is to see of a version of a game, grouped as for every game: on the game's home page and in the
// Tools sheet. Its styles are in styles/library.css.
import type { ComponentChildren, FunctionComponent } from "preact";
import { t } from "../api";
import type { LibraryGroup } from "../api/types";
import { shelvesOf } from "../lib/library";
import { Icon } from "./Icon";

/** LibraryGroups' props */
export interface LibraryGroupsProps {
  /** "tft/latest" */
  version: string;
  /** rows of the page itself, before those of the group */
  more?: Partial<Record<LibraryGroup, ComponentChildren>>;
  /** groups that the page shows elsewhere */
  without?: LibraryGroup[];
}

const ICONS: Record<LibraryGroup, string> = {
  play: "sword",
  collect: "shirt",
  watch: "cube",
  patches: "changes",
  files: "folder",
};

/** a group with nothing in it is not there */
export const LibraryGroups: FunctionComponent<LibraryGroupsProps> = (props) => {
  const { version, more = {}, without = [] } = props;
  const shelves = shelvesOf(version).filter(
    ({ group, links }) => !without.includes(group) && (links.length > 0 || more[group]),
  );
  return (
    <div class="library">
      {shelves.map(({ group, links }) => (
        <LibraryCard key={group} group={group}>
          {more[group]}
          {links.map(({ key, href }) => (
            <a key={href} href={href}>
              {t(key)}
            </a>
          ))}
        </LibraryCard>
      ))}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  LibraryGroups.displayName = "LibraryGroups";
}

/** LibraryCard's props */
export interface LibraryCardProps {
  group: LibraryGroup;
  /** links and buttons, a row each */
  children: ComponentChildren;
}

/** a group with its name */
export const LibraryCard: FunctionComponent<LibraryCardProps> = ({ group, children }) => (
  <section class="library__group">
    <h2>
      <Icon name={ICONS[group]} />
      {t(`library.${group}`)}
    </h2>
    <div class="library__links">{children}</div>
  </section>
);

if (import.meta.env.MODE === "development") {
  LibraryCard.displayName = "LibraryCard";
}
