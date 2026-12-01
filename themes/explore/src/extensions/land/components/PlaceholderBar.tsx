// Before a first digest (nothing cached): the blocks as they will be, with bars (.placeholder-bar)
// where its values go, so the page keeps its shape and what arrives fades in over them (land.css,
// A2-n7)
import type { FunctionComponent } from "preact";

/** PlaceholderBar's props */
export interface PlaceholderBarProps {
  /** its width, in % of its box (else the sheet's) */
  width?: number;
  /** a feed line's third bar, which wraps only at some widths (home.css says where) */
  wrap?: "long" | "medium";
}

/** a bar where a value goes before the first digest */
export const PlaceholderBar: FunctionComponent<PlaceholderBarProps> = ({ width, wrap }) => (
  <span
    class={wrap ? `placeholder-bar placeholder-bar--${wrap}` : "placeholder-bar"}
    style={width === undefined ? undefined : `width:${width}%`}
  />
);

if (import.meta.env.MODE === "development") {
  PlaceholderBar.displayName = "PlaceholderBar";
}
