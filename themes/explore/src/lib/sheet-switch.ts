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

/** for a sheet whose code comes with the first press: a page that was loaded anew with it open starts without it */
export function forgetSheet(name: string) {
  const { history } = window;
  if (openHere().includes(name)) {
    const sheets = openHere().filter((one) => one !== name);
    history.replaceState({ ...history.state, sheets }, "");
  }
}

/** the entry of a sheet that opens now. The phone's menu (src/extensions/navmenu), when that was pressed in it,
 *  leaves its own to it */
function takeEntry(name: string) {
  const { history } = window;
  const { mm: isFromMenu, ...state } = history.state ?? {};
  const entry = { ...state, sheets: [...openHere(), name] };
  if (isFromMenu) {
    history.replaceState(entry, "");
  } else {
    history.pushState(entry, "");
  }
}

/** `name` is its own among the sheets of a page. `keepAddress` writes the page's address once more when it closes,
 *  for a sheet in which that changed: the entry under it has the one from before. Without it the page under the sheet
 *  hears nothing of the two entries, whose address is the same */
export function createSheetSwitch(
  name: string,
  ended: AbortSignal,
  keepAddress?: () => void,
): SheetSwitch {
  const isOpen = signal(openHere().includes(name));
  /** the address it was opened at */
  let openedAt = location.href;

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
      if (!keepAddress && location.href === openedAt) {
        event.stopImmediatePropagation();
      }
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
      if (isOpen.peek() || openHere().includes(name)) {
        return;
      }
      openedAt = location.href;
      takeEntry(name);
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
