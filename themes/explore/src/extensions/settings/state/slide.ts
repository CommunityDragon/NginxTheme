// The slide is a class (.is-shown) rather than @starting-style: Safari has no `overlay` transition,
// so there would be no slide out. A modal dialog opening or closing costs WebKit a repaint of the
// whole page (it goes inert under a new top layer): a few hundred ms on a slow iPhone, during which
// no frame reaches the screen while a transition's clock keeps running. So no slide starts inside
// such a stall: the sheet opens off screen and slides in once frames flow again, and it slides out
// fully before close(). Opening again mid-slide just turns it around.

/** the sheet's slide, as sheetSlide() returns it */
export interface Slide {
  /** counts opens and closes, so a stale one's callback can tell */
  readonly count: number;
  /** while sliding out: that close's number, else 0 */
  readonly leaving: number;
  /** prefers-reduced-motion: the sheet comes and goes at once */
  reducedMotion: MediaQueryList;
  /** draw fills the dialog afresh; then it opens and slides in */
  open(draw: () => void): void;
  /** slide out, then close */
  close(): void;
  /** drag: let go of mid-drag, it slides on from where the finger left it */
  leave(drag: boolean): void;
}

// run callback once two frames in a row arrive on time (or after 600ms whatever happens)
const onceFramesFlow = (callback: () => void) => {
  let last = 0;
  let first = 0;
  const onFrame = (now: number) => {
    first ||= now;
    if ((last && now - last < 40) || now - first > 600) return callback();
    last = now;
    requestAnimationFrame(onFrame);
  };
  requestAnimationFrame(onFrame);
};

/** registers the key tracking and the dialog's close, cancel and backdrop listeners */
export function sheetSlide(dialog: HTMLDialogElement): Slide {
  const doc = document;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  // was the last input a key? A close by pointer must not leave the gear with a ring (and its tip)
  // when the dialog hands focus back to it: WebKit counts that scripted focus as keyboard focus.
  let usedKeys = false;
  doc.addEventListener("keydown", () => (usedKeys = true), true);
  doc.addEventListener("pointerdown", () => (usedKeys = false), true);
  let slideCount = 0;
  let leaving = 0;
  const closeNow = () => {
    leaving = 0;
    dialog.close();
    const focused = doc.activeElement as HTMLElement | null;
    if (!usedKeys && focused && focused !== doc.body && focused.matches(":focus-visible")) {
      focused.blur();
      focused.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
      if (focused.matches(":focus-visible")) focused.blur();
    }
  };
  dialog.addEventListener("close", () => {
    leaving = 0;
    dialog.style.translate = "";
    dialog.style.transition = "";
    dialog.classList.remove("is-shown");
  });
  // drag: let go of the sheet past a quarter of its height, or flicked down, and it slides on from
  // where the finger left it (frames are flowing already, so no nudge, and it eases out, not in)
  const leave = (drag: boolean) => {
    if (!dialog.open || leaving) return;
    const closeNumber = ++slideCount;
    leaving = closeNumber;
    dialog.style.transition = "";
    if (reducedMotion.matches) return closeNow();
    const slideOut = () => {
      if (leaving !== closeNumber) return;
      if (drag) dialog.style.transition = "transform .24s cubic-bezier(.2,.6,.35,1)";
      else dialog.style.translate = "";
      dialog.classList.remove("is-shown");
      // the transition this starts (getAnimations flushes style): its end, not a late transitionend
      // from the slide in, closes the dialog
      const transition = dialog
        .getAnimations?.()
        .find((animation) => (animation as CSSTransition).transitionProperty === "transform");
      const end = () => leaving === closeNumber && closeNow();
      if (transition) transition.finished.then(end, () => {});
      else setTimeout(end, 260);
    };
    if (drag) return slideOut();
    // A sheet that has sat still pays that stall again on its first change. So the first change is
    // a 1px nudge, and the slide starts once frames flow again
    dialog.style.translate = "0 1px";
    onceFramesFlow(slideOut);
  };
  const close = () => leave(false);
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  // a click on the backdrop lands on the <dialog> itself
  dialog.addEventListener("click", (e) => e.target === dialog && close());
  const open = (draw: () => void) => {
    if (leaving) {
      leaving = 0;
      dialog.style.translate = "";
      dialog.style.transition = "";
      dialog.classList.add("is-shown");
      return;
    }
    if (dialog.open) return;
    draw();
    dialog.showModal();
    dialog.focus({ preventScroll: true });
    const openNumber = ++slideCount;
    onceFramesFlow(() => {
      if (openNumber !== slideCount || !dialog.open) return;
      dialog.classList.add("is-shown");
      // a first open runs inside the gear's pointerdown, and WebKit's mousedown that follows drops
      // focus to <body>: put it back on the sheet
      if (!dialog.contains(doc.activeElement)) dialog.focus({ preventScroll: true });
    });
  };
  return {
    get count() {
      return slideCount;
    },
    get leaving() {
      return leaving;
    },
    reducedMotion,
    open,
    close,
    leave,
  };
}
