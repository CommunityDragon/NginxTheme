// The shared popup under the nav (an overlay box): the panels (#gpop, #tpop, #ppop, #lpop) move
// into it (ext.page.move), each with its trigger, and leave the native popover behind.
import type { PageExt } from "../../../api";
import { onAbort, restoreAttributes } from "./restore";

/** the shared popup and the panels in it */
export interface Popup {
  /** the positioner, fixed under the trigger (.nav-menu) */
  positioner: HTMLElement;
  /** the box that scales in and morphs between panels (.nav-menu__popup) */
  popup: HTMLElement;
  /** the triggers, in bar order */
  triggers: HTMLElement[];
  /** their panels, in the same order */
  panels: HTMLElement[];
  /** the panel to reopen here: its native popover was open before this ran; -1 for none */
  reopen: number;
}

/** builds the shared popup and moves the panels into it; menuButton is the Projects (phone menu)
 *  button */
export function sharedPopup(
  { page, signal }: Pick<PageExt, "page" | "signal">,
  nav: HTMLElement,
  menuButton: HTMLElement | null,
  phone: MediaQueryList,
): Popup {
  const doc = document;
  const positioner = page.mount("overlay", { class: "nav-menu" });
  positioner.hidden = true;
  const popup = doc.createElement("div");
  popup.className = "nav-menu__popup glass";
  positioner.append(popup);

  const triggers: HTMLElement[] = [];
  const panels: HTMLElement[] = [];
  let reopen = -1;
  for (const id of ["gpop", "tpop", "ppop", "lpop"]) {
    const panel = doc.getElementById(id);
    const trigger = nav.querySelector<HTMLElement>(`[popovertarget="${id}"]`);
    if (!panel || !trigger) {
      continue;
    }
    // the native popover is open (it was used before this extension was on): reopen it here
    if (panel.matches(":popover-open")) {
      panel.hidePopover();
      if (!(trigger === menuButton && phone.matches)) {
        reopen = triggers.length;
      }
    }
    // turned off: the panel is a native popover again, as core's markup had it, and its trigger
    // opens it
    restoreAttributes(signal, panel, ["popover", "style", "class", "hidden"]);
    restoreAttributes(signal, trigger, ["popovertarget", "aria-expanded", "aria-controls"]);
    panel.removeAttribute("popover");
    // and drop the fixed-popover geometry core placed it with then (main.ts), or the panel keeps
    // that left/top inside the shared popup
    panel.removeAttribute("style");
    panel.classList.remove("glass", "up");
    panel.hidden = true;
    page.move(panel, popup);
    trigger.removeAttribute("popovertarget");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", id);
    triggers.push(trigger);
    panels.push(panel);
  }
  return { positioner, popup, triggers, panels, reopen };
}

/** the current game, as raw marks it (main.css also highlights it from g-<game> on <html>) */
export function markCurrentGame(signal: AbortSignal) {
  const CD = window.CD;
  if (CD?.pageType !== "home") {
    const links = [...document.querySelectorAll<HTMLElement>("#gpop a[data-g]")];
    const wasOn = links.map((link) => link.classList.contains("on"));
    for (const link of links) {
      link.classList.toggle("on", link.dataset.g === CD?.game);
    }
    onAbort(signal, () => {
      for (const [index, link] of links.entries()) {
        link.classList.toggle("on", wasOn[index]);
      }
    });
  }
}
