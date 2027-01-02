// The page under something that covers it (a sheet, the search) stays still without a scroll bar jump.

/** what covers the page now: the search can open over a sheet */
const covers = new Set<object>();
let saved: { overflow: string; scrollbarGutter: string; scrollY: number } | null = null;

const isField = (target: EventTarget | null) =>
  target instanceof Element && target.matches("input, textarea, select");

/** how far the page is scrolled, for the sheets that hang on it (styles/tearsheet.css). The phone scrolls it all the
 *  same: to where it was before a reload, and for a field over the keyboard */
function follow() {
  document.documentElement.style.setProperty("--page-y", `${scrollY}px`);
  if (saved && !isField(document.activeElement)) {
    saved.scrollY = scrollY;
  }
}

/** lower than this (px) it is no keyboard, but Safari's own bar */
const KEYBOARD_MIN = 120;

/** how high the keyboard stands over the sheets (--keyboard), so that their last row can be scrolled out from under it */
function measureKeyboard() {
  const hidden = innerHeight - (visualViewport?.height ?? innerHeight);
  const isKeyboard = hidden > KEYBOARD_MIN && visualViewport?.scale === 1;
  document.documentElement.style.setProperty("--keyboard", isKeyboard ? `${hidden}px` : "0px");
}

/** the keyboard leaves: back to where it was before */
function stopTyping({ relatedTarget }: FocusEvent) {
  if (saved && !isField(relatedTarget) && Math.abs(scrollY - saved.scrollY) > 1) {
    scrollTo(0, saved.scrollY);
    follow();
  }
}

/** locks the page while `cover` is up; or (isLocked = false) puts it back as it was once nothing covers it */
export function lockPage(cover: object, isLocked: boolean) {
  const root = document.documentElement;
  if (isLocked) {
    covers.add(cover);
  } else {
    covers.delete(cover);
  }

  if (covers.size > 0 && !saved) {
    saved = {
      overflow: root.style.overflow,
      scrollbarGutter: root.style.scrollbarGutter,
      scrollY,
    };
    follow();
    addEventListener("scroll", follow, { passive: true });
    addEventListener("focusout", stopTyping);
    visualViewport?.addEventListener("resize", measureKeyboard);
    if (innerWidth > root.clientWidth) {
      root.style.scrollbarGutter = "stable";
    }
    root.style.overflow = "hidden";
  } else if (covers.size === 0 && saved) {
    const previous = saved;
    saved = null;
    removeEventListener("scroll", follow);
    removeEventListener("focusout", stopTyping);
    visualViewport?.removeEventListener("resize", measureKeyboard);
    root.style.removeProperty("--keyboard");
    root.style.overflow = previous.overflow;
    root.style.scrollbarGutter = previous.scrollbarGutter;
    if (Math.abs(scrollY - previous.scrollY) > 1) {
      scrollTo(0, previous.scrollY);
    }
  }
}
