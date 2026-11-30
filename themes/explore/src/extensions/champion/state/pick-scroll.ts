// phones: the picker is part of the page, so a pick far down glides up to the card's place at
// once, while the champion loads. A name opens the hero (main.css: 150px under the site's
// headline, 300px under a name), which moves everything below it. Out of sight above, the hero
// takes the picked name at the tap, in one step, and the scroll takes that growth up in the same
// frame, so the glide is aimed once and nothing has to move it later: Safari drops a programmatic
// scroll made while one glides (and applies an instant scrollBy twice, hence scrollTo throughout).
// Scroll anchoring stays off until the glide is over, else
// Chromium follows the card's growth with the grid in view and carries the glide past the card.
// A hero in view slides open with the champion instead, and a second look puts the card right.
import type { RefObject } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { scroller, scrollTop } from "../../../core/scroll";
import { heroName } from "./hero";

/** returns the tiles' click handler (it takes the picked name). side: the card's column;
 * champion: the id of the card shown, once it is in; lang: the names' language */
export function usePickScroll(
  side: RefObject<HTMLElement>,
  champion: number | undefined,
  lang?: string,
) {
  const tap = useRef(false);
  const bring = () => {
    const r = side.current?.getBoundingClientRect();
    if (!r || (r.top >= 56 && r.top <= innerHeight / 2)) return;
    scroller().scrollTo({
      top: scrollTop() + r.top - 72,
      behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "instant" : "smooth",
    });
  };
  const pick = (name: string) => {
    tap.current = true;
    const s = side.current;
    const hero = document.getElementById("hero");
    const y = s?.getBoundingClientRect().top ?? 0;
    if (innerWidth > 860 || !s || !hero || (y >= 56 && y <= innerHeight / 2)) return;
    const sc = scroller();
    const se = sc instanceof HTMLElement ? sc : document.documentElement;
    se.style.overflowAnchor = "none";
    if (hero.getBoundingClientRect().bottom <= 0) {
      tap.current = false;
      hero.style.transition = "none";
      heroName(name, lang);
      const moved = s.getBoundingClientRect().top - y;
      if (moved) sc.scrollTo({ top: scrollTop() + moved, behavior: "instant" });
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          hero.style.transition = "";
        }),
      );
    }
    const goal = scrollTop() + s.getBoundingClientRect().top - 72;
    // from far down the picker most of the way is skipped and the last screen glides: a glide
    // over thousands of px shows bare page on a phone wherever it has not painted yet
    if (scrollTop() - goal > 2 * innerHeight)
      sc.scrollTo({ top: goal + innerHeight, behavior: "instant" });
    bring();
    const over = (e?: Event) => {
      if (e && Math.abs(scrollTop() - goal) > 2) return;
      sc.removeEventListener("scrollend", over);
      se.style.overflowAnchor = "";
    };
    sc.addEventListener("scrollend", over);
    setTimeout(over, 3000);
  };
  useEffect(() => {
    if (!tap.current || champion === undefined || innerWidth > 860) return;
    tap.current = false;
    const hero = document.getElementById("hero");
    const frame = () => new Promise((f) => requestAnimationFrame(f));
    Promise.all((hero?.getAnimations?.() || []).map((x) => x.finished))
      .catch(() => {})
      .then(frame)
      .then(frame)
      .then(bring);
  }, [champion]);
  return pick;
}
