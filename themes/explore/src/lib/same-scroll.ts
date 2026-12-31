// A table whose names of columns stay in sight while the page scrolls: they are a box of their own, which scrolls
// sideways together with the rows, whichever of the two is moved.
import type { RefObject } from "preact";
import { useLayoutEffect } from "preact/hooks";

interface Boxes {
  head: RefObject<HTMLElement>;
  body: RefObject<HTMLElement>;
}

/** keeps both at the same place */
export function useSameScroll({ head, body }: Boxes) {
  useLayoutEffect(() => {
    const boxes = [head.current, body.current].filter((box) => box !== null);
    const ended = new AbortController();
    for (const box of boxes) {
      const follow = () => {
        for (const other of boxes) {
          if (other.scrollLeft !== box.scrollLeft) {
            other.scrollLeft = box.scrollLeft;
          }
        }
      };
      box.addEventListener("scroll", follow, { passive: true, signal: ended.signal });
    }
    return () => ended.abort();
  }, []);
}

/** scrolls the picked column into sight when it is under the names on the left or beyond the right edge */
export function useColumnInSight(boxes: Boxes, picked: string) {
  useLayoutEffect(() => {
    // just before the frame is drawn, when the browser has to know all places anyway
    const frame = requestAnimationFrame(() => showColumn(boxes));
    return () => cancelAnimationFrame(frame);
  }, [picked]);
}

function showColumn({ head, body }: Boxes) {
  const cell = head.current?.querySelector(".is-sorted:not(:first-child)");
  const [first, last] = [
    cell?.parentElement?.firstElementChild,
    cell?.parentElement?.lastElementChild,
  ];
  if (!cell || !first || !last || !body.current) {
    return;
  }
  const { left, right } = cell.getBoundingClientRect();
  const tooFarLeft = first.getBoundingClientRect().right - left;
  // a table without a column that stays at the right ends with its box
  const end = getComputedStyle(last).position === "sticky" ? last : null;
  const tooFarRight =
    right - (end?.getBoundingClientRect().left ?? body.current.getBoundingClientRect().right);
  if (tooFarLeft > 0) {
    body.current.scrollLeft -= tooFarLeft;
  } else if (tooFarRight > 0) {
    body.current.scrollLeft += tooFarRight;
  }
}
