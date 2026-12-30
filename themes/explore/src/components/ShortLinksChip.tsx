// The way from the page of a thing to its short links (extensions/cdn).
import type { FunctionComponent } from "preact";
import { t } from "../api";
import { hasShortLinks, shortLinksUrl } from "../lib/short-links-url";

/** ShortLinksChip's props */
export interface ShortLinksChipProps {
  /** "val/latest" */
  version: string;
  /** as the links call it: "agent"; none for a kind without links */
  kind: string | undefined;
  /** the thing's */
  id: string;
}

/** nothing for what has no short links */
export const ShortLinksChip: FunctionComponent<ShortLinksChipProps> = ({ version, kind, id }) =>
  kind && id && hasShortLinks(version) ? (
    <a class="chip" href={shortLinksUrl(version, kind, id)}>
      {t("tools.cdn")}
    </a>
  ) : null;

if (import.meta.env.MODE === "development") {
  ShortLinksChip.displayName = "ShortLinksChip";
}
