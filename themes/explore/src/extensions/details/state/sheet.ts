// The phone's sheet (html.has-selection at <=860px): slides out on close, and its bar drags down to
// close it.

/** the sheet's elements and the selection it closes */
export interface SheetOptions {
  /** aside#details */
  panel: HTMLElement;
  /** the panel's bar, the sheet's grab handle */
  bar: HTMLElement;
  /** aborted when the extension turns off */
  signal: AbortSignal;
  /** the selected file, if any */
  selected: () => unknown;
  /** clear the selection */
  clear: () => void;
}

/** wire the bar's drag; returns close(), which slides the sheet out before clearing */
export function sheet({ panel, bar, signal, selected, clear }: SheetOptions) {
  const isSheet = () =>
    innerWidth <= 860 && document.documentElement.classList.contains("has-selection");
  const reducedMotion = () => matchMedia("(prefers-reduced-motion:reduce)").matches;

  function close() {
    const selectedAtClose = selected();
    if (!selectedAtClose) {
      return;
    }
    if (!isSheet() || reducedMotion()) {
      return clear();
    }
    panel.style.transition = "transform .22s cubic-bezier(.4,0,1,1)";
    panel.style.transform = "translateY(100%)";
    setTimeout(() => {
      if (signal.aborted) {
        return;
      }
      panel.style.transition = panel.style.transform = "";
      if (selected() === selectedAtClose) {
        clear();
      }
    }, 220);
  }

  let touchStartY = -1;
  let dragY = 0;
  bar.addEventListener(
    "touchstart",
    (e) => {
      if (!isSheet() || e.touches.length > 1) {
        return;
      }
      touchStartY = e.touches[0].clientY;
      dragY = 0;
      panel.style.transition = "none";
    },
    { passive: true, signal },
  );
  bar.addEventListener(
    "touchmove",
    (e) => {
      if (touchStartY < 0) {
        return;
      }
      dragY = Math.max(0, e.touches[0].clientY - touchStartY);
      panel.style.transform = dragY ? `translateY(${dragY}px)` : "";
    },
    { passive: true, signal },
  );

  const release = () => {
    if (touchStartY < 0) {
      return;
    }
    touchStartY = -1;
    if (dragY > 80) {
      return close();
    }
    // not far enough: back up
    panel.style.transition = "transform .2s ease-out";
    panel.style.transform = "";
  };
  bar.addEventListener("touchend", release, { signal });
  bar.addEventListener("touchcancel", release, { signal });
  return close;
}
