// The side column beside an added extension's own page: back to the folder, and the pages the other
// added extensions have for it.
import type { FunctionComponent } from "preact";
import { KitIcon } from "../kit/KitIcon";
import { sessions } from "../sandbox/running";
import { ownPageUrl } from "../state/address";
import { textIn } from "../state/entry";
import { ExtensionIcon } from "./ExtensionIcon";

export interface OwnPageSideProps {
  /** the extension whose page is open */
  openId: string;
}

export const OwnPageSide: FunctionComponent<OwnPageSideProps> = ({ openId }) => (
  <nav>
    <FolderLink class="side-list__item" />
    {sessions.value
      .filter(({ entry }) => entry.places.includes("view"))
      .map(({ entry, host }) => (
        <a
          key={entry.id}
          class={`side-list__item${entry.id === openId ? " on" : ""}`}
          aria-current={entry.id === openId ? "page" : undefined}
          href={ownPageUrl(entry.id)}
        >
          <ExtensionIcon entry={entry} host={host} size={18} />
          <span class="side-list__text">{textIn(entry.name)}</span>
        </a>
      ))}
  </nav>
);

/** back to the folder the page was opened from, by its name */
export const FolderLink: FunctionComponent<{ class: string }> = ({ class: classes }) => {
  const { pathname, segments } = window.CD;
  return (
    <a class={classes} href={pathname}>
      <KitIcon name="folder" />
      <span class="side-list__text">{segments.at(-1) ?? "/"}</span>
    </a>
  );
};

if (import.meta.env.MODE === "development") {
  OwnPageSide.displayName = "OwnPageSide";
  FolderLink.displayName = "FolderLink";
}
