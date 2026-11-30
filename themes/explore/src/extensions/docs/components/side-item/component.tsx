// One entry of the docs' side index.
import type { FunctionComponent } from "preact";
import { EXTERNAL } from "../../state/links";

/** SideItem's props */
export interface Props {
  /** the entry's text */
  label: string;
  /** where it links; without one it is plain text (a page not written yet) */
  href?: string;
  /** open the link in a new tab */
  external?: boolean;
}

/** an entry of the side index (the shell's .si) */
export const SideItem: FunctionComponent<Props> = ({ label, href, external }) =>
  href ? (
    <a class="si" href={href} {...(external ? EXTERNAL : undefined)}>
      <span class="t">{label}</span>
    </a>
  ) : (
    <span class="si">
      <span class="t">{label}</span>
    </span>
  );
if (import.meta.env.MODE === "development") SideItem.displayName = "SideItem";
