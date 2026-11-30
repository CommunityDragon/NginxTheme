// The desktop popup's motion: opening scales it in from the trigger; moving to another trigger
// slides its width, height and position over, while the old panel slides out one way and the new
// one in from the other, by trigger order.
import type { Popup } from "./popup";

const OPEN_DELAY = 50;
const CLOSE_DELAY = 50;
const TRANSITION_MS = 350; // the CSS transition, also how long an old panel stays for its exit
const CLOSE_FADE_MS = 150;

/** the desktop panel: which one is open, and the moves */
export interface Panel {
  /** the open panel's index, -1 for none */
  readonly current: number;
  show(i: number): void;
  /** focus: back onto its trigger */
  hide(focus?: boolean): void;
  /** hide after the close delay (the pointer left) */
  later(): void;
  /** run the callback after the open delay (the pointer arrived) */
  soon(callback: () => void): void;
  /** drop a pending open or close */
  cancel(): void;
  /** drop a pending close or hide: the pointer is over the popup */
  keep(): void;
  /** the open panel's links */
  links(): HTMLElement[];
}

/** the desktop panel's motion over the shared popup */
export function desktopPanel({ positioner, popup, triggers, panels }: Popup): Panel {
  let current = -1;
  let openTimer = 0;
  let closeTimer = 0;
  let hideTimer = 0;
  const leaving = new Map<HTMLElement, number>();
  const reflow = () => popup.offsetWidth;

  const place = (i: number) => {
    const rect = triggers[i].getBoundingClientRect();
    const panel = panels[i];
    const w = panel.offsetWidth;
    const left = Math.max(8, Math.min(rect.left, innerWidth - w - 8));
    positioner.style.top = `${rect.bottom + 8}px`;
    positioner.style.left = `${left}px`;
    popup.style.width = `${w}px`;
    popup.style.height = `${panel.offsetHeight}px`;
    popup.style.transformOrigin = `${rect.left + rect.width / 2 - left}px 0`;
  };

  const show = (i: number) => {
    clearTimeout(closeTimer);
    clearTimeout(hideTimer);
    if (i === current) return;
    const panel = panels[i];
    const timer = leaving.get(panel);
    if (timer) {
      clearTimeout(timer);
      leaving.delete(panel);
    }
    panel.classList.remove("is-leaving");
    panel.hidden = false;
    if (current < 0 || positioner.hidden || popup.classList.contains("is-closing")) {
      // fresh open: jump into place, then scale in
      for (const other of panels) if (other !== panel) other.hidden = true;
      positioner.hidden = false;
      positioner.classList.add("is-instant");
      popup.classList.remove("is-closing");
      popup.classList.add("is-opening");
      panel.classList.remove("is-entering");
      place(i);
      reflow();
      positioner.classList.remove("is-instant");
      popup.classList.remove("is-opening");
    } else {
      // switch: old panel out one way, new one in from the other, popup morphs between them
      const old = panels[current];
      const forward = i > current;
      panel.style.setProperty("--nav-menu-slide", forward ? "50%" : "-50%");
      old.style.setProperty("--nav-menu-slide", forward ? "-50%" : "50%");
      panel.classList.add("is-entering");
      reflow();
      place(i);
      panel.classList.remove("is-entering");
      old.classList.add("is-leaving");
      leaving.set(
        old,
        window.setTimeout(() => {
          leaving.delete(old);
          old.classList.remove("is-leaving");
          if (panels[current] !== old) old.hidden = true;
        }, TRANSITION_MS),
      );
      triggers[current].setAttribute("aria-expanded", "false");
    }
    current = i;
    triggers[i].setAttribute("aria-expanded", "true");
  };

  const hide = (focus?: boolean) => {
    clearTimeout(openTimer);
    clearTimeout(closeTimer);
    if (current < 0) return;
    const trigger = triggers[current];
    trigger.setAttribute("aria-expanded", "false");
    if (focus) trigger.focus();
    current = -1;
    popup.classList.add("is-closing");
    hideTimer = window.setTimeout(() => {
      positioner.hidden = true;
      popup.classList.remove("is-closing");
      for (const panel of panels) panel.hidden = true;
    }, CLOSE_FADE_MS);
  };

  const later = () => {
    clearTimeout(openTimer);
    clearTimeout(closeTimer);
    closeTimer = window.setTimeout(() => hide(), CLOSE_DELAY);
  };

  return {
    get current() {
      return current;
    },
    show,
    hide,
    later,
    soon: (callback) => {
      openTimer = window.setTimeout(callback, OPEN_DELAY);
    },
    cancel: () => {
      clearTimeout(closeTimer);
      clearTimeout(openTimer);
    },
    keep: () => {
      clearTimeout(closeTimer);
      clearTimeout(hideTimer);
    },
    links: () => (current < 0 ? [] : [...panels[current].querySelectorAll<HTMLElement>("a[href]")]),
  };
}
