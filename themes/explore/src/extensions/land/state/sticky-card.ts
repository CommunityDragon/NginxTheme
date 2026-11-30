// Home's next-patch card, sticky beside the feed

// the sticky column takes the card's height (--ch, home.css: before any scroll, a card taller than
// the window sticks by its bottom). Scrolling then moves its top with the page, held between
// 76px (below the nav) and its bottom 16px above the window's, so scrolling down shows the bottom
// and scrolling up the top: the card never stays stuck with its top under the nav
let card: HTMLElement | undefined;
let cardHeight = 0;
let lastY = 0;
let cardTop = Number.NaN;
const move = () => {
  const column = card?.parentElement;
  if (!column) return;
  if (Number.isNaN(cardTop)) cardTop = Number.parseFloat(getComputedStyle(column).top) || 76;
  const newTop = Math.min(76, Math.max(innerHeight - cardHeight - 16, cardTop + lastY - scrollY));
  lastY = scrollY;
  if (newTop === cardTop) return;
  cardTop = newTop;
  column.style.top = `${newTop}px`;
};
/** the card's ref: follows it from its first render */
export const stick = (element: HTMLElement | null) => {
  const column = element?.parentElement;
  if (!element || !column || element === card) return;
  if (!card) {
    lastY = scrollY;
    addEventListener("scroll", move, { passive: true });
    addEventListener("resize", move);
  }
  card = element;
  cardTop = Number.NaN;
  new ResizeObserver(() => {
    if (element !== card) return;
    cardHeight = element.offsetHeight;
    column.style.setProperty("--ch", `${cardHeight}px`);
    move();
  }).observe(element);
};
