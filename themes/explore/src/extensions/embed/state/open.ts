// Whether the sheet is open. The 3D view under it draws nothing for as long as it is.
import { effect } from "@preact/signals";
import { createSheetSwitch, forgetSheet } from "../../../lib/sheet-switch";
import { holdFrames } from "../../../lib/viewer/frames";

export function createEmbedSheet(ended: AbortSignal) {
  forgetSheet("embed");
  const sheet = createSheetSwitch("embed", ended);
  const stopHolding = effect(() => holdFrames(sheet.isOpen.value));
  const letGo = () => {
    stopHolding();
    holdFrames(false);
  };
  ended.addEventListener("abort", letGo, { once: true });
  return sheet;
}
