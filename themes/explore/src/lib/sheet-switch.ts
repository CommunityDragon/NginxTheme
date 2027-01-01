// Opens and closes a sheet (components/Tearsheet) that is no page of a view: the filters, the versions, the tools.
// It is an entry of the browser's history, so that Back closes it too.
import { type ReadonlySignal, signal } from "@preact/signals";
import { isLowering } from "./sheet-motion";
import { slideTo } from "./view-pages";

/** the sheets that are open in an entry of the history, one over the other */
const openHere = (): string[] => window.history.state?.sheets ?? [];

export interface SheetSwitch {
  isOpen: ReadonlySignal<boolean>;
  open: () => void;
  close: () => void;
}

/** `name` is its own among the sheets of a page. `keepAddress` writes the page's address once more when it closes,
 *  for a sheet in which that changed: the entry under it has the one from before */
export function createSheetSwitch(
  name: string,
  ended: AbortSignal,
  keepAddress?: () => void,
): SheetSwitch {
  const isOpen = signal(openHere().includes(name));

  window.addEventListener(
    "popstate",
    (event) => {
      const isWanted = openHere().includes(name);
      if (isWanted === isOpen.peek()) {
        return;
      }
      const change = () => {
        isOpen.value = isWanted;
      };
      if (!isWanted) {
        keepAddress?.();
      }
      if (event.hasUAVisualTransition) {
        // a swipe back on a phone has moved the page already
        change();
      } else {
        slideTo(isWanted ? "up" : "down", change);
      }
    },
    // before the view reads the address
    { signal: ended, capture: true },
  );

  return {
    isOpen,
    open() {
      const { history } = window;
      history.pushState({ ...history.state, sheets: [...openHere(), name] }, "");
      slideTo("up", () => {
        isOpen.value = true;
      });
    },
    close() {
      if (isOpen.peek() && !isLowering()) {
        window.history.back();
      }
    },
  };
}
