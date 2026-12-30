// The rows of a table that is sorted in another way go to their new places instead of being there at once: the eye
// can follow the one it looks at.
import type { RefObject } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";

const DURATION_MS = 320;
const EASING = "cubic-bezier(0.2, 0.8, 0.3, 1)";

/** `order` is another text for every order of the rows, which have a data-key */
export function useMovingRows(body: RefObject<HTMLElement>, order: string) {
  const places = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const now = new Map<string, number>();
    for (const row of body.current?.querySelectorAll<HTMLElement>("[data-key]") ?? []) {
      const { key = "" } = row.dataset;
      const top = row.offsetTop;
      const before = places.current.get(key);
      now.set(key, top);
      if (!isStill && before !== undefined && before !== top) {
        row.animate(
          { transform: [`translateY(${before - top}px)`, "none"] },
          { duration: DURATION_MS, easing: EASING },
        );
      }
    }
    places.current = now;
  }, [order]);
}
