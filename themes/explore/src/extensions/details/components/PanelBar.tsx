// The panel's bar: its title and buttons.
import type { FunctionComponent } from "preact";
import { t } from "../../../core/i18n";
import { PanelIcon } from "./PanelIcon";

/** PanelBar's props */
export interface PanelBarProps {
  /** "This folder" or "File", in the UI language */
  title: string;
  /** the pathname the pin button pins (folders end in "/") */
  pinPath: string;
  /** whether that pathname is pinned now */
  pinned: boolean;
  /** a file's raw URL, for the button that opens it in a new tab */
  open?: string;
}

/** the panel's bar: title, pin (and open) buttons, close; state/clicks.ts handles the clicks */
export const PanelBar: FunctionComponent<PanelBarProps> = ({ title, pinPath, pinned, open }) => (
  <>
    <span class="details-bar__title">{title}</span>
    <button
      type="button"
      class={pinned ? "iconbtn details-bar__pin is-on" : "iconbtn details-bar__pin"}
      data-pin={pinPath}
      aria-label={t("details.pin")}
      title={t("details.pin")}
    >
      <PanelIcon name="star" />
    </button>
    {open ? (
      <a
        class="iconbtn"
        href={open}
        target="_blank"
        rel="noopener"
        aria-label={t("details.open")}
        title={t("details.open")}
      >
        <PanelIcon name="ext" />
      </a>
    ) : null}
    <button
      type="button"
      class="iconbtn"
      data-x=""
      aria-label={t("details.close")}
      title={t("details.close")}
    >
      <PanelIcon name="x" small={false} />
    </button>
  </>
);

if (import.meta.env.MODE === "development") {
  PanelBar.displayName = "PanelBar";
}
