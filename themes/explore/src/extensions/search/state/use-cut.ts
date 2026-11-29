import type { RefObject } from "preact";
import { useEffect, useLayoutEffect, useState } from "preact/hooks";
import { canvas, cut } from "./measure";

/** The middle cut of the rows' paths (see ./measure.ts) needs the path line's width and font:
 *  measured after every render, and when they changed the rows are cut again before anything is
 *  painted. Also measures again on a new width (rotation, a scroll bar) or the web font arriving. */
export function useCut(list: RefObject<HTMLElement>) {
  const [, reCut] = useState(0);
  useLayoutEffect(() => {
    const el = list.current?.querySelector<HTMLElement>(".search-result__folder");
    if (!el) return;
    const s = getComputedStyle(el);
    const font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    const w = el.clientWidth;
    if (w === cut.w && font === cut.font) return;
    // no canvas (cutAt checks): rows keep the plain CSS ellipsis
    const cx = canvas();
    if (cx) cx.font = font;
    cut.w = w;
    cut.font = font;
    cut.m.clear();
    reCut((x) => x + 1);
  });
  // The width is compared with the one the rows were cut for, not with the observer's first
  // report: WebKit sends that one late, and after a rotation it is already the new width.
  useEffect(() => {
    const ro =
      typeof ResizeObserver === "function"
        ? new ResizeObserver(() => {
            // (no rows: the folder button's label is measured again)
            const b = list.current?.querySelector<HTMLElement>(".search-result__folder");
            if (!b || b.clientWidth !== cut.w) reCut((n) => n + 1);
          })
        : null;
    if (list.current) ro?.observe(list.current);
    const fs = document.fonts;
    const f = () => {
      cut.font = "";
      reCut((n) => n + 1);
    };
    fs?.addEventListener?.("loadingdone", f);
    return () => {
      ro?.disconnect();
      fs?.removeEventListener?.("loadingdone", f);
    };
  }, []);
}
