// The copy button beside a URL in the panel.
import type { FunctionComponent } from "preact";
import { t } from "../../../core/i18n";
import { PanelIcon } from "./PanelIcon";

/** CopyButton's props */
export interface CopyButtonProps {
  /** the text a click copies (data-cp, handled in state/clicks.ts) */
  url: string;
}

/** the copy icon button beside a URL */
export const CopyButton: FunctionComponent<CopyButtonProps> = ({ url }) => (
  <button
    type="button"
    class="iconbtn"
    data-cp={url}
    aria-label={t("list.copy")}
    title={t("list.copy")}
  >
    <PanelIcon name="copy" />
  </button>
);

if (import.meta.env.MODE === "development") {
  CopyButton.displayName = "CopyButton";
}
