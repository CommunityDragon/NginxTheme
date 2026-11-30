// The shared popup under the nav: the three panels (#gpop, #ppop, #lpop) move into it, each with
// its trigger, and leave the native popover behind.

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

/** builds the shared popup and moves the panels into it; pj is the Projects (phone menu) button */
export function sharedPopup(
  nav: HTMLElement,
  pj: HTMLElement | null,
  phone: MediaQueryList,
): Popup {
  const d = document;
  const positioner = d.createElement("div");
  positioner.className = "nav-menu";
  positioner.hidden = true;
  const popup = d.createElement("div");
  popup.className = "nav-menu__popup glass";
  positioner.append(popup);
  d.body.append(positioner);

  const triggers: HTMLElement[] = [];
  const panels: HTMLElement[] = [];
  let reopen = -1;
  for (const id of ["gpop", "ppop", "lpop"]) {
    const p = d.getElementById(id);
    const b = nav.querySelector<HTMLElement>(`[popovertarget="${id}"]`);
    if (!p || !b) continue;
    // the native popover is open (it was used before this extension was on): reopen it here
    if (p.matches(":popover-open")) {
      p.hidePopover();
      if (!(b === pj && phone.matches)) reopen = triggers.length;
    }
    p.removeAttribute("popover");
    // and drop the fixed-popover geometry core placed it with then (main.ts), or the panel keeps
    // that left/top inside the shared popup
    p.removeAttribute("style");
    p.classList.remove("glass", "up");
    p.hidden = true;
    popup.append(p);
    b.removeAttribute("popovertarget");
    b.setAttribute("aria-expanded", "false");
    b.setAttribute("aria-controls", id);
    triggers.push(b);
    panels.push(p);
  }
  return { positioner, popup, triggers, panels, reopen };
}

/** the current game, as raw marks it (main.css also highlights it from g-<game> on <html>) */
export function markCurrentGame() {
  const CD = window.CD;
  if (CD?.pageType !== "home")
    for (const a of document.querySelectorAll<HTMLElement>("#gpop a[data-g]"))
      a.classList.toggle("on", a.dataset.g === CD?.game);
}
