// What stands in the place of a list when the filters leave nothing of it. Its styles are in
// styles/list-views.css.
import type { FunctionComponent } from "preact";

/** NoMatch's props */
export interface NoMatchProps {
  text: string;
  /** what the button says */
  clear: string;
  onClear: () => void;
}

/** with the way back to the whole list */
export const NoMatch: FunctionComponent<NoMatchProps> = ({ text, clear, onClear }) => (
  <div class="list-none" role="status">
    <p>{text}</p>
    <button type="button" class="btn" onClick={onClear}>
      {clear}
    </button>
  </div>
);

if (import.meta.env.MODE === "development") {
  NoMatch.displayName = "NoMatch";
}
