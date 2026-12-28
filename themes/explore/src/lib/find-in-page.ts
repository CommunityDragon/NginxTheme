// The browser's own search in the page (Ctrl+F), which only finds what is in the page: the windowed
// views (vlist, grid) put everything in when the reader opens it.

/** calls `showAll` once, before the browser opens its search (Ctrl+F, Cmd+F or F3) */
export function onFindInPage(showAll: () => void, signal: AbortSignal) {
  const listening = new AbortController();
  const listener = (event: KeyboardEvent) => {
    const isCtrlF = (event.ctrlKey || event.metaKey) && !event.altKey && /^f$/i.test(event.key);
    if (isCtrlF || event.key === "F3") {
      listening.abort();
      showAll();
    }
  };
  addEventListener("keydown", listener, {
    capture: true,
    signal: AbortSignal.any([listening.signal, signal]),
  });
}
