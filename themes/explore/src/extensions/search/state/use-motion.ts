import type { RefObject } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import type { Res, Row } from "./types";

/** Which row is chosen, and how rows move when new results arrive: the chosen row stays chosen
 *  wherever the new order put it (and keeps its place on screen), the others slide to their new
 *  places, and a mostly new list fades in once. Returns the chosen row's index. */
export function useMotion(
  rows: Row[],
  res: Res | null,
  empty: boolean,
  sel: number,
  setSel: (i: number) => void,
  list: RefObject<HTMLDivElement>,
): number {
  const n = rows.length;
  let cur = Math.min(sel, n - 1);
  const selUrl = useRef("");
  const re = res?.re || 0;
  const shownRes = useRef<Res | null>(null);
  const follow = useRef(-1);
  /** where each row sat (px below the list's top edge) just before new results replaced them */
  const flip = useRef<Map<string, number> | null>(null);
  if (res !== shownRes.current) {
    const old = shownRes.current;
    shownRes.current = res;
    flip.current = null;
    // the chosen row stays chosen wherever the new order put it
    if (selUrl.current) {
      const i = rows.findIndex((r) => r.url === selUrl.current);
      if (i >= 0 && i !== cur) follow.current = cur = i;
    }
    // more of the same results: note where the rows are on screen (the DOM still shows the old
    // ones) so the layout effect below can slide them to their new places
    const box = list.current;
    if (box && res && old && !empty && res.q === old.q && res.sc === old.sc) {
      const top = box.getBoundingClientRect().top;
      const at = new Map<string, number>();
      for (const el of box.querySelectorAll<HTMLElement>(".search-result[data-u]"))
        at.set(el.dataset.u || "", el.getBoundingClientRect().top - top);
      flip.current = at;
    }
  }
  selUrl.current = cur > 0 ? rows[cur]?.url || "" : "";
  const reSeen = useRef(re);
  useLayoutEffect(() => {
    if (follow.current >= 0) setSel(follow.current);
    follow.current = -1;
    const at = flip.current;
    flip.current = null;
    const faded = re !== reSeen.current;
    reSeen.current = re;
    const box = list.current;
    if (!box || !at) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const els = [...box.querySelectorAll<HTMLElement>(".search-result[data-u]")];
    for (const el of els) for (const a of el.getAnimations?.() ?? []) a.cancel();
    const top = box.getBoundingClientRect().top;
    const y = (el: HTMLElement) => el.getBoundingClientRect().top - top;
    // the chosen row keeps its place on screen: the list scrolls by as much as it moved
    const u = selUrl.current;
    const pin = u ? els.find((e) => e.dataset.u === u) : undefined;
    const was = at.get(u);
    if (pin && was !== undefined) box.scrollTop += y(pin) - was;
    if (still) return;
    if (faded) {
      // most rows changed: one soft fade instead of everything sliding
      box.animate?.([{ opacity: 0.4 }, { opacity: 1 }], {
        duration: 180,
        easing: "ease-out",
      });
      return;
    }
    const h = box.clientHeight;
    for (const el of els) {
      const now = y(el);
      if (now > h || now + el.offsetHeight < 0) continue; // out of sight
      const from = at.get(el.dataset.u || "");
      if (from === undefined)
        el.animate?.([{ opacity: 0 }, { opacity: 1 }], {
          duration: 200,
          easing: "ease-out",
        });
      else if (Math.abs(from - now) > 0.5)
        el.animate?.([{ transform: `translateY(${from - now}px)` }, { transform: "none" }], {
          duration: 200,
          easing: "ease-out",
        });
    }
  }, [res]);
  return cur;
}
