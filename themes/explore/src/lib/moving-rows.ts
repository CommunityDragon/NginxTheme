// The rows of a table that is sorted in another way go to their new places instead of being there at once: the eye
// can follow the one it looks at.
import type { RefObject } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";

const DURATION_MS = 320;
const EASING = "cubic-bezier(0.2, 0.8, 0.3, 1)";

/** `order` is another text for every order of the rows, which have a data-key and are all as high */
export function useMovingRows(body: RefObject<HTMLElement>, order: string) {
  const places = useRef(new Map<string, number>());
  // read before the rows are in their new order, which does not change it: afterwards the browser would have to lay
  // them all out once more
  const { top = 0, height = 0 } = body.current?.firstElementChild?.getBoundingClientRect() ?? {};
  const most = height && Math.ceil(window.innerHeight / height);
  useLayoutEffect(() => {
    const rows = [...(body.current?.querySelectorAll<HTMLElement>("[data-key]") ?? [])];
    const before = places.current;
    places.current = new Map(rows.map(({ dataset }, place) => [dataset.key ?? "", place]));
    if (most === 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    // of a long table only the rows that are seen move, and none from further away than the window is high
    const first = Math.max(0, Math.floor(-top / height));
    for (const [index, row] of rows.slice(first, first + most + 1).entries()) {
      const moved = (before.get(row.dataset.key ?? "") ?? first + index) - (first + index);
      if (moved !== 0) {
        moveFrom(row, Math.max(-most, Math.min(moved, most)) * height);
      }
    }
  }, [order]);
}

/** says in "data-moving" that the row moves: until it stands still, what is pinned in it hangs on the row itself */
function moveFrom(row: HTMLElement, from: number) {
  row.dataset.moving = "";
  const move = row.animate(
    { transform: [`translateY(${from}px)`, "none"] },
    { duration: DURATION_MS, easing: EASING },
  );
  move.onfinish = () => {
    // another order may have come meanwhile
    if (row.getAnimations().length === 0) {
      delete row.dataset.moving;
    }
  };
}
