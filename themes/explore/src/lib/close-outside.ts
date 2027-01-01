// Something that opens over the page and closes like a menu.

/** runs `close` on Escape and on a press outside the box, until the function it returns is called */
export function closeOutside(box: HTMLElement | null, close: () => void) {
  const gone = new AbortController();
  const { signal } = gone;

  document.addEventListener(
    "pointerdown",
    (e) => {
      if (!box?.contains(e.target as Node)) {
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
