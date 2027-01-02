// Popover placement: native [popover] elements (they work without JS) open under their button here.
// main.ts imports it for that alone.

import { spendTap } from "../lib/close-outside";
import { onScroll, scrollTop } from "../lib/scroll";
import { doc, rectOf } from "./dom";

// .popover-menu[popover] is fixed (main.css), so the button's viewport rect is all it takes,
// whatever the page has scrolled (and wherever it scrolls: html.edge). Too little room below and
// more above: it opens upwards instead (by its bottom). Its height isn't known before it opens (and
// the patch extension fills it in its own beforetoggle, or later on a first press), so it is placed
// with the height it had last time, then again from its real one: a ResizeObserver on its children
// fires once they lay out (and when one is filled later), before that frame paints. Not on the
// popover itself: placing it sets its max-height, which would resize it again within the same frame
// (a "ResizeObserver loop" error). A scroll closes it.
const popovers = doc.querySelectorAll<HTMLElement>(".popover-menu[popover]");
let openScrollY = 0;

const place = (popover: HTMLElement, button: Element, height: number) => {
  const rect = rectOf(button);
  const w = Math.min(340, innerWidth - 16);
  const below = innerHeight - rect.bottom - 16;
  const opensUp = below < height && rect.top - 16 > below;
  const style = popover.style;
  style.left = `${Math.max(8, Math.min(rect.left, innerWidth - w - 8))}px`;
  style.top = opensUp ? "auto" : `${rect.bottom + 8}px`;
  style.bottom = opensUp ? `${innerHeight - rect.top + 8}px` : "auto";
  style.maxHeight = `${Math.max(160, opensUp ? rect.top - 16 : below)}px`;
  popover.classList.toggle("up", opensUp);
};

for (const popover of popovers) {
  let lastHeight = 0; // its content's height the last time it was open (0: not yet, so below)
  let opener: Element | null = null; // the button that opened it
  const resizeObserver = new ResizeObserver(() => {
    const h = popover.scrollHeight;
    if (!opener || !h || h === lastHeight || !popover.matches(":popover-open")) {
      return;
    }
    lastHeight = h;
    const wasUp = popover.classList.contains("up");
    place(popover, opener, h);

    // turned round while coming in: come in from the new side (its own duration and easing)
    const transition =
      wasUp !== popover.classList.contains("up") &&
      popover
        .getAnimations()
        .find((animation) => (animation as CSSTransition).transitionProperty === "transform");
    if (transition) {
      const timing = transition.effect?.getTiming();
      transition.cancel();
      popover.animate(
        { transform: [`translateY(${wasUp ? -6 : 6}px) scale(.97)`, "none"] },
        { duration: timing?.duration as number, easing: timing?.easing },
      );
    }
  });
  for (const child of popover.children) {
    resizeObserver.observe(child);
  }
  popover.addEventListener("beforetoggle", (e) => {
    if ((e as ToggleEvent).newState !== "open") {
      return;
    }
    opener =
      (e as ToggleEvent & { source?: Element | null }).source ||
      doc.querySelector(`[popovertarget="${popover.id}"]`);
    if (!opener) {
      return;
    }
    place(popover, opener, lastHeight);
    openScrollY = scrollTop();
  });
}

const closePopovers = () => {
  for (const popover of popovers) {
    if (popover.matches(":popover-open")) {
      popover.hidePopover();
    }
  }
};

onScroll(() => Math.abs(scrollTop() - openScrollY) > 8 && closePopovers());
addEventListener("resize", closePopovers, { passive: true });

doc.addEventListener("pointerdown", (press) => {
  const open = [...popovers].find((popover) => popover.matches(":popover-open"));
  const isOwn = (press.target as Element).closest(
    `#${open?.id}, [popovertarget="${open?.id}"]`,
  );
  if (open && !isOwn) {
    spendTap(press);
  }
});
