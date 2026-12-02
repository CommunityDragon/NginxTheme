// Home's next-patch card, sticky beside the feed

// the sticky column takes the card's height (--ch, home.css: before any scroll, a card taller than
// the window sticks by its bottom). Scrolling then moves its top with the page, held between
// 76px (below the nav) and its bottom 16px above the window's, so scrolling down shows the bottom
// and scrolling up the top: the card never stays stuck with its top under the nav
/** the highest the card's top goes: just below the nav */
const TOP_MAX = 76;
/** the least room under the card's bottom */
const BOTTOM_ROOM = 16;

/** the card followed and where its column was at the last move */
interface Followed {
  card?: HTMLElement;
  /** watches the card's size */
  observer?: ResizeObserver;
  /** the card's height (px) */
  height: number;
  /** scrollY at the last move */
  lastY: number;
  /** the column's top (px); NaN until read from its CSS */
  top: number;
}

const followed: Followed = { height: 0, lastY: 0, top: Number.NaN };

/** stops following: the card left the page (it unmounted, or the extension turned off) */
function release() {
  removeEventListener("scroll", move);
  removeEventListener("resize", move);
  followed.observer?.disconnect();
  followed.card = undefined;
  followed.observer = undefined;
}

/** the card's ref: follows it from its first render, and stops when it goes */
export const stick = (element: HTMLElement | null) => {
  if (!element) {
    release();
    return;
  }
  const column = element.parentElement;
  if (!column || element === followed.card) {
    return;
  }
  followed.observer?.disconnect();

  if (!followed.card) {
    followed.lastY = scrollY;
    addEventListener("scroll", move, { passive: true });
    addEventListener("resize", move);
  }
  followed.card = element;
  followed.top = Number.NaN;
  followed.observer = new ResizeObserver(() => fitColumn(element, column));
  followed.observer.observe(element);
};

/** the column takes the followed card's height (--ch) */
function fitColumn(element: HTMLElement, column: HTMLElement) {
  if (element !== followed.card) {
    return;
  }
  followed.height = element.offsetHeight;
  column.style.setProperty("--ch", `${followed.height}px`);
  move();
}

/** moves the column's top by the scroll since the last move, held between TOP_MAX and the
 *  window's bottom */
function move() {
  const column = followed.card?.parentElement;
  if (!column) {
    return;
  }

  if (Number.isNaN(followed.top)) {
    followed.top = Number.parseFloat(getComputedStyle(column).top) || TOP_MAX;
  }
  const lowest = innerHeight - followed.height - BOTTOM_ROOM;
  const newTop = Math.min(TOP_MAX, Math.max(lowest, followed.top + followed.lastY - scrollY));
  followed.lastY = scrollY;
  if (newTop === followed.top) {
    return;
  }
  followed.top = newTop;
  column.style.top = `${newTop}px`;
}
