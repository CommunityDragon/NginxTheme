// Home's next-patch card, sticky beside the feed

// the sticky column takes the card's height (--ch, home.css: before any scroll, a card taller than
// the window sticks by its bottom). Scrolling then moves its top with the page, held between
// 76px (below the nav) and its bottom 16px above the window's, so scrolling down shows the bottom
// and scrolling up the top: the card never stays stuck with its top under the nav
let card: HTMLElement | undefined;
let cardH = 0;
let lastY = 0;
let cardTop = Number.NaN;
const move = () => {
  const s = card?.parentElement;
  if (!s) return;
  if (Number.isNaN(cardTop)) cardTop = Number.parseFloat(getComputedStyle(s).top) || 76;
  const n = Math.min(76, Math.max(innerHeight - cardH - 16, cardTop + lastY - scrollY));
  lastY = scrollY;
  if (n === cardTop) return;
  cardTop = n;
  s.style.top = `${n}px`;
};
/** the card's ref: follows it from its first render */
export const stick = (e: HTMLElement | null) => {
  const c = e?.parentElement;
  if (!e || !c || e === card) return;
  if (!card) {
    lastY = scrollY;
    addEventListener("scroll", move, { passive: true });
    addEventListener("resize", move);
  }
  card = e;
  cardTop = Number.NaN;
  new ResizeObserver(() => {
    if (e !== card) return;
    cardH = e.offsetHeight;
    c.style.setProperty("--ch", `${cardH}px`);
    move();
  }).observe(e);
};
