import { br, d } from "./dom";
import { onScroll, sy } from "./scroll";

// ---- popovers: native [popover] (they work without JS); here they open under their button ----
// .popv[popover] is fixed (main.css), so the button's viewport rect is all it takes, whatever the
// page has scrolled (and wherever it scrolls: html.edge). Too little room below and more above: it
// opens upwards instead (by its bottom). Its height isn't known before it opens (and the patch
// extension fills it in its own beforetoggle, or later on a first press), so it is placed with the
// height it had last time, then again from its real one: a ResizeObserver on its children fires
// once they lay out (and when one is filled later), before that frame paints. Not on the popover
// itself: placing it sets its max-height, which would resize it again within the same frame (a
// "ResizeObserver loop" error). A scroll closes it.
const pops = d.querySelectorAll<HTMLElement>(".popv[popover]");
let popY = 0;
const place = (p: HTMLElement, b: Element, hgt: number) => {
  const a = br(b);
  const w = Math.min(340, innerWidth - 16);
  const below = innerHeight - a.bottom - 16;
  const up = below < hgt && a.top - 16 > below;
  const s = p.style;
  s.left = `${Math.max(8, Math.min(a.left, innerWidth - w - 8))}px`;
  s.top = up ? "auto" : `${a.bottom + 8}px`;
  s.bottom = up ? `${innerHeight - a.top + 8}px` : "auto";
  s.maxHeight = `${Math.max(160, up ? a.top - 16 : below)}px`;
  p.classList.toggle("up", up);
};
for (const p of pops) {
  let hgt = 0; // its content's height the last time it was open (0: not yet, so below)
  let by: Element | null = null; // the button that opened it
  const ro = new ResizeObserver(() => {
    const h = p.scrollHeight;
    if (!by || !h || h === hgt || !p.matches(":popover-open")) return;
    hgt = h;
    const was = p.classList.contains("up");
    place(p, by, h);
    // turned round while coming in: come in from the new side (its own duration and easing)
    const tr =
      was !== p.classList.contains("up") &&
      p
        .getAnimations()
        .find((a) => (a as CSSTransition).transitionProperty === "transform");
    if (tr) {
      const t = tr.effect?.getTiming();
      tr.cancel();
      p.animate(
        { transform: [`translateY(${was ? -6 : 6}px) scale(.97)`, "none"] },
        { duration: t?.duration as number, easing: t?.easing },
      );
    }
  });
  for (const c of p.children) ro.observe(c);
  p.addEventListener("beforetoggle", (e) => {
    if ((e as ToggleEvent).newState !== "open") return;
    by =
      (e as ToggleEvent & { source?: Element | null }).source ||
      d.querySelector(`[popovertarget="${p.id}"]`);
    if (!by) return;
    place(p, by, hgt);
    popY = sy();
  });
}
const popClose = () => {
  for (const p of pops) if (p.matches(":popover-open")) p.hidePopover();
};
onScroll(() => Math.abs(sy() - popY) > 8 && popClose());
addEventListener("resize", popClose, { passive: true });
