// The way from file names to what is in the files: the same text, searched inside them.
import type { FunctionComponent } from "preact";
import type { PaletteState } from "../state/use-palette";

/** InsideLink's props */
export interface InsideLinkProps {
  /** the palette's state and handlers (../../state/use-palette.ts) */
  palette: PaletteState;
  /** its classes: where it stands */
  class: string;
}

/** a link to the search inside files, nothing where it cannot search */
export const InsideLink: FunctionComponent<InsideLinkProps> = ({ palette, class: classes }) =>
  palette.insideUrl ? (
    <a class={classes} href={palette.insideUrl}>
      {palette.tr("tools.inside")}
    </a>
  ) : null;

if (import.meta.env.MODE === "development") {
  InsideLink.displayName = "InsideLink";
}
