// A button with a picture, over the stage.
import type { FunctionComponent } from "preact";

/** IconButton's props */
export interface IconButtonProps {
  /** what it does, in the visitor's language */
  label: string;
  /** the lines of its picture, on 24 by 24 */
  path: string;
  onPress(): void;
}

/** its label is there for the mouse and for who cannot see it */
export const IconButton: FunctionComponent<IconButtonProps> = ({ label, path, onPress }) => (
  <button type="button" class="icon-button" aria-label={label} title={label} onClick={onPress}>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={path} />
    </svg>
  </button>
);

if (import.meta.env.MODE === "development") {
  IconButton.displayName = "IconButton";
}
