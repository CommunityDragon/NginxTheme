// Where the page is scrolled to: when another champion or item takes the place of this one, and for an
// address that ends in one of a champion's abilities (#ability-q).
import { useLayoutEffect } from "preact/hooks";

/** the site's bar stays over the page's top */
const BAR = 84;

/** up to the start of the view, when the page is further down than that */
export function toTop() {
  const start = document.getElementById("center");
  const above = start ? start.getBoundingClientRect().top - BAR : 0;
  if (above < 0) {
    window.scrollBy({ top: above, behavior: "instant" });
  }
}

/** back to where the page was left, once it is drawn again */
export function scrolledTo(place: number | undefined) {
  if (place !== undefined) {
    requestAnimationFrame(() => window.scrollTo({ top: place, behavior: "instant" }));
  }
}

/** the ability the address ends in comes into sight once the champion is drawn: when the browser
 *  looked for it there was none yet */
export function useAbilityInAddress() {
  useLayoutEffect(() => {
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);
}
