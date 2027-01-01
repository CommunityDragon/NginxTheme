// The sheet with the lists of a map viewer: its maps, and the places on the one that shows.
import { createSheetSwitch } from "../../../lib/sheet-switch.ts";

/** What is picked in it happens once it is closed: it has an entry of the browser's history, and a map or a walk may
 *  get one of its own */
export function createListSheet(ended: AbortSignal) {
  let isClosing = false;
  let picked: (() => void) | undefined;

  const sheet = createSheetSwitch("maps", ended, () => {
    isClosing = true;
    setTimeout(() => {
      isClosing = false;
      const run = picked;
      picked = undefined;
      run?.();
    });
  });

  return {
    ...sheet,
    /** the way back from it is none of the map's */
    isClosing: () => isClosing,
    /** closes it, and then does what was picked */
    leaveFor(run: () => void) {
      if (sheet.isOpen.peek()) {
        picked = run;
        sheet.close();
      } else {
        run();
      }
    },
  };
}

export type ListSheet = ReturnType<typeof createListSheet>;
