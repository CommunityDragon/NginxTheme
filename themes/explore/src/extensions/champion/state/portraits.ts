// portraits load well ahead of the scroll and fade in over their placeholder once decoded: native
// lazy loading starts late on iPhone (and only once content-visibility lays a tile out), so a
// fast fling met empty tiles. The tiles are watched, not the images: a skipped tile's image has
// no layout to intersect. Root: the picker where it scrolls itself (desktop), else the page's
// scroller (#sc on iPhone Safari 26, whose clip would cut the margin short), else the viewport.
import { scroller } from "../../../core/scroll";

/** how far beyond the root's edges a tile's portrait starts loading */
const LOAD_AHEAD = "1500px 0px";

/** loads the portraits of the grid's tiles (a[data-src]) as they near the screen; returns the
 * cleanup */
export function watchPortraits(grid: HTMLElement) {
  const root = scrollRoot(grid);
  const observer = observeTiles(grid, root);

  // a fling outruns that margin where the network is slow (an iPhone on the move): the first
  // scroll with the picker on screen asks for the rest at once
  const scrollTarget = root || window;
  const loadAll = () => {
    if (!isOnScreen(grid)) {
      return;
    }
    scrollTarget.removeEventListener("scroll", loadAll);
    observer.disconnect();
    for (const tile of grid.querySelectorAll("a[data-src]")) {
      loadPortrait(tile);
    }
  };
  scrollTarget.addEventListener("scroll", loadAll, { passive: true });

  return () => {
    observer.disconnect();
    scrollTarget.removeEventListener("scroll", loadAll);
  };
}

/** the picker where it scrolls itself, else the page's scroller, else null: the viewport */
function scrollRoot(grid: HTMLElement) {
  const scrollBox = scroller();
  if (getComputedStyle(grid).overflowY !== "visible") {
    return grid;
  }
  return scrollBox instanceof HTMLElement ? scrollBox : null;
}

/** watches the tiles with no portrait yet, and loads each as it nears the root */
function observeTiles(grid: HTMLElement, root: HTMLElement | null) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          observer.unobserve(entry.target);
          loadPortrait(entry.target);
        }
      }
    },
    { root, rootMargin: LOAD_AHEAD },
  );
  for (const tile of grid.querySelectorAll<HTMLElement>("a[data-src]")) {
    if (!tile.querySelector("img[src]")) {
      observer.observe(tile);
    }
  }
  return observer;
}

/** whether any of the grid is on the screen */
function isOnScreen(grid: HTMLElement) {
  const rect = grid.getBoundingClientRect();
  return rect.bottom >= 0 && rect.top <= innerHeight;
}

/** sets the tile's image to its data-src, and shows it once decoded */
function loadPortrait(tile: Element) {
  const image = tile.querySelector("img");
  const url = (tile as HTMLElement).dataset.src;
  if (!image || !url || image.src) {
    return;
  }
  image.src = url;
  image.decode().then(
    () => image.classList.add("is-loaded"),
    () => {},
  );
}
