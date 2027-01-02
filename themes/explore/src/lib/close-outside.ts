// Something that opens over the page and closes like a menu.

/** A finger beside something that is open closes it and does nothing else, as on the phone's own menus: the click that
 *  belongs to this press reaches nothing. A mouse goes on to what it points at */
export function spendTap(press: PointerEvent) {
  if (press.pointerType !== "touch") {
    return;
  }
  const over = new AbortController();
  const options = { capture: true, signal: over.signal };
  const spend = (click: Event) => {
    click.preventDefault();
    click.stopImmediatePropagation();
    over.abort();
  };
  addEventListener("click", spend, options);
  addEventListener("pointerdown", () => over.abort(), options);
}

/** runs `close` on Escape and on a press outside the box, until the function it returns is called */
export function closeOutside(box: HTMLElement | null, close: () => void) {
  const gone = new AbortController();
  const { signal } = gone;

  document.addEventListener(
    "pointerdown",
    (e) => {
      if (!box?.contains(e.target as Node)) {
        spendTap(e);
        close();
      }
    },
    { signal },
  );
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape") {
        // a sheet that the box stands in stays
        e.preventDefault();
        close();
        box?.querySelector("button")?.focus();
      }
    },
    { signal },
  );
  return () => gone.abort();
}
