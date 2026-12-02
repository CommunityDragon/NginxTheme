// What this extension changes on core's own elements, put back when it turns off.

/** remembers these attributes of the element as they are now and puts them back (an absent one
 *  removed again) when the signal aborts */
export function restoreAttributes(signal: AbortSignal, element: Element | null, names: string[]) {
  if (!element) {
    return;
  }
  const saved = names.map((name) => [name, element.getAttribute(name)] as const);
  signal.addEventListener(
    "abort",
    () => {
      for (const [name, value] of saved) {
        if (value === null) {
          element.removeAttribute(name);
        } else {
          element.setAttribute(name, value);
        }
      }
    },
    { once: true },
  );
}

/** runs undo when the signal aborts (at once when it already has) */
export function onAbort(signal: AbortSignal, undo: () => void) {
  if (signal.aborted) {
    undo();
  } else {
    signal.addEventListener("abort", undo, { once: true });
  }
}
