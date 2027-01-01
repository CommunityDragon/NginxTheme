// The "/" key of the views with a field of their own.

/** "/" jumps to the first text field in `within`, or in the sheet that is open over it, instead of opening site search
 *  (Ctrl+K still opens it) */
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
      const sheets = within.querySelectorAll<HTMLElement>("dialog[open]");
      const top = sheets[sheets.length - 1] ?? within;
      top.querySelector<HTMLInputElement>("input:not([type=range], [type=checkbox])")?.focus();
    },
    { capture: true, signal },
  );
}
