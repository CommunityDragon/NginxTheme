// The hook behind the chosen row and the rows' motion when new results arrive.
import type { RefObject } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import type { Row, ShownResults } from "./types";

/** Which row is chosen, and how rows move when new results arrive: the chosen row stays chosen
 *  wherever the new order put it (and keeps its place on screen), the others slide to their new
 *  places, and a mostly new list fades in once. Returns the chosen row's index. */
export function useMotion(
  rows: Row[],
  results: ShownResults | null,
  empty: boolean,
  selection: number,
  setSelection: (index: number) => void,
  list: RefObject<HTMLDivElement>,
): number {
  const rowCount = rows.length;
  let chosen = Math.min(selection, rowCount - 1);
  const chosenUrl = useRef("");
  const fadeCount = results?.fadeCount || 0;
  const shownResults = useRef<ShownResults | null>(null);
  const followTo = useRef(-1);
  /** where each row sat (px below the list's top edge) just before new results replaced them */
  const oldTops = useRef<Map<string, number> | null>(null);
  if (results !== shownResults.current) {
    const previous = shownResults.current;
    shownResults.current = results;
    oldTops.current = null;
    // the chosen row stays chosen wherever the new order put it
    if (chosenUrl.current) {
      const index = rows.findIndex((row) => row.url === chosenUrl.current);
      if (index >= 0 && index !== chosen) followTo.current = chosen = index;
    }
    // more of the same results: note where the rows are on screen (the DOM still shows the old
    // ones) so the layout effect below can slide them to their new places
    const box = list.current;
    if (
      box &&
      results &&
      previous &&
      !empty &&
      results.query === previous.query &&
      results.folder === previous.folder
    ) {
      const top = box.getBoundingClientRect().top;
      const tops = new Map<string, number>();
      for (const element of box.querySelectorAll<HTMLElement>(".search-result[data-u]"))
        tops.set(element.dataset.u || "", element.getBoundingClientRect().top - top);
      oldTops.current = tops;
    }
  }
  chosenUrl.current = chosen > 0 ? rows[chosen]?.url || "" : "";
  const fadeCountSeen = useRef(fadeCount);
  useLayoutEffect(() => {
    if (followTo.current >= 0) setSelection(followTo.current);
    followTo.current = -1;
    const tops = oldTops.current;
    oldTops.current = null;
    const faded = fadeCount !== fadeCountSeen.current;
    fadeCountSeen.current = fadeCount;
    const box = list.current;
    if (!box || !tops) return;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const elements = [...box.querySelectorAll<HTMLElement>(".search-result[data-u]")];
    for (const element of elements)
      for (const animation of element.getAnimations?.() ?? []) animation.cancel();
    const top = box.getBoundingClientRect().top;
    const offsetOf = (element: HTMLElement) => element.getBoundingClientRect().top - top;
    // the chosen row keeps its place on screen: the list scrolls by as much as it moved
    const url = chosenUrl.current;
    const chosenRow = url ? elements.find((element) => element.dataset.u === url) : undefined;
    const wasAt = tops.get(url);
    if (chosenRow && wasAt !== undefined) box.scrollTop += offsetOf(chosenRow) - wasAt;
    if (reducedMotion) return;
    if (faded) {
      // most rows changed: one soft fade instead of everything sliding
      box.animate?.([{ opacity: 0.4 }, { opacity: 1 }], {
        duration: 180,
        easing: "ease-out",
      });
      return;
    }
    const h = box.clientHeight;
    for (const element of elements) {
      const now = offsetOf(element);
      if (now > h || now + element.offsetHeight < 0) continue; // out of sight
      const from = tops.get(element.dataset.u || "");
      if (from === undefined)
        element.animate?.([{ opacity: 0 }, { opacity: 1 }], {
          duration: 200,
          easing: "ease-out",
        });
      else if (Math.abs(from - now) > 0.5)
        element.animate?.([{ transform: `translateY(${from - now}px)` }, { transform: "none" }], {
          duration: 200,
          easing: "ease-out",
        });
    }
  }, [results]);
  return chosen;
}
