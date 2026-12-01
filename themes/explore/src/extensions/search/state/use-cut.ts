// The hook that keeps the rows' middle cut up to date (the measuring is ./measure.ts).
import type { RefObject } from "preact";
import { useEffect, useLayoutEffect, useState } from "preact/hooks";
import { forgetFont, isMeasuredFor, measuredWidth, measureFor } from "./measure";

/** the folder line under a row's name: the cut is measured for its width and font */
const PATH_LINE_SELECTOR = ".search-result__folder";

/** The middle cut of the rows' paths (see ./measure.ts) needs the path line's width and font:
 *  measured after every render, and when they changed the rows are cut again before anything is
 *  painted. Also measures again on a new width (rotation, a scroll bar) or the web font
 *  arriving. */
export function useCut(list: RefObject<HTMLElement>) {
  const [, reCut] = useState(0);
  const cutAgain = () => reCut((count) => count + 1);
  useLayoutEffect(() => {
    if (measurePathLine(list.current)) {
      cutAgain();
    }
  });
  // The width is compared with the one the rows were cut for, not with the observer's first
  // report: WebKit sends that one late, and after a rotation it is already the new width.
  useEffect(() => watchPathLine(list, cutAgain), []);
}

/** measures the path line in box; true when its width or font changed (the cuts start afresh) */
function measurePathLine(box: HTMLElement | null) {
  const pathLine = box?.querySelector<HTMLElement>(PATH_LINE_SELECTOR);
  if (!pathLine) {
    return false;
  }
  const style = getComputedStyle(pathLine);
  const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const width = pathLine.clientWidth;
  if (isMeasuredFor(width, font)) {
    return false;
  }
  measureFor(width, font);
  return true;
}

/** cuts again when the list's width changes or a web font arrives; returns the cleanup */
function watchPathLine(list: RefObject<HTMLElement>, cutAgain: () => void) {
  const resizeObserver =
    typeof ResizeObserver === "function"
      ? new ResizeObserver(() => {
          // (no rows: the folder button's label is measured again)
          const pathLine = list.current?.querySelector<HTMLElement>(PATH_LINE_SELECTOR);
          if (!pathLine || pathLine.clientWidth !== measuredWidth()) {
            cutAgain();
          }
        })
      : null;
  if (list.current) {
    resizeObserver?.observe(list.current);
  }

  const fonts = document.fonts;
  const remeasure = () => {
    forgetFont();
    cutAgain();
  };
  fonts?.addEventListener?.("loadingdone", remeasure);

  return () => {
    resizeObserver?.disconnect();
    fonts?.removeEventListener?.("loadingdone", remeasure);
  };
}
