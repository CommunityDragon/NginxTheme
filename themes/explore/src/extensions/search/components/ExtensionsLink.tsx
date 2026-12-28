// Someone who types "extensions" looks for the Extensions page, not for a file of that name: a line
// above the results leads there.
import type { FunctionComponent } from "preact";
import { extensionsUrl } from "../../../lib/extensions-url";
import type { PaletteState } from "../state/use-palette";

/** ExtensionsLink's props */
export interface ExtensionsLinkProps {
  /** the palette's state and handlers (../../state/use-palette.ts) */
  palette: PaletteState;
}

/** letters typed before the line shows */
const ENOUGH = 3;

/** a link to the Extensions page while the text is the start of its name */
export const ExtensionsLink: FunctionComponent<ExtensionsLinkProps> = ({ palette }) => {
  const typed = palette.query.trim().toLowerCase();
  const title = palette.tr("tools.extensions");
  const names = [title.toLowerCase(), "extensions"];
  const isMeant = typed.length >= Math.min(ENOUGH, title.length);
  const url = extensionsUrl();
  return url && isMeant && names.some((name) => name.startsWith(typed)) ? (
    <a class="search-page-link" href={url}>
      <b>{title}</b>
      <span>{palette.tr("settings.moreExtensionsDesc")}</span>
    </a>
  ) : null;
};

if (import.meta.env.MODE === "development") {
  ExtensionsLink.displayName = "ExtensionsLink";
}
