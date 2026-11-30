// phones: the picker is part of the page, so a pick far down glides up to the card's place at
// once, while the champion loads. A name opens the hero (main.css: 150px under the site's
// headline, 300px under a name), which moves everything below it. Out of sight above, the hero
// takes the picked name at the tap, in one step, and the scroll takes that growth up in the same
// frame, so the glide is aimed once and nothing has to move it later: Safari drops a programmatic
// scroll made while one glides (and applies an instant scrollBy twice, hence scrollTo throughout).
// Scroll anchoring stays off until the glide is over, else Chromium follows the card's growth with
// the grid in view and carries the glide past the card. A hero in view slides open with the
// champion instead, and a second look puts the card right.
import type { RefObject } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { scroller, scrollTop } from "../../../core/scroll";
import { heroName } from "./hero";

/** returns the tiles' click handler (it takes the picked name). side: the card's column;
 *  championId: the id of the card shown, once it is in; lang: the names' language */
export function usePickScroll(
  side: RefObject<HTMLElement>,
  championId: number | undefined,
  lang?: string,
) {
  const pickedByTap = useRef(false);
  const scrollToCard = () => {
    const rect = side.current?.getBoundingClientRect();
    if (!rect || (rect.top >= 56 && rect.top <= innerHeight / 2)) return;
    scroller().scrollTo({
      top: scrollTop() + rect.top - 72,
      behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "instant" : "smooth",
    });
  };
  const onPick = (name: string) => {
    pickedByTap.current = true;
    const column = side.current;
    const hero = document.getElementById("hero");
    const y = column?.getBoundingClientRect().top ?? 0;
    if (innerWidth > 860 || !column || !hero || (y >= 56 && y <= innerHeight / 2)) return;
    const scrollBox = scroller();
    const anchorElement = scrollBox instanceof HTMLElement ? scrollBox : document.documentElement;
    anchorElement.style.overflowAnchor = "none";
    if (hero.getBoundingClientRect().bottom <= 0) {
      pickedByTap.current = false;
      hero.style.transition = "none";
      heroName(name, lang);
      const moved = column.getBoundingClientRect().top - y;
      if (moved) scrollBox.scrollTo({ top: scrollTop() + moved, behavior: "instant" });
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          hero.style.transition = "";
        }),
      );
    }
    const goal = scrollTop() + column.getBoundingClientRect().top - 72;
    // from far down the picker most of the way is skipped and the last screen glides: a glide
    // over thousands of px shows bare page on a phone wherever it has not painted yet
    if (scrollTop() - goal > 2 * innerHeight)
      scrollBox.scrollTo({ top: goal + innerHeight, behavior: "instant" });
    scrollToCard();
    const endGlide = (e?: Event) => {
      if (e && Math.abs(scrollTop() - goal) > 2) return;
      scrollBox.removeEventListener("scrollend", endGlide);
      anchorElement.style.overflowAnchor = "";
    };
    scrollBox.addEventListener("scrollend", endGlide);
    setTimeout(endGlide, 3000);
  };
  useEffect(() => {
    if (!pickedByTap.current || championId === undefined || innerWidth > 860) return;
    pickedByTap.current = false;
    const hero = document.getElementById("hero");
    const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    Promise.all((hero?.getAnimations?.() || []).map((animation) => animation.finished))
      .catch(() => {})
      .then(nextFrame)
      .then(nextFrame)
      .then(scrollToCard);
  }, [championId]);
  return onPick;
}
