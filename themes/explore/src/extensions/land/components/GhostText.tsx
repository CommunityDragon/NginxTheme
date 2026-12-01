// Words drawn as a bar their size while what they stand for still loads, so the line already wraps
// as the real one will
import type { ComponentChildren, FunctionComponent } from "preact";

/** GhostText's props */
export interface GhostTextProps {
  /** the words it stands for */
  children: ComponentChildren;
}

/** words drawn as a bar their size while they load */
export const GhostText: FunctionComponent<GhostTextProps> = ({ children }) => (
  <span class="ghost-text" aria-hidden="true">
    {children}
  </span>
);

if (import.meta.env.MODE === "development") {
  GhostText.displayName = "GhostText";
}
