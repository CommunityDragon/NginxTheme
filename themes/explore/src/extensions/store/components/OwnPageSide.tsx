// The side column beside an added extension's own page: the pages that the others have for the folder.
import type { FunctionComponent } from "preact";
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

if (import.meta.env.MODE === "development") {
  OwnPageSide.displayName = "OwnPageSide";
}
