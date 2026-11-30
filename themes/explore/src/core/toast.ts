// The toast: a short status line at the bottom (#toast), also ctx.toast for extensions.
import { $ } from "./dom";

let hideTimer: ReturnType<typeof setTimeout> | number = 0;
/** shows the message for `ms`, replacing any still showing */
export const toast = (message: string, ms = 1800) => {
  const el = $("toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("on");
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => el.classList.remove("on"), ms);
};
