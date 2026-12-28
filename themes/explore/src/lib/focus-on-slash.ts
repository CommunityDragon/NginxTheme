// The "/" key of the views with a field of their own.

/** "/" jumps to the first text field in `within` instead of opening site search (Ctrl+K still opens it) */
export function focusOnSlash(within: HTMLElement, signal: AbortSignal) {
  addEventListener(
    "keydown",
    (e) => {
      const isTyping = (e.target as Element).closest?.("input,textarea,select,[contenteditable]");
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || isTyping) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      within.querySelector("input")?.focus();
    },
    { capture: true, signal },
  );
}
