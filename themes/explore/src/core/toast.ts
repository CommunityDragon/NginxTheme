// The toast: a short status line at the bottom (#toast), also ctx.toast for extensions.
import { $ } from "./dom";

let hideTimer: ReturnType<typeof setTimeout> | number = 0;

/** shows the message for `ms`, replacing any still showing */
export const toast = (message: string, ms = 1800) => {
  const element = $("toast");
  if (!element) {
    return;
  }
  element.textContent = message;
  element.classList.add("on");
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => element.classList.remove("on"), ms);
};
