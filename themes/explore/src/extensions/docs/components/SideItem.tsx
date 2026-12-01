// One entry of the docs' side index.
import type { FunctionComponent } from "preact";
import { EXTERNAL } from "../state/links";

/** SideItem's props */
export interface SideItemProps {
  /** the entry's text */
  label: string;
  /** where it links; without one it is plain text (a page not written yet) */
  href?: string;
  /** open the link in a new tab */
  external?: boolean;
}

/** an entry of the side index (the shell's .side-list__item) */
export const SideItem: FunctionComponent<SideItemProps> = ({ label, href, external }) =>
  href ? (
    <a class="side-list__item" href={href} {...(external ? EXTERNAL : undefined)}>
      <span class="side-list__text">{label}</span>
    </a>
  ) : (
    <span class="side-list__item">
      <span class="side-list__text">{label}</span>
    </span>
  );

if (import.meta.env.MODE === "development") {
  SideItem.displayName = "SideItem";
}
