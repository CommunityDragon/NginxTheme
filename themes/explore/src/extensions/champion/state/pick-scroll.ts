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

/** wider than this, the picker scrolls itself beside the card: no glide */
const PHONE_MAX_WIDTH = 860;
/** a card whose top is between this and half the screen is in place already */
const CARD_TOP_MIN = 56;
/** where a glide puts the card's top */
const CARD_TOP = 72;
/** a glide that ends within this of its goal is over */
const GLIDE_SLACK = 2;
/** a glide that never reports its end is taken as over after this */
const GLIDE_MAX_MS = 3000;

/** returns the tiles' click handler (it takes the picked name). side: the card's column;
 *  championId: the id of the card shown, once it is in; lang: the names' language */
export function usePickScroll(
  side: RefObject<HTMLElement>,
  championId: number | undefined,
  lang?: string,
) {
  const pickedByTap = useRef(false);

  function onPick(name: string) {
    pickedByTap.current = true;
    const column = side.current;
    const hero = document.getElementById("hero");
    const columnTop = column?.getBoundingClientRect().top ?? 0;
    if (innerWidth > PHONE_MAX_WIDTH || !column || !hero || isInPlace(columnTop)) {
      return;
    }

    const scrollBox = scroller();
    const anchorElement = scrollBox instanceof HTMLElement ? scrollBox : document.documentElement;
    anchorElement.style.overflowAnchor = "none";
    if (hero.getBoundingClientRect().bottom <= 0) {
      pickedByTap.current = false;
      openHeroAtTap(hero, name, lang);
      takeUpGrowth(column, columnTop, scrollBox);
    }
    glideToCard(column, scrollBox, anchorElement);
  }

  useEffect(() => {
    if (!pickedByTap.current || championId === undefined || innerWidth > PHONE_MAX_WIDTH) {
      return;
    }
    pickedByTap.current = false;
    afterHeroMoves().then(() => scrollToCard(side.current));
  }, [championId]);

  return onPick;
}

/** whether a card whose top is here needs no scroll */
function isInPlace(top: number) {
  return top >= CARD_TOP_MIN && top <= innerHeight / 2;
}

/** the hero takes the picked name in one step: its transition stays off for two frames */
function openHeroAtTap(hero: HTMLElement, name: string, lang: string | undefined) {
  hero.style.transition = "none";
  heroName(name, lang);
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      hero.style.transition = "";
    }),
  );
}

/** scrolls by what the hero's growth moved the card's column, in the same frame */
function takeUpGrowth(column: HTMLElement, columnTop: number, scrollBox: HTMLElement | Window) {
  const moved = column.getBoundingClientRect().top - columnTop;
  if (moved) {
    scrollBox.scrollTo({ top: scrollTop() + moved, behavior: "instant" });
  }
}

/** glides to the card, then turns scroll anchoring back on */
function glideToCard(column: HTMLElement, scrollBox: HTMLElement | Window, anchor: HTMLElement) {
  const goal = scrollTop() + column.getBoundingClientRect().top - CARD_TOP;
  // from far down the picker most of the way is skipped and the last screen glides: a glide
  // over thousands of px shows bare page on a phone wherever it has not painted yet
  if (scrollTop() - goal > 2 * innerHeight) {
    scrollBox.scrollTo({ top: goal + innerHeight, behavior: "instant" });
  }
  scrollToCard(column);

  const endGlide = (e?: Event) => {
    if (e && Math.abs(scrollTop() - goal) > GLIDE_SLACK) {
      return;
    }
    scrollBox.removeEventListener("scrollend", endGlide);
    anchor.style.overflowAnchor = "";
  };
  scrollBox.addEventListener("scrollend", endGlide);
  setTimeout(endGlide, GLIDE_MAX_MS);
}

/** scrolls the card's column into place, unless it is there already */
function scrollToCard(column: HTMLElement | null) {
  const rect = column?.getBoundingClientRect();
  if (!rect || isInPlace(rect.top)) {
    return;
  }
  scroller().scrollTo({
    top: scrollTop() + rect.top - CARD_TOP,
    behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "instant" : "smooth",
  });
}

/** resolves two frames after the hero's running animations end */
function afterHeroMoves() {
  const hero = document.getElementById("hero");
  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  return Promise.all((hero?.getAnimations?.() ?? []).map((animation) => animation.finished))
    .catch(() => {})
    .then(nextFrame)
    .then(nextFrame);
}
