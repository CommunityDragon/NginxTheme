// The shared popup under the nav (an overlay box): the three panels (#gpop, #ppop, #lpop) move
// into it (ctx.move), each with its trigger, and leave the native popover behind.
import type { Ctx } from "../../../core/ext/api";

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
  { mount, move }: Pick<Ctx, "mount" | "move">,
  nav: HTMLElement,
  menuButton: HTMLElement | null,
  phone: MediaQueryList,
): Popup {
  const doc = document;
  const positioner = mount("overlay", { class: "nav-menu" });
  positioner.hidden = true;
  const popup = doc.createElement("div");
  popup.className = "nav-menu__popup glass";
  positioner.append(popup);

  const triggers: HTMLElement[] = [];
  const panels: HTMLElement[] = [];
  let reopen = -1;
  for (const id of ["gpop", "ppop", "lpop"]) {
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
    panel.removeAttribute("popover");
    // and drop the fixed-popover geometry core placed it with then (main.ts), or the panel keeps
    // that left/top inside the shared popup
    panel.removeAttribute("style");
    panel.classList.remove("glass", "up");
    panel.hidden = true;
    move(panel, popup);
    trigger.removeAttribute("popovertarget");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", id);
    triggers.push(trigger);
    panels.push(panel);
  }
  return { positioner, popup, triggers, panels, reopen };
}

/** the current game, as raw marks it (main.css also highlights it from g-<game> on <html>) */
export function markCurrentGame() {
  const CD = window.CD;
  if (CD?.pageType !== "home") {
    for (const link of document.querySelectorAll<HTMLElement>("#gpop a[data-g]")) {
      link.classList.toggle("on", link.dataset.g === CD?.game);
    }
  }
}
