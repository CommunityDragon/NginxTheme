// What a frame does while nobody sees it: it draws nothing, and after a while it gives back its place on the
// graphics card, of which a page has only a few.
import { signal } from "@preact/signals";
import { holdFrames } from "../../lib/viewer/frames";

/** a page is often scrolled back soon */
const REST_AFTER = 20_000;

export function watchSight(frame: Element) {
  /** the stage is there */
  const isAwake = signal(true);
  let isOnScreen = true;
  let rest = 0;

  function look() {
    const isSeen = isOnScreen && !document.hidden;
    holdFrames(!isSeen);
    clearTimeout(rest);
    if (isSeen) {
      isAwake.value = true;
    } else {
      rest = window.setTimeout(() => {
        isAwake.value = false;
      }, REST_AFTER);
    }
  }

  new IntersectionObserver((entries) => {
    isOnScreen = entries[entries.length - 1].isIntersecting;
    look();
  }).observe(frame);
  document.addEventListener("visibilitychange", look);
  return isAwake;
}
