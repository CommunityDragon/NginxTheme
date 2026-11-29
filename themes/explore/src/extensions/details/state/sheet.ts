// The phone's sheet (html.sel at <=860px): slides out on close, and its bar drags down to close it.

export interface SheetOptions {
  /** aside#details */
  panel: HTMLElement;
  /** the panel's bar, the sheet's grab handle */
  bar: HTMLElement;
  /** the selected file, if any */
  selected: () => unknown;
  /** clear the selection */
  clear: () => void;
}

/** wire the bar's drag; returns close(), which slides the sheet out before clearing */
export function sheet({ panel, bar, selected, clear }: SheetOptions) {
  const isSheet = () => innerWidth <= 860 && document.documentElement.classList.contains("sel");
  const still = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
  function close() {
    const r0 = selected();
    if (!r0) return;
    if (!isSheet() || still()) return clear();
    panel.style.transition = "transform .22s cubic-bezier(.4,0,1,1)";
    panel.style.transform = "translateY(100%)";
    setTimeout(() => {
      panel.style.transition = panel.style.transform = "";
      if (selected() === r0) clear();
    }, 220);
  }
  let y0 = -1;
  let dy = 0;
  bar.addEventListener(
    "touchstart",
    (e) => {
      if (!isSheet() || e.touches.length > 1) return;
      y0 = e.touches[0].clientY;
      dy = 0;
      panel.style.transition = "none";
    },
    { passive: true },
  );
  bar.addEventListener(
    "touchmove",
    (e) => {
      if (y0 < 0) return;
      dy = Math.max(0, e.touches[0].clientY - y0);
      panel.style.transform = dy ? `translateY(${dy}px)` : "";
    },
    { passive: true },
  );
  const drop = () => {
    if (y0 < 0) return;
    y0 = -1;
    if (dy > 80) return close();
    // not far enough: back up
    panel.style.transition = "transform .2s ease-out";
    panel.style.transform = "";
  };
  bar.addEventListener("touchend", drop);
  bar.addEventListener("touchcancel", drop);
  return close;
}
