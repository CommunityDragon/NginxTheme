// The toast: a short status line at the bottom (#toast), also ext.toast for extensions. It is a popover, so that it
// shows over an open sheet (components/Tearsheet) too.
import { $ } from "./dom";

let hideTimer: ReturnType<typeof setTimeout> | number = 0;

/** shows the message for `ms`, replacing any still showing */
export const toast = (message: string, ms = 1800) => {
  const element = $("toast");
  if (!element) {
    return;
  }
  element.textContent = message;
  // the last one that is shown is over the others
  element.hidePopover?.();
  element.showPopover?.();
  element.classList.add("on");
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => element.classList.remove("on"), ms);
};
