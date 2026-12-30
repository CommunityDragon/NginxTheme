// Why there is nothing to see on a stage.
import type { ComponentChildren, FunctionComponent } from "preact";

/** StageMessage's props */
export interface StageMessageProps {
  text: string;
  /** something went wrong, which is said at once */
  isAlert?: boolean;
  /** what to do about it */
  children?: ComponentChildren;
}

/** over the whole stage */
export const StageMessage: FunctionComponent<StageMessageProps> = ({ text, isAlert, children }) => (
  <div class="map-stage__message" role={isAlert ? "alert" : "status"}>
    <p>{text}</p>
    {children}
  </div>
);

if (import.meta.env.MODE === "development") {
  StageMessage.displayName = "StageMessage";
}
