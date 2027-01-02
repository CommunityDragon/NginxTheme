// phones: the picker is under the card, so a pick far down goes up to the card once that is there
import type { RefObject } from "preact";
import { useEffect, useRef } from "preact/hooks";

/** wider than this, the card stands beside the picker */
const PHONE = "(max-width: 860px)";

/** returns the tiles' click handler. side: the card's column; championId: the id of the card shown, once it is in */
export function usePickScroll(side: RefObject<HTMLElement>, championId: number | undefined) {
  const isPicked = useRef(false);
  useEffect(() => {
    if (isPicked.current && championId !== undefined && matchMedia(PHONE).matches) {
      const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
      side.current?.scrollIntoView({ behavior: isStill ? "instant" : "smooth" });
    }
    isPicked.current = false;
  }, [championId]);
  return () => {
    isPicked.current = true;
  };
}
