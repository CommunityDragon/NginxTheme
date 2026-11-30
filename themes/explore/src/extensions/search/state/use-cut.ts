// The hook that keeps the rows' middle cut up to date (the measuring is ./measure.ts).
import type { RefObject } from "preact";
import { useEffect, useLayoutEffect, useState } from "preact/hooks";
import { canvasContext, measured } from "./measure";

/** The middle cut of the rows' paths (see ./measure.ts) needs the path line's width and font:
 *  measured after every render, and when they changed the rows are cut again before anything is
 *  painted. Also measures again on a new width (rotation, a scroll bar) or the web font
 *  arriving. */
export function useCut(list: RefObject<HTMLElement>) {
  const [, reCut] = useState(0);
  useLayoutEffect(() => {
    const pathLine = list.current?.querySelector<HTMLElement>(".search-result__folder");
    if (!pathLine) return;
    const style = getComputedStyle(pathLine);
    const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const width = pathLine.clientWidth;
    if (width === measured.width && font === measured.font) return;
    // no canvas (cutAt checks): rows keep the plain CSS ellipsis
    const context = canvasContext();
    if (context) context.font = font;
    measured.width = width;
    measured.font = font;
    measured.cuts.clear();
    reCut((count) => count + 1);
  });
  // The width is compared with the one the rows were cut for, not with the observer's first
  // report: WebKit sends that one late, and after a rotation it is already the new width.
  useEffect(() => {
    const resizeObserver =
      typeof ResizeObserver === "function"
        ? new ResizeObserver(() => {
            // (no rows: the folder button's label is measured again)
            const pathLine = list.current?.querySelector<HTMLElement>(".search-result__folder");
            if (!pathLine || pathLine.clientWidth !== measured.width) reCut((count) => count + 1);
          })
        : null;
    if (list.current) resizeObserver?.observe(list.current);
    const fonts = document.fonts;
    const remeasure = () => {
      measured.font = "";
      reCut((count) => count + 1);
    };
    fonts?.addEventListener?.("loadingdone", remeasure);
    return () => {
      resizeObserver?.disconnect();
      fonts?.removeEventListener?.("loadingdone", remeasure);
    };
  }, []);
}
