// What stands in the place of a list when the filters leave nothing of it. Its styles are in
// styles/number-views.css.
import type { FunctionComponent } from "preact";
import { NearestName } from "./NearestName";

/** NoMatch's props */
export interface NoMatchProps {
  text: string;
  /** a name that is nearly what was typed, "" for none */
  nearest?: string;
  onNearest?: (name: string) => void;
  /** what the button says that takes the filters away */
  clear?: string;
  onClear?: () => void;
}

/** with the name that was probably meant, and the way back to the whole list */
export const NoMatch: FunctionComponent<NoMatchProps> = (props) => {
  const { text, nearest, onNearest, clear, onClear } = props;
  return (
    <div class="list-none" role="status">
      <p>{text}</p>
      <div class="list-none__ways">
        {onNearest && <NearestName name={nearest} onPick={onNearest} class="btn primary" />}
        {onClear && (
          <button type="button" class="btn" onClick={onClear}>
            {clear}
          </button>
        )}
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  NoMatch.displayName = "NoMatch";
}
