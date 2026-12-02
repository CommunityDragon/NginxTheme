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

/** how long our own Back may take to arrive before its popstate counts as someone else's */
const OWN_BACK_MS = 1000;

/** registers the capture-phase popstate listener; toggle opens or closes the sheet. Turned off
 *  (signal), an open sheet drops its entry and the listener goes (after the entry's own Back) */
export function sheetHistory(
  phone: MediaQueryList,
  toggle: (open: boolean) => void,
  signal: AbortSignal,
): SheetHistory {
  // the sheet's own entry
  let held = false;
  let heldUrl = "";

  // search's entry, taken over from the sheet
  let ownsSearchEntry = onSearchEntry();
  let searchEntryUrl = location.href;

  // a Back of our own, that nothing else should see
  let skipTimer = 0;
  let restore: ScrollRestoration = "auto";
  let stopped = false;

  function hold() {
    if (held) {
      return;
    }
    pushSheetEntry();
    ownsSearchEntry = false;
    markHeld();
  }

  function adopt() {
    if (!held || !history.state?.mm) {
      return;
    }
    history.replaceState({ ...otherState(), ms: location.href }, "");
    held = false;
    takeSearchEntry();
  }

  function release() {
    if (!held) {
      return;
    }
    held = false;
    if (history.state?.mm) {
      back();
    }
  }

  function onPopState(e: PopStateEvent) {
    if (skipTimer) {
      endSkip();
      e.stopImmediatePropagation();
    } else if (held) {
      closeByBack(e);
    } else if (onSearchEntry()) {
      // onto search's entry again (Back from a later one): the page as it stands
      takeSearchEntry();
    } else if (ownsSearchEntry) {
      leaveSearchEntry(e);
    } else if (history.state?.mm) {
      reopenByForward(e);
    }
  }

  function closeByBack(e: PopStateEvent) {
    held = false;
    if (location.href === heldUrl) {
      e.stopImmediatePropagation();
    }
    toggle(false);
  }

  function leaveSearchEntry(e: PopStateEvent) {
    ownsSearchEntry = false;
    // off it to another URL (a result in this folder sets #f=): an ordinary step
    if (location.href !== searchEntryUrl) {
      return;
    }
    e.stopImmediatePropagation();
    closeSearch();
  }

  // Forward onto the entry a closed menu left behind: the menu again, as Back took it away. With a
  // dialog up (Settings, opened from the menu) or on a wide screen it is skipped instead.
  function reopenByForward(e: PopStateEvent) {
    e.stopImmediatePropagation();
    if (!phone.matches || document.querySelector("dialog[open]")) {
      back();
    } else {
      markHeld();
      toggle(true);
    }
  }

  function markHeld() {
    held = true;
    heldUrl = location.href;
  }

  function takeSearchEntry() {
    ownsSearchEntry = true;
    searchEntryUrl = location.href;
  }

  function back() {
    restore = history.scrollRestoration;
    history.scrollRestoration = "manual";
    clearTimeout(skipTimer);
    skipTimer = window.setTimeout(endSkip, OWN_BACK_MS);
    history.back();
  }

  function endSkip() {
    clearTimeout(skipTimer);
    skipTimer = 0;
    history.scrollRestoration = restore;
    if (stopped) {
      removeEventListener("popstate", onPopState, true);
    }
  }

  addEventListener("popstate", onPopState, true);
  signal.addEventListener(
    "abort",
    () => {
      stopped = true;
      release();
      // our own Back is still on its way: its popstate must not reach anyone else
      if (!skipTimer) {
        removeEventListener("popstate", onPopState, true);
      }
    },
    { once: true },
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

function onSearchEntry() {
  return history.state?.ms === location.href;
}

/** the history.state keys of others (search's ms, the sheet's mm left out) */
function otherState() {
  const state = history.state;
  const { mm, ms, ...rest } = state && typeof state === "object" ? state : ({} as never);
  return rest;
}

/** the sheet's entry: search's entry taken over, else a new one */
function pushSheetEntry() {
  if (onSearchEntry()) {
    history.replaceState({ ...otherState(), mm: 1 }, "");
  } else {
    history.pushState({ ...otherState(), mm: 1 }, "");
  }
}

/** search closes the way its own close button does; without its palette open, Back goes on */
function closeSearch() {
  const closeButton = document.querySelector<HTMLElement>(
    "#searchRoot .search-palette:not(.is-closing) .search-bar__close",
  );
  if (closeButton) {
    closeButton.click();
  } else {
    history.back();
  }
}
