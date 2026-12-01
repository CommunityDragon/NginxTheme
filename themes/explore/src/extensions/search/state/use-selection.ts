// The hook behind the row the keys and the pointer choose.
import type { RefObject } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { keepInView } from "./keyboard";

/** The row chosen by the keys or the pointer (an index; useMotion makes it the row shown as
 *  chosen). A new text or folder chooses the first row again, the list scrolled back to the top. */
export function useSelection(
  list: RefObject<HTMLDivElement>,
  query: string,
  searchedFolder: string,
) {
  const [index, setIndex] = useState(0);
  /** set when keys moved the choice: useChosenInView then keeps the row in view */
  const movedByKeys = useRef(false);
  /** where the pointer was last (screen x,y): the list scrolling under it is no move */
  const lastPointer = useRef("");

  useLayoutEffect(() => {
    setIndex(0);
    if (list.current) {
      list.current.scrollTop = 0;
    }
  }, [query, searchedFolder]);

  /** keeps an element in view inside the list (top: scrolled to the very top) */
  const keep = (element: HTMLElement | null | undefined, top?: boolean) =>
    keepInView(list.current, element, top);

  return {
    index,
    choose: setIndex,
    movedByKeys,
    keep,
    /** chooses row i by keys: it is kept in view */
    chooseByKeys(i: number) {
      movedByKeys.current = true;
      setIndex(i);
    },
    /** the pointer moved over row i (chosen: the row chosen now) */
    pointAt(i: number, e: MouseEvent, chosen: number) {
      // only a real move: the list scrolling under a resting pointer is not a choice
      const pointer = `${e.screenX},${e.screenY}`;
      if (pointer === lastPointer.current) {
        return;
      }
      lastPointer.current = pointer;
      movedByKeys.current = false;
      if (i !== chosen) {
        setIndex(i);
      }
    },
    /** keeps row i in view (the first row: the list's very top) */
    keepRow(i: number) {
      keep(list.current?.querySelector<HTMLElement>(`#cds-o${i}`), i === 0);
    },
  };
}

/** the selection, as useSelection returns it */
export type Selection = ReturnType<typeof useSelection>;

/** after keys moved the choice, keeps the chosen row in view */
export function useChosenInView(selection: Selection, chosen: number, rowCount: number) {
  useLayoutEffect(() => {
    if (!selection.movedByKeys.current || chosen < 0) {
      return;
    }
    selection.movedByKeys.current = false;
    selection.keepRow(chosen);
  }, [chosen, rowCount]);
}
