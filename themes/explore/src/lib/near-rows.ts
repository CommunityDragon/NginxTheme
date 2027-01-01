// Of a long table only the rows near the window are laid out in full: they say so in "data-near", and for all others the
// browser skips the work (styles/number-table.css). While the page scrolls they change in steps, not row by row.
import type { RefObject } from "preact";
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import { showNearPictures } from "./pictures-together";
import { placesInSight } from "./rows-in-turn";

/** how many rows the window may come close to the first that is not near, about half a phone's window */
const CLOSE = 9;
/** and how many beside the window are near after the next step */
const AHEAD = 27;

/** `order` is another text for every order of the rows */
export function useNearRows(body: RefObject<HTMLElement>, order: string) {
  const near = useRef({ first: 0, last: AHEAD });

  const mark = () => {
    for (const [place, row] of [...(body.current?.children ?? [])].entries()) {
      row.toggleAttribute("data-near", place >= near.current.first && place <= near.current.last);
    }
  };
  useLayoutEffect(mark, [order]);

  useEffect(() => {
    const follow = () => {
      const { first, last } = placesInSight(body.current);
      const isAtStart = near.current.first <= 0;
      if (last + CLOSE > near.current.last || (first - CLOSE < near.current.first && !isAtStart)) {
        near.current = { first: first - AHEAD, last: last + AHEAD };
        mark();
        showNearPictures();
      }
    };
    follow();
    const ended = new AbortController();
    const { signal } = ended;
    // a sheet scrolls by itself (components/Tearsheet), which is heard only on the way down to it
    document.addEventListener("scroll", follow, { passive: true, capture: true, signal });
    window.addEventListener("resize", follow, { passive: true, signal });
    return () => ended.abort();
  }, []);

  // rows that were drawn just now have pictures too
  useEffect(showNearPictures);
}
