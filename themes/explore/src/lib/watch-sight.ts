// What draws only what is near the window looks again at every scroll, resize and end of a movement.
// A page can have hundreds of such lists. They share one listener, so that all measure first and all
// draw afterwards: one after the other, each would make the browser lay out the whole page again.

const looks = new Set<() => void>();
/** the lists whose size is watched, each with its look */
const boxes = new Map<Element, () => void>();
const CAPTURED = { capture: true, passive: true };

function lookAll() {
  for (const look of looks) {
    look();
  }
}

/** made with the first list: the page is also built where there is no window */
let sizes: ResizeObserver | undefined;

function start() {
  window.addEventListener("scroll", lookAll, CAPTURED);
  window.addEventListener("resize", lookAll);
  // what slid in has its place now
  window.addEventListener("animationend", lookAll, CAPTURED);
  sizes ??= new ResizeObserver((changes) => {
    for (const { target } of changes) {
      boxes.get(target)?.();
    }
  });
}

function stop() {
  window.removeEventListener("scroll", lookAll, CAPTURED);
  window.removeEventListener("resize", lookAll);
  window.removeEventListener("animationend", lookAll, CAPTURED);
}

/** calls `look` whenever what is in sight may be something else; `look` measures and sets a state.
 *  Returns what ends it. */
export function watchSight(box: Element, look: () => void) {
  if (!looks.size) {
    start();
  }
  looks.add(look);
  boxes.set(box, look);
  sizes?.observe(box);

  return () => {
    looks.delete(look);
    boxes.delete(box);
    sizes?.unobserve(box);
    if (!looks.size) {
      stop();
    }
  };
}
