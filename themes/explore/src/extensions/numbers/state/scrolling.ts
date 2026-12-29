// An address can end in one of a champion's abilities (#ability-q).
import { useLayoutEffect } from "preact/hooks";

/** the ability comes into sight once the champion is drawn: when the browser looked for it there was
 *  none yet */
export function useAbilityInAddress() {
  useLayoutEffect(() => {
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);
}
