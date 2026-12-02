// The desktop popup's motion: opening scales it in from the trigger; moving to another trigger
// slides its width, height and position over, while the old panel slides out one way and the new
// one in from the other, by trigger order.
import type { Popup } from "./popup";

const OPEN_DELAY = 50;
const CLOSE_DELAY = 50;
const TRANSITION_MS = 350; // the CSS transition, also how long an old panel stays for its exit
const CLOSE_FADE_MS = 150;
/** the popup's least distance from the window's edges */
const WINDOW_MARGIN = 8;
/** between the trigger's bottom and the popup */
const TRIGGER_GAP = 8;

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
  /** drops every pending timer (the extension turns off) */
  dispose(): void;
}

/** the desktop panel's motion over the shared popup */
export function desktopPanel(shared: Popup): Panel {
  const { positioner, popup, triggers, panels } = shared;
  let current = -1;
  let openTimer = 0;
  let closeTimer = 0;
  let hideTimer = 0;
  // old panels still sliding out, each with the timer that hides it after
  const leaving = new Map<HTMLElement, number>();

  function show(i: number) {
    clearTimeout(closeTimer);
    clearTimeout(hideTimer);
    if (i === current) {
      return;
    }
    revealPanel(panels[i], leaving);
    const isClosed = current < 0 || positioner.hidden || popup.classList.contains("is-closing");
    if (isClosed) {
      openFresh(shared, i);
    } else {
      slideIn(shared, current, i);
      slideOut(panels[current]);
      triggers[current].setAttribute("aria-expanded", "false");
    }
    current = i;
    triggers[i].setAttribute("aria-expanded", "true");
  }

  // the old panel slides out, then hides, unless it is the open one again by then
  function slideOut(old: HTMLElement) {
    old.classList.add("is-leaving");
    const timer = window.setTimeout(() => {
      leaving.delete(old);
      old.classList.remove("is-leaving");
      if (panels[current] !== old) {
        old.hidden = true;
      }
    }, TRANSITION_MS);
    leaving.set(old, timer);
  }

  function hide(focus?: boolean) {
    clearTimeout(openTimer);
    clearTimeout(closeTimer);
    if (current < 0) {
      return;
    }
    const trigger = triggers[current];
    trigger.setAttribute("aria-expanded", "false");
    if (focus) {
      trigger.focus();
    }
    current = -1;
    popup.classList.add("is-closing");
    hideTimer = window.setTimeout(() => hideAll(shared), CLOSE_FADE_MS);
  }

  function later() {
    clearTimeout(openTimer);
    clearTimeout(closeTimer);
    closeTimer = window.setTimeout(() => hide(), CLOSE_DELAY);
  }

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
    dispose: () => {
      clearTimeout(openTimer);
      clearTimeout(closeTimer);
      clearTimeout(hideTimer);
      for (const timer of leaving.values()) {
        clearTimeout(timer);
      }
      leaving.clear();
    },
  };
}

/** the panel shown, and back from sliding out if it was */
function revealPanel(panel: HTMLElement, leaving: Map<HTMLElement, number>) {
  const timer = leaving.get(panel);
  if (timer) {
    clearTimeout(timer);
    leaving.delete(panel);
  }
  panel.classList.remove("is-leaving");
  panel.hidden = false;
}

/** a fresh open: the popup jumps into place under trigger i, then scales in */
function openFresh(shared: Popup, i: number) {
  const { positioner, popup, panels } = shared;
  const panel = panels[i];
  for (const other of panels) {
    if (other !== panel) {
      other.hidden = true;
    }
  }
  positioner.hidden = false;
  positioner.classList.add("is-instant");
  popup.classList.remove("is-closing");
  popup.classList.add("is-opening");
  panel.classList.remove("is-entering");
  place(shared, i);
  reflow(popup);
  positioner.classList.remove("is-instant");
  popup.classList.remove("is-opening");
}

/** a switch: the new panel slides in from the side of its trigger, the popup morphs over to it */
function slideIn(shared: Popup, from: number, to: number) {
  const panel = shared.panels[to];
  const forward = to > from;
  panel.style.setProperty("--nav-menu-slide", forward ? "50%" : "-50%");
  shared.panels[from].style.setProperty("--nav-menu-slide", forward ? "-50%" : "50%");
  panel.classList.add("is-entering");
  reflow(shared.popup);
  place(shared, to);
  panel.classList.remove("is-entering");
}

/** puts the popup under trigger i, sized to its panel, inside the window */
function place({ positioner, popup, triggers, panels }: Popup, i: number) {
  const rect = triggers[i].getBoundingClientRect();
  const panel = panels[i];
  const width = panel.offsetWidth;
  const left = Math.max(WINDOW_MARGIN, Math.min(rect.left, innerWidth - width - WINDOW_MARGIN));
  positioner.style.top = `${rect.bottom + TRIGGER_GAP}px`;
  positioner.style.left = `${left}px`;
  popup.style.width = `${width}px`;
  popup.style.height = `${panel.offsetHeight}px`;
  popup.style.transformOrigin = `${rect.left + rect.width / 2 - left}px 0`;
}

/** applies the styles set so far, so the next change transitions from them */
function reflow(popup: HTMLElement) {
  return popup.offsetWidth;
}

/** once the close has faded: the popup and its panels hidden */
function hideAll({ positioner, popup, panels }: Popup) {
  positioner.hidden = true;
  popup.classList.remove("is-closing");
  for (const panel of panels) {
    panel.hidden = true;
  }
}
