// Back (Android's, the iOS edge swipe) closes the sheet first: it holds one history entry (same
// URL) while open. Closed any other way, that entry is dropped again (skip: its popstate is ours,
// nothing else needs to see it, and the page must not scroll for it).
// Search opened from the sheet takes its entry over (ms, marked with its URL: a copy another
// extension pushes under another URL is not it) instead of the sheet dropping it: Back then closes
// search, and no history traversal runs while search focuses its field (on iOS one blocked the
// page for up to a second as the keyboard came up). Once search has closed some other way, that
// entry repeats the page under it (own): the next menu reuses it, and a Back onto the page under
// it steps on to the entry before, so no press is lost.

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
export function sheetHistory(phone: MediaQueryList, toggle: (on: boolean) => void): SheetHistory {
  const d = document;
  let held = false;
  let skip = 0;
  let at = "";
  let restore: ScrollRestoration = "auto";
  const mine = () => history.state?.ms === location.href;
  let own = mine();
  let ownAt = location.href;
  const st = () => {
    const s = history.state;
    const { mm, ms, ...o } = s && typeof s === "object" ? s : ({} as never);
    return o;
  };
  const hold = () => {
    if (held) return;
    if (mine()) history.replaceState({ ...st(), mm: 1 }, "");
    else history.pushState({ ...st(), mm: 1 }, "");
    own = false;
    held = true;
    at = location.href;
  };
  const adopt = () => {
    if (!held || !history.state?.mm) return;
    history.replaceState({ ...st(), ms: location.href }, "");
    held = false;
    own = true;
    ownAt = location.href;
  };
  const back = () => {
    restore = history.scrollRestoration;
    history.scrollRestoration = "manual";
    clearTimeout(skip);
    skip = window.setTimeout(() => {
      skip = 0;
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
      if (skip) {
        clearTimeout(skip);
        skip = 0;
        history.scrollRestoration = restore;
        e.stopImmediatePropagation();
      } else if (held) {
        held = false;
        if (location.href === at) e.stopImmediatePropagation();
        toggle(false);
      } else if (mine()) {
        // onto search's entry again (Back from a later one): the page as it stands
        own = true;
        ownAt = location.href;
      } else if (own) {
        own = false;
        // off it to another URL (a result in this folder sets #f=): an ordinary step
        if (location.href !== ownAt) return;
        e.stopImmediatePropagation();
        const x = d.querySelector<HTMLElement>("#searchRoot .cds-w:not(.bye) .cds-x");
        if (x) x.click();
        else history.back();
      } else if (history.state?.mm) {
        // Forward onto the entry a closed menu left behind: the menu again, as Back took it away.
        // With a dialog up (Settings, opened from the menu) or on a wide screen it is skipped
        // instead.
        e.stopImmediatePropagation();
        if (!phone.matches || d.querySelector("dialog[open]")) back();
        else {
          held = true;
          at = location.href;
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
