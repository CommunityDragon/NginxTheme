// The desktop popup's motion: opening scales it in from the trigger; moving to another trigger
// slides its width, height and position over, while the old panel slides out one way and the new
// one in from the other, by trigger order.
import type { Popup } from "./popup";

const OPEN_DELAY = 50;
const CLOSE_DELAY = 50;
const DUR = 350; // the CSS transition, also how long an old panel stays for its exit
const OUT = 150;

export interface Panel {
  /** the open panel's index, -1 for none */
  readonly current: number;
  show(i: number): void;
  /** focus: back onto its trigger */
  hide(focus?: boolean): void;
  /** hide after the close delay (the pointer left) */
  later(): void;
  /** run fn after the open delay (the pointer arrived) */
  soon(fn: () => void): void;
  /** drop a pending open or close */
  cancel(): void;
  /** drop a pending close or hide: the pointer is over the popup */
  keep(): void;
  /** the open panel's links */
  links(): HTMLElement[];
}

export function desktopPanel({
  positioner: pos,
  popup: pop,
  triggers: bs,
  panels: ps,
}: Popup): Panel {
  let cur = -1;
  let tOpen = 0;
  let tClose = 0;
  let tHide = 0;
  const outs = new Map<HTMLElement, number>();
  const reflow = () => pop.offsetWidth;

  const place = (i: number) => {
    const a = bs[i].getBoundingClientRect();
    const p = ps[i];
    const w = p.offsetWidth;
    const left = Math.max(8, Math.min(a.left, innerWidth - w - 8));
    pos.style.top = `${a.bottom + 8}px`;
    pos.style.left = `${left}px`;
    pop.style.width = `${w}px`;
    pop.style.height = `${p.offsetHeight}px`;
    pop.style.transformOrigin = `${a.left + a.width / 2 - left}px 0`;
  };

  const show = (i: number) => {
    clearTimeout(tClose);
    clearTimeout(tHide);
    if (i === cur) return;
    const p = ps[i];
    const t = outs.get(p);
    if (t) {
      clearTimeout(t);
      outs.delete(p);
    }
    p.classList.remove("is-leaving");
    p.hidden = false;
    if (cur < 0 || pos.hidden || pop.classList.contains("is-closing")) {
      // fresh open: jump into place, then scale in
      for (const q of ps) if (q !== p) q.hidden = true;
      pos.hidden = false;
      pos.classList.add("is-instant");
      pop.classList.remove("is-closing");
      pop.classList.add("is-opening");
      p.classList.remove("is-entering");
      place(i);
      reflow();
      pos.classList.remove("is-instant");
      pop.classList.remove("is-opening");
    } else {
      // switch: old panel out one way, new one in from the other, popup morphs between them
      const old = ps[cur];
      const fwd = i > cur;
      p.style.setProperty("--nav-menu-slide", fwd ? "50%" : "-50%");
      old.style.setProperty("--nav-menu-slide", fwd ? "-50%" : "50%");
      p.classList.add("is-entering");
      reflow();
      place(i);
      p.classList.remove("is-entering");
      old.classList.add("is-leaving");
      outs.set(
        old,
        window.setTimeout(() => {
          outs.delete(old);
          old.classList.remove("is-leaving");
          if (ps[cur] !== old) old.hidden = true;
        }, DUR),
      );
      bs[cur].setAttribute("aria-expanded", "false");
    }
    cur = i;
    bs[i].setAttribute("aria-expanded", "true");
  };

  const hide = (focus?: boolean) => {
    clearTimeout(tOpen);
    clearTimeout(tClose);
    if (cur < 0) return;
    const b = bs[cur];
    b.setAttribute("aria-expanded", "false");
    if (focus) b.focus();
    cur = -1;
    pop.classList.add("is-closing");
    tHide = window.setTimeout(() => {
      pos.hidden = true;
      pop.classList.remove("is-closing");
      for (const q of ps) q.hidden = true;
    }, OUT);
  };

  const later = () => {
    clearTimeout(tOpen);
    clearTimeout(tClose);
    tClose = window.setTimeout(() => hide(), CLOSE_DELAY);
  };

  return {
    get current() {
      return cur;
    },
    show,
    hide,
    later,
    soon: (fn) => {
      tOpen = window.setTimeout(fn, OPEN_DELAY);
    },
    cancel: () => {
      clearTimeout(tClose);
      clearTimeout(tOpen);
    },
    keep: () => {
      clearTimeout(tClose);
      clearTimeout(tHide);
    },
    links: () => (cur < 0 ? [] : [...ps[cur].querySelectorAll<HTMLElement>("a[href]")]),
  };
}
