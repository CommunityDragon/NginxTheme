// Desktop: the sticky cards (aside#side, aside#details; main.css, top 76px) stay below the nav at
// the foot of the page. A sticky box cannot leave its grid row, so once the footer comes up a card
// taller than the room left above the row's end is pushed up under the nav; this shortens it to
// that room instead (it scrolls inside, as it does when taller than the screen). Only while the
// listing is the row's tallest item: a card that is itself the tallest sets the row, and shortening
// it would shorten the page under the reader, so that one just scrolls with the page as before.
// Started by the details extension (folder pages) and the side extension (every folder page and
// view on a wide screen), whichever comes first. fit() sets up, in order:
//   1. the refit on scroll and resize, and on cd:sel (a selection changes the details card)
//   2. a ResizeObserver on the layout, the center column and the cards
//   3. a first refit
import { onEvent, SELECTION_EVENT } from "./events";

const doc = document;
let armed = false;

/** keeps the sticky cards above the footer; once per page, later calls do nothing */
export function fit() {
  const layout = doc.getElementById("layout");
  const center = doc.getElementById("center");
  if (armed || !layout || !center) {
    return;
  }
  armed = true;

  const wideQuery = matchMedia("(min-width:861px)");
  const cards = [doc.getElementById("side"), doc.getElementById("details")].filter(
    (card): card is HTMLElement => card !== null,
  );
  const lastMax = new Map<HTMLElement, string>();
  const refit = () => {
    const padding = parseFloat(getComputedStyle(layout).paddingBottom);
    const end = layout.getBoundingClientRect().bottom - padding;
    // main.css caps both at 100vh - 92px
    const cap = innerHeight - 92;
    const naturalHeight = (card: HTMLElement) => Math.min(card.scrollHeight, cap);
    const canShorten =
      wideQuery.matches && cards.every((card) => naturalHeight(card) <= center.offsetHeight + 1);

    for (const card of cards) {
      const room = Math.floor(end - parseFloat(getComputedStyle(card).top));
      // below 160px it gives up and lets the page take it away
      const maxHeight = canShorten && room < naturalHeight(card) ? `${Math.max(room, 160)}px` : "";
      if (lastMax.get(card) !== maxHeight) {
        lastMax.set(card, maxHeight);
        card.style.maxHeight = maxHeight;
      }
    }
  };

  // core/scroll onScroll(), inlined: lib never imports core
  addEventListener("scroll", refit, { passive: true });
  addEventListener("resize", refit);
  onEvent(SELECTION_EVENT, refit);
  const resizeObserver = new ResizeObserver(refit);
  for (const box of [layout, center, ...cards]) {
    resizeObserver.observe(box);
  }
  refit();
}
