// The rows of a table that is sorted in another way go to their new places instead of being there at once: the eye
// can follow the one it looks at.
import type { RefObject } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";

const DURATION_MS = 320;
const EASING = "cubic-bezier(0.2, 0.8, 0.3, 1)";

/** `order` is another text for every order of the rows, which have a data-key and are all as high */
export function useMovingRows(body: RefObject<HTMLElement>, order: string) {
  const places = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const rows = [...(body.current?.querySelectorAll<HTMLElement>("[data-key]") ?? [])];
    const height = rows[0]?.offsetHeight ?? 0;
    const before = places.current;
    places.current = new Map(rows.map(({ dataset }, place) => [dataset.key ?? "", place]));
    if (height === 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    // of a long table only the rows that are seen move, and none from further away than the window is high
    const top = rows[0].getBoundingClientRect().top;
    const most = Math.ceil(window.innerHeight / height);
    const first = Math.max(0, Math.floor(-top / height));
    for (const [index, row] of rows.slice(first, first + most + 1).entries()) {
      const moved = (before.get(row.dataset.key ?? "") ?? first + index) - (first + index);
      if (moved !== 0) {
        const from = Math.max(-most, Math.min(moved, most)) * height;
        row.animate(
          { transform: [`translateY(${from}px)`, "none"] },
          { duration: DURATION_MS, easing: EASING },
        );
      }
    }
  }, [order]);
}
