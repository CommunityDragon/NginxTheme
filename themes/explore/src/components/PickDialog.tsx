// A list to pick from over the page: a dialog, on a phone a sheet from below. The view gives it an entry
// of the browser's history when it opens, so that Back closes it too. Its styles are in
// styles/number-views.css.
import type { ComponentChildren, FunctionComponent } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { folded } from "../lib/fold";
import { Icon } from "./Icon";

/** PickDialog's props */
export interface PickDialogProps {
  /** what it is, read out */
  label: string;
  isOpen: boolean;
  onClose: () => void;
  /** what the filter finds: "Find an item" */
  find: string;
  /** beside each other over the filter */
  header: ComponentChildren;
  /** the list for what is typed, folded (lib/fold), and what types another word */
  children: (word: string, type: (word: string) => void) => ComponentChildren;
}

/** Escape and a press beside it close it */
export const PickDialog: FunctionComponent<PickDialogProps> = (props) => {
  const { label, isOpen, onClose } = props;
  const dialog = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    if (isOpen) {
      dialog.current?.showModal();
    } else {
      dialog.current?.close();
    }
  }, [isOpen]);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: a press beside the dialog; Esc and a button in it close it for keyboards
    <dialog
      ref={dialog}
      class="pick-dialog glass"
      aria-label={label}
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && onClose()}
    >
      {isOpen && <Inside {...props} />}
    </dialog>
  );
};

if (import.meta.env.MODE === "development") {
  PickDialog.displayName = "PickDialog";
}

/** a phone's keyboard would hide the list it is opened for */
const HAS_KEYBOARD = matchMedia("(pointer: fine)").matches;

/** starts anew each time it opens */
function Inside({ find, header, children }: PickDialogProps) {
  const [filter, setFilter] = useState("");
  return (
    <div class="pick-dialog__inside">
      <div class="pick-dialog__header">{header}</div>
      <label class="view-frame__find">
        <Icon name="search" class="sm" />
        <input
          type="search"
          value={filter}
          placeholder={find}
          aria-label={find}
          autofocus={HAS_KEYBOARD}
          onInput={(e) => setFilter(e.currentTarget.value)}
        />
      </label>
      <div class="pick-dialog__list">{children(folded(filter.trim()), setFilter)}</div>
    </div>
  );
}
