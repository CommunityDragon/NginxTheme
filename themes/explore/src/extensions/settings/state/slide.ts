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

/** a frame this soon after the one before arrived on time */
const ON_TIME_MS = 40;
/** the longest wait for frames to flow: then it goes ahead anyway */
const FLOW_WAIT_MAX_MS = 600;
/** a slide out that starts no transition closes after this */
const SLIDE_OUT_MS = 260;
/** a drag's slide out: it eases out from the finger's speed */
const DRAG_SLIDE_OUT = "transform .24s cubic-bezier(.2,.6,.35,1)";

/** the slide's state, shared by its steps */
interface SlideState {
  dialog: HTMLDialogElement;
  reducedMotion: MediaQueryList;
  /** was the last input a key? A close by pointer must not leave the gear with a ring (and its
   *  tip) when the dialog hands focus back to it: WebKit counts that scripted focus as keyboard
   *  focus. */
  usedKeys: boolean;
  /** counts opens and closes */
  count: number;
  /** while sliding out: that close's number, else 0 */
  leaving: number;
}

/** registers the key tracking and the dialog's close, cancel and backdrop listeners */
export function sheetSlide(dialog: HTMLDialogElement): Slide {
  const state: SlideState = {
    dialog,
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)"),
    usedKeys: false,
    count: 0,
    leaving: 0,
  };
  trackKeys(state);
  dialog.addEventListener("close", () => resetSlide(state));
  const close = () => leaveSheet(state, false);
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  // a click on the backdrop lands on the <dialog> itself
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) {
      close();
    }
  });

  return {
    get count() {
      return state.count;
    },
    get leaving() {
      return state.leaving;
    },
    reducedMotion: state.reducedMotion,
    open: (draw: () => void) => openSheet(state, draw),
    close,
    leave: (drag: boolean) => leaveSheet(state, drag),
  };
}

/** notes whether the last input was a key or a pointer */
function trackKeys(state: SlideState) {
  document.addEventListener(
    "keydown",
    () => {
      state.usedKeys = true;
    },
    true,
  );
  document.addEventListener(
    "pointerdown",
    () => {
      state.usedKeys = false;
    },
    true,
  );
}

/** a closed dialog is off screen, with no slide or drag left on it */
function resetSlide(state: SlideState) {
  state.leaving = 0;
  state.dialog.style.translate = "";
  state.dialog.style.transition = "";
  state.dialog.classList.remove("is-shown");
}

/** slides the sheet out, then closes it. drag: let go of the sheet past a quarter of its height,
 *  or flicked down, and it slides on from where the finger left it (frames are flowing already,
 *  so no nudge, and it eases out, not in) */
function leaveSheet(state: SlideState, drag: boolean) {
  const { dialog } = state;
  if (!dialog.open || state.leaving !== 0) {
    return;
  }

  state.count += 1;
  const closeNumber = state.count;
  state.leaving = closeNumber;
  dialog.style.transition = "";
  if (state.reducedMotion.matches) {
    closeNow(state);
    return;
  }

  if (drag) {
    slideOut(state, closeNumber, drag);
    return;
  }
  // A sheet that has sat still pays that stall again on its first change. So the first change is
  // a 1px nudge, and the slide starts once frames flow again
  dialog.style.translate = "0 1px";
  onceFramesFlow(() => slideOut(state, closeNumber, drag));
}

/** closes the dialog now; the focus it hands back after a close by pointer shows no ring */
function closeNow(state: SlideState) {
  state.leaving = 0;
  state.dialog.close();
  const focused = document.activeElement as HTMLElement | null;
  const hasPointerRing =
    !state.usedKeys &&
    focused !== null &&
    focused !== document.body &&
    focused.matches(":focus-visible");
  if (hasPointerRing) {
    focused.blur();
    focused.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    if (focused.matches(":focus-visible")) {
      focused.blur();
    }
  }
}

/** the slide out, unless the sheet was opened again since; its end closes the dialog */
function slideOut(state: SlideState, closeNumber: number, drag: boolean) {
  const { dialog } = state;
  if (state.leaving !== closeNumber) {
    return;
  }

  if (drag) {
    dialog.style.transition = DRAG_SLIDE_OUT;
  } else {
    dialog.style.translate = "";
  }
  dialog.classList.remove("is-shown");
  // the transition this starts (getAnimations flushes style): its end, not a late transitionend
  // from the slide in, closes the dialog
  const transition = dialog
    .getAnimations?.()
    .find((animation) => (animation as CSSTransition).transitionProperty === "transform");
  const end = () => {
    if (state.leaving === closeNumber) {
      closeNow(state);
    }
  };
  if (transition) {
    transition.finished.then(end, () => {});
  } else {
    setTimeout(end, SLIDE_OUT_MS);
  }
}

/** runs callback once two frames in a row arrive on time (or after FLOW_WAIT_MAX_MS whatever
 *  happens) */
function onceFramesFlow(callback: () => void) {
  let last = 0;
  let first = 0;
  const onFrame = (now: number) => {
    if (first === 0) {
      first = now;
    }
    const isOnTime = last !== 0 && now - last < ON_TIME_MS;
    if (isOnTime || now - first > FLOW_WAIT_MAX_MS) {
      callback();
      return;
    }
    last = now;
    requestAnimationFrame(onFrame);
  };
  requestAnimationFrame(onFrame);
}

/** draws and opens the sheet, which slides in once frames flow; mid slide out it turns back */
function openSheet(state: SlideState, draw: () => void) {
  const { dialog } = state;
  if (state.leaving !== 0) {
    state.leaving = 0;
    dialog.style.translate = "";
    dialog.style.transition = "";
    dialog.classList.add("is-shown");
    return;
  }
  if (dialog.open) {
    return;
  }

  draw();
  dialog.showModal();
  dialog.focus({ preventScroll: true });
  state.count += 1;
  const openNumber = state.count;
  onceFramesFlow(() => slideIn(state, openNumber));
}

/** the slide in, unless a later open or close came first */
function slideIn(state: SlideState, openNumber: number) {
  const { dialog } = state;
  if (openNumber !== state.count || !dialog.open) {
    return;
  }

  dialog.classList.add("is-shown");
  // a first open runs inside the gear's pointerdown, and WebKit's mousedown that follows drops
  // focus to <body>: put it back on the sheet
  if (!dialog.contains(document.activeElement)) {
    dialog.focus({ preventScroll: true });
  }
}
