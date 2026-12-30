// How far the map on its way is.
import type { FunctionComponent } from "preact";

/** LoadingBar's props */
export interface LoadingBarProps {
  isLoading: boolean;
  percent: number;
  text: string;
}

/** has its place on the stage from the start */
export const LoadingBar: FunctionComponent<LoadingBarProps> = ({ isLoading, percent, text }) => (
  <div class={`map-stage__loading${isLoading ? " is-loading" : ""}`} aria-hidden={!isLoading}>
    <span class="num">{text}</span>
    <progress max={100} value={percent} aria-label={text} />
  </div>
);

if (import.meta.env.MODE === "development") {
  LoadingBar.displayName = "LoadingBar";
}
