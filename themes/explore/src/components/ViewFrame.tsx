// What a game-data view has over itself: a line about it, and its tools on the right.
import type { ComponentChildren, FunctionComponent } from "preact";

/** ViewFrame's props */
export interface ViewFrameProps {
  subtitle?: ComponentChildren;
  tools?: ComponentChildren;
  /** the view, under them */
  children: ComponentChildren;
}

export const ViewFrame: FunctionComponent<ViewFrameProps> = ({ subtitle, tools, children }) => (
  <>
    <div class="view-frame__header">
      <span class="view-frame__subtitle">{subtitle}</span>
      {tools && <div class="view-frame__tools">{tools}</div>}
    </div>
    {children}
  </>
);

if (import.meta.env.MODE === "development") {
  ViewFrame.displayName = "ViewFrame";
}
