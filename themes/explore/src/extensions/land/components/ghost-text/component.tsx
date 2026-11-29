// Words drawn as a bar their size while what they stand for still loads, so the line already wraps
// as the real one will
import type { ComponentChildren, FunctionComponent } from "preact";

export interface Props {
  /** the words it stands for */
  children: ComponentChildren;
}

export const GhostText: FunctionComponent<Props> = ({ children }) => (
  <span class="ghost-text" aria-hidden="true">
    {children}
  </span>
);

if (import.meta.env.MODE === "development") GhostText.displayName = "GhostText";
