// Opening and closing the sheet. It is an entry of the browser's history, so that Back closes it, and the 3D view
// under it draws nothing for as long as it is open.
import type { Signal } from "@preact/signals";
import { holdFrames } from "../../../lib/viewer/frames";

export function connectSheet(shown: Signal<string | undefined>, ended: AbortSignal) {
  const { history } = window;

  function put(name: string | undefined) {
    shown.value = name;
    holdFrames(name !== undefined);
  }

  // before the view hears of it, whose address has not changed
  window.addEventListener(
    "popstate",
    (e) => {
      if (shown.peek() !== undefined) {
        e.stopImmediatePropagation();
        put(undefined);
      }
    },
    { capture: true, signal: ended },
  );
  ended.addEventListener("abort", () => put(undefined), { once: true });

  return {
    open(name: string) {
      if (shown.peek() === undefined) {
        history.pushState(history.state, "");
        put(name);
      }
    },
    close() {
      if (shown.peek() !== undefined) {
        history.back();
      }
    },
  };
}
