// A list to pick from over the page, in a sheet that is open while lib/sheet-switch says so. Its styles are in
// styles/number-views.css.
import type { ComponentChildren, FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { folded } from "../lib/fold";
import { Icon } from "./Icon";
import { Tearsheet } from "./Tearsheet";

/** PickDialog's props */
export interface PickDialogProps {
  /** what it is, read out */
  label: string;
  isOpen: boolean;
  onClose: () => void;
  /** what the filter finds: "Find an item" */
  find: string;
  /** what is picked already, in the bar; the label without it */
  bar?: ComponentChildren;
  /** the list for what is typed, folded (lib/fold), and what types another word */
  children: (word: string, type: (word: string) => void) => ComponentChildren;
}

/** it starts anew each time it opens */
export const PickDialog: FunctionComponent<PickDialogProps> = (props) => {
  const { label, isOpen, onClose, find, bar, children } = props;
  return (
    <Tearsheet label={label} isOpen={isOpen} onClose={onClose} size="short" bar={bar}>
      <Inside find={find}>{children}</Inside>
    </Tearsheet>
  );
};

if (import.meta.env.MODE === "development") {
  PickDialog.displayName = "PickDialog";
}

/** a phone's keyboard would hide the list it is opened for */
const HAS_KEYBOARD = matchMedia("(pointer: fine)").matches;

function Inside({ find, children }: Pick<PickDialogProps, "find" | "children">) {
  const [filter, setFilter] = useState("");
  return (
    <>
      <label class="view-frame__find pick-dialog__find">
        <Icon name="search" class="sm" />
        <input
          type="search"
          autocapitalize="off"
          autocorrect="off"
          value={filter}
          placeholder={find}
          aria-label={find}
          autofocus={HAS_KEYBOARD}
          onInput={(e) => setFilter(e.currentTarget.value)}
        />
      </label>
      {children(folded(filter.trim()), setFilter)}
    </>
  );
}
