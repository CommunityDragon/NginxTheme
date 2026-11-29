// The slide is a class (.is-shown) rather than @starting-style: Safari has no `overlay` transition,
// so there would be no slide out. A modal dialog opening or closing costs WebKit a repaint of the
// whole page (it goes inert under a new top layer): a few hundred ms on a slow iPhone, during which
// no frame reaches the screen while a transition's clock keeps running. So no slide starts inside
// such a stall: the sheet opens off screen and slides in once frames flow again, and it slides out
// fully before close(). Opening again mid-slide just turns it around.

export interface Slide {
  /** counts opens and closes, so a stale one's callback can tell */
  readonly count: number;
  /** while sliding out: that close's number, else 0 */
  readonly leaving: number;
  /** prefers-reduced-motion: the sheet comes and goes at once */
  still: MediaQueryList;
  /** draw fills the dialog afresh; then it opens and slides in */
  open(draw: () => void): void;
  /** slide out, then close */
  close(): void;
  /** drag: let go of mid-drag, it slides on from where the finger left it */
  leave(drag: boolean): void;
}

// run go once two frames in a row arrive on time (or after 600ms whatever happens)
const flowing = (go: () => void) => {
  let last = 0;
  let first = 0;
  const f = (now: number) => {
    first ||= now;
    if ((last && now - last < 40) || now - first > 600) return go();
    last = now;
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
};

/** registers the key tracking and the dialog's close, cancel and backdrop listeners */
export function sheetSlide(dlg: HTMLDialogElement): Slide {
  const d = document;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  // was the last input a key? A close by pointer must not leave the gear with a ring (and its tip)
  // when the dialog hands focus back to it: WebKit counts that scripted focus as keyboard focus.
  let key = false;
  d.addEventListener("keydown", () => (key = true), true);
  d.addEventListener("pointerdown", () => (key = false), true);
  let slide = 0;
  let leaving = 0;
  const shut = () => {
    leaving = 0;
    dlg.close();
    const a = d.activeElement as HTMLElement | null;
    if (!key && a && a !== d.body && a.matches(":focus-visible")) {
      a.blur();
      a.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
      if (a.matches(":focus-visible")) a.blur();
    }
  };
  dlg.addEventListener("close", () => {
    leaving = 0;
    dlg.style.translate = "";
    dlg.style.transition = "";
    dlg.classList.remove("is-shown");
  });
  // drag: let go of the sheet past a quarter of its height, or flicked down, and it slides on from
  // where the finger left it (frames are flowing already, so no nudge, and it eases out, not in)
  const leave = (drag: boolean) => {
    if (!dlg.open || leaving) return;
    const k = ++slide;
    leaving = k;
    dlg.style.transition = "";
    if (still.matches) return shut();
    const out = () => {
      if (leaving !== k) return;
      if (drag) dlg.style.transition = "transform .24s cubic-bezier(.2,.6,.35,1)";
      else dlg.style.translate = "";
      dlg.classList.remove("is-shown");
      // the transition this starts (getAnimations flushes style): its end, not a late transitionend
      // from the slide in, closes the dialog
      const tr = dlg
        .getAnimations?.()
        .find((a) => (a as CSSTransition).transitionProperty === "transform");
      const end = () => leaving === k && shut();
      if (tr) tr.finished.then(end, () => {});
      else setTimeout(end, 260);
    };
    if (drag) return out();
    // A sheet that has sat still pays that stall again on its first change. So the first change is
    // a 1px nudge, and the slide starts once frames flow again
    dlg.style.translate = "0 1px";
    flowing(out);
  };
  const close = () => leave(false);
  dlg.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  // a click on the backdrop lands on the <dialog> itself
  dlg.addEventListener("click", (e) => e.target === dlg && close());
  const open = (draw: () => void) => {
    if (leaving) {
      leaving = 0;
      dlg.style.translate = "";
      dlg.style.transition = "";
      dlg.classList.add("is-shown");
      return;
    }
    if (dlg.open) return;
    draw();
    dlg.showModal();
    dlg.focus({ preventScroll: true });
    const s = ++slide;
    flowing(() => {
      if (s !== slide || !dlg.open) return;
      dlg.classList.add("is-shown");
      // a first open runs inside the gear's pointerdown, and WebKit's mousedown that follows drops
      // focus to <body>: put it back on the sheet
      if (!dlg.contains(d.activeElement)) dlg.focus({ preventScroll: true });
    });
  };
  return {
    get count() {
      return slide;
    },
    get leaving() {
      return leaving;
    },
    still,
    open,
    close,
    leave,
  };
}
