// Where on the page something is: an ability the address ends in (#ability-q), and the year of a history
// that is in sight.

import { useEffect, useLayoutEffect, useState } from "preact/hooks";
import { pageAddress } from "../../../lib/page-address";

/** the ability comes into sight once the champion is drawn: when the browser looked for it there was
 *  none yet */
export function useAbilityInAddress() {
  useLayoutEffect(() => {
    document.getElementById(pageAddress.now().hash.slice(1))?.scrollIntoView();
  }, []);
}

/** the id of a year's part of the list */
export const yearId = (year: number) => `year-${year}`;

/** the strip just below the bar with the years, which stays at the top of the sheet */
const READING_LINE = "-80px 0px -60% 0px";

/** the newest of the years that are being read, as the page scrolls */
export function useYearInSight(years: number[]) {
  const [inSight, setInSight] = useState<number>();
  const all = years.join();
  useEffect(() => {
    const seen = new Set<number>();
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          const year = Number(target.id.split("-")[1]);
          if (isIntersecting) {
            seen.add(year);
          } else {
            seen.delete(year);
          }
        }
        setInSight(seen.size > 0 ? Math.max(...seen) : undefined);
      },
      {
        root: document.querySelector(".tearsheet[open] .tearsheet__body"),
        rootMargin: READING_LINE,
      },
    );

    for (const year of all.split(",")) {
      const part = document.getElementById(yearId(Number(year)));
      if (part) {
        watcher.observe(part);
      }
    }
    return () => watcher.disconnect();
  }, [all]);
  return inSight;
}
