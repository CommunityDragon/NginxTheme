// Back (Android's, the iOS edge swipe) closes the sheet first: it holds one history entry (same
// URL) while open. Closed any other way, that entry is dropped again (skipTimer: its popstate is
// ours, nothing else needs to see it, and the page must not scroll for it).
// Search opened from the sheet takes its entry over (ms, marked with its URL: a copy another
// extension pushes under another URL is not it) instead of the sheet dropping it: Back then closes
// search, and no history traversal runs while search focuses its field (on iOS one blocked the
// page for up to a second as the keyboard came up). Once search has closed some other way, that
// entry repeats the page under it (ownsSearchEntry): the next menu reuses it, and a Back onto the
// page under it steps on to the entry before, so no press is lost.

/** the sheet's history entry */
export interface SheetHistory {
  /** the open sheet holds its history entry */
  readonly held: boolean;
  /** push (or take over) the sheet's entry as it opens */
  hold(): void;
  /** hand the entry over to search, opened from the sheet */
  adopt(): void;
  /** drop the entry again as the sheet closes */
  release(): void;
  /** the entry leaves with the page (a link replaced it): nothing to drop */
  forget(): void;
}

/** registers the capture-phase popstate listener; toggle opens or closes the sheet */
export function sheetHistory(phone: MediaQueryList, toggle: (open: boolean) => void): SheetHistory {
  const doc = document;
  let held = false;
  let skipTimer = 0;
  let heldUrl = "";
  let restore: ScrollRestoration = "auto";
  const onSearchEntry = () => history.state?.ms === location.href;
  let ownsSearchEntry = onSearchEntry();
  let searchEntryUrl = location.href;
  const otherState = () => {
    const state = history.state;
    const { mm, ms, ...rest } = state && typeof state === "object" ? state : ({} as never);
    return rest;
  };
  const hold = () => {
    if (held) return;
    if (onSearchEntry()) history.replaceState({ ...otherState(), mm: 1 }, "");
    else history.pushState({ ...otherState(), mm: 1 }, "");
    ownsSearchEntry = false;
    held = true;
    heldUrl = location.href;
  };
  const adopt = () => {
    if (!held || !history.state?.mm) return;
    history.replaceState({ ...otherState(), ms: location.href }, "");
    held = false;
    ownsSearchEntry = true;
    searchEntryUrl = location.href;
  };
  const back = () => {
    restore = history.scrollRestoration;
    history.scrollRestoration = "manual";
    clearTimeout(skipTimer);
    skipTimer = window.setTimeout(() => {
      skipTimer = 0;
      history.scrollRestoration = restore;
    }, 1000);
    history.back();
  };
  const release = () => {
    if (!held) return;
    held = false;
    if (history.state?.mm) back();
  };
  addEventListener(
    "popstate",
    (e) => {
      if (skipTimer) {
        clearTimeout(skipTimer);
        skipTimer = 0;
        history.scrollRestoration = restore;
        e.stopImmediatePropagation();
      } else if (held) {
        held = false;
        if (location.href === heldUrl) e.stopImmediatePropagation();
        toggle(false);
      } else if (onSearchEntry()) {
        // onto search's entry again (Back from a later one): the page as it stands
        ownsSearchEntry = true;
        searchEntryUrl = location.href;
      } else if (ownsSearchEntry) {
        ownsSearchEntry = false;
        // off it to another URL (a result in this folder sets #f=): an ordinary step
        if (location.href !== searchEntryUrl) return;
        e.stopImmediatePropagation();
        const closeButton = doc.querySelector<HTMLElement>(
          "#searchRoot .search-palette:not(.is-closing) .search-bar__close",
        );
        if (closeButton) closeButton.click();
        else history.back();
      } else if (history.state?.mm) {
        // Forward onto the entry a closed menu left behind: the menu again, as Back took it away.
        // With a dialog up (Settings, opened from the menu) or on a wide screen it is skipped
        // instead.
        e.stopImmediatePropagation();
        if (!phone.matches || doc.querySelector("dialog[open]")) back();
        else {
          held = true;
          heldUrl = location.href;
          toggle(true);
        }
      }
    },
    true,
  );
  return {
    get held() {
      return held;
    },
    hold,
    adopt,
    release,
    forget: () => {
      held = false;
    },
  };
}
