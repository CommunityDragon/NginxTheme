// The hook behind the chosen row and the rows' motion when new results arrive.
import type { RefObject } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import type { Row, ShownResults } from "./types";

/** the result rows on screen, by their url */
const ROW_SELECTOR = ".search-result[data-u]";
/** a mostly new list fades in from this opacity */
const FADE_FROM_OPACITY = 0.4;
/** a mostly new list fades in this way */
const FADE = { duration: 180, easing: "ease-out" };
/** a row slides (or a new one fades in) this way */
const SLIDE = { duration: 200, easing: "ease-out" };
/** moves smaller than this (in px) are not worth a slide */
const MIN_SLIDE_PX = 0.5;

/** what the motion follows */
export interface MotionInput {
  rows: Row[];
  results: ShownResults | null;
  /** the field is empty (the rows are recents) */
  empty: boolean;
  /** the row the keys or the pointer chose (an index), and how to choose another */
  selection: { index: number; choose: (index: number) => void };
  list: RefObject<HTMLDivElement>;
}

/** Which row is chosen, and how rows move when new results arrive: the chosen row stays chosen
 *  wherever the new order put it (and keeps its place on screen), the others slide to their new
 *  places, and a mostly new list fades in once. Returns the chosen row's index. */
export function useMotion({ rows, results, empty, selection, list }: MotionInput) {
  let chosen = Math.min(selection.index, rows.length - 1);
  const chosenUrl = useRef("");
  const fadeCount = results?.fadeCount || 0;
  const shownResults = useRef<ShownResults | null>(null);
  const followTo = useRef(-1);
  /** where each row sat (px below the list's top edge) just before new results replaced them */
  const oldTops = useRef<Map<string, number> | null>(null);

  if (results !== shownResults.current) {
    const previous = shownResults.current;
    shownResults.current = results;
    // the chosen row stays chosen wherever the new order put it
    const followed = followChosen(rows, chosenUrl.current, chosen);
    if (followed !== chosen) {
      chosen = followed;
      followTo.current = followed;
    }
    // more of the same results: note where the rows are on screen (the DOM still shows the old
    // ones) so the layout effect below can slide them to their new places
    const box = list.current;
    const isMoreOfSame = !empty && isSameSearch(results, previous);
    oldTops.current = box && isMoreOfSame ? rowTops(box) : null;
  }

  chosenUrl.current = chosen > 0 ? rows[chosen]?.url || "" : "";
  const fadeCountSeen = useRef(fadeCount);
  useLayoutEffect(() => {
    if (followTo.current >= 0) {
      selection.choose(followTo.current);
    }
    followTo.current = -1;
    const tops = oldTops.current;
    oldTops.current = null;
    const faded = fadeCount !== fadeCountSeen.current;
    fadeCountSeen.current = fadeCount;
    const box = list.current;
    if (box && tops) {
      moveRows(box, { oldTops: tops, chosenUrl: chosenUrl.current, faded });
    }
  }, [results]);

  return chosen;
}

/** the chosen row's index among the new rows (found by its url), else chosen as it was */
function followChosen(rows: Row[], url: string, chosen: number) {
  if (url === "") {
    return chosen;
  }
  const index = rows.findIndex((row) => row.url === url);
  return index >= 0 ? index : chosen;
}

/** both results answer the same text in the same folder */
function isSameSearch(results: ShownResults | null, previous: ShownResults | null) {
  if (!results || !previous) {
    return false;
  }
  return results.query === previous.query && results.folder === previous.folder;
}

/** where each result row sits now, px below the list's top edge, by url */
function rowTops(box: HTMLElement) {
  const top = box.getBoundingClientRect().top;
  const tops = new Map<string, number>();
  for (const element of box.querySelectorAll<HTMLElement>(ROW_SELECTOR)) {
    tops.set(element.dataset.u || "", element.getBoundingClientRect().top - top);
  }
  return tops;
}

/** how the rows got here */
interface Change {
  /** where each row sat before, by url */
  oldTops: Map<string, number>;
  /** the chosen row's url ("" for the first row) */
  chosenUrl: string;
  /** a new order replaced most of the rows */
  faded: boolean;
}

/** the rows on screen and where they sit now (px below the list's top edge) */
interface Placed {
  box: HTMLElement;
  elements: HTMLElement[];
  offsetOf: (element: HTMLElement) => number;
}

// the rows from their old places to their new ones: the chosen row keeps its place on screen; then
// (unless motion is reduced) a mostly new list fades in once, or the rows slide
function moveRows(box: HTMLElement, change: Change) {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const elements = [...box.querySelectorAll<HTMLElement>(ROW_SELECTOR)];
  for (const element of elements) {
    for (const animation of element.getAnimations?.() ?? []) {
      animation.cancel();
    }
  }

  const top = box.getBoundingClientRect().top;
  const placed: Placed = {
    box,
    elements,
    offsetOf: (element) => element.getBoundingClientRect().top - top,
  };
  keepChosenPlace(placed, change);

  if (reducedMotion) {
    return;
  }
  if (change.faded) {
    // most rows changed: one soft fade instead of everything sliding
    box.animate?.([{ opacity: FADE_FROM_OPACITY }, { opacity: 1 }], FADE);
    return;
  }
  slideRows(placed, change.oldTops);
}

/** the list scrolls by as much as the chosen row moved */
function keepChosenPlace({ box, elements, offsetOf }: Placed, { oldTops, chosenUrl }: Change) {
  const chosenRow = chosenUrl
    ? elements.find((element) => element.dataset.u === chosenUrl)
    : undefined;
  const wasAt = oldTops.get(chosenUrl);
  if (chosenRow && wasAt !== undefined) {
    box.scrollTop += offsetOf(chosenRow) - wasAt;
  }
}

/** the rows in sight slide from their old places; new ones fade in */
function slideRows({ box, elements, offsetOf }: Placed, oldTops: Map<string, number>) {
  const height = box.clientHeight;
  for (const element of elements) {
    const now = offsetOf(element);
    const isOutOfSight = now > height || now + element.offsetHeight < 0;
    if (isOutOfSight) {
      continue;
    }
    const from = oldTops.get(element.dataset.u || "");
    if (from === undefined) {
      element.animate?.([{ opacity: 0 }, { opacity: 1 }], SLIDE);
    } else if (Math.abs(from - now) > MIN_SLIDE_PX) {
      element.animate?.(
        [{ transform: `translateY(${from - now}px)` }, { transform: "none" }],
        SLIDE,
      );
    }
  }
}
