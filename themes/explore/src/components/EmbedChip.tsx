// The way from a 3D view to the line of HTML that shows it on another page (extensions/embed).
import type { FunctionComponent } from "preact";
import { t } from "../api";

/** EmbedChip's props */
export interface EmbedChipProps {
  /** what shows: "K/DA ALL OUT Ahri" */
  name: string;
}

/** nothing for who has turned that extension off */
export const EmbedChip: FunctionComponent<EmbedChipProps> = ({ name }) =>
  window.CD.disabledExtensions.embed ? null : (
    <button type="button" class="chip" aria-haspopup="dialog" data-embed={name}>
      {t("tools.embed")}
    </button>
  );

if (import.meta.env.MODE === "development") {
  EmbedChip.displayName = "EmbedChip";
}
