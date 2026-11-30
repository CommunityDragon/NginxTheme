// The phone sheet's behaviour: search and settings hand off to what opens over it, the theme
// buttons, links that leave, and Tab kept inside.
import { escapeHtml } from "../../../lib/html";
import type { SheetHistory } from "./sheet-history";
import { sheetMarkup } from "./sheet-markup";
import { drawPins } from "./sheet-pins";
import { word } from "./words";

/** opens (true) or closes the sheet; kb: by keyboard (focus moves); quick: no fade */
export type Toggle = (on?: boolean, kb?: boolean, quick?: boolean) => void;

export interface PhoneSheet {
  /** #mm */
  sheet: HTMLElement;
  /** what may have changed since the last open: the scope (search label), pins, the theme, and the
   *  page itself (the JSON link) */
  refresh(): void;
}

export interface SheetDeps {
  nav: HTMLElement;
  /** the menu button */
  pj: HTMLElement | null;
  /** search's full-screen palette */
  full: MediaQueryList;
  toggle: Toggle;
  /** the sheet's history entry */
  entry: SheetHistory;
}

export function phoneSheet({ nav, pj, full, toggle, entry }: SheetDeps): PhoneSheet {
  const d = document;
  const h = d.documentElement;
  const { sheet: m, search: sr, pins: pn } = sheetMarkup(nav);
  // The sheet stays until the palette is up over it (search says so), then goes: at once under a
  // full-screen palette once its backdrop is opaque, with its own fade under a card. Never stuck:
  // it goes after 1.5 s whatever happened.
  sr.addEventListener("click", () => {
    const go = () => {
      d.removeEventListener("cd:search-open", go);
      clearTimeout(tt);
      entry.adopt();
      if (!full.matches) toggle(false);
      else
        setTimeout(
          () => toggle(false, false, true),
          matchMedia("(prefers-reduced-motion:reduce)").matches ? 0 : 120,
        );
    };
    d.addEventListener("cd:search-open", go);
    const tt = setTimeout(go, 1500);
  });
  const th = m.querySelectorAll<HTMLElement>(".phone-menu__theme button");
  const mark = () => {
    for (const b of th)
      b.setAttribute(
        "aria-pressed",
        String((b.dataset.t === "d") === h.classList.contains("dark")),
      );
  };
  // the theme can change elsewhere too (the settings sheet, the system, another tab)
  new MutationObserver(mark).observe(h, {
    attributes: true,
    attributeFilter: ["class"],
  });
  const refresh = () => {
    const q = d.getElementById("miniQ")?.innerHTML;
    (sr.lastElementChild as HTMLElement).innerHTML =
      q || escapeHtml(word("search.label", "Search"));
    const js = d.getElementById("jsonA") as HTMLAnchorElement | null;
    const mj = m.querySelector<HTMLAnchorElement>(".phone-menu__json");
    if (js && mj) mj.href = js.href;
    drawPins(pn);
    mark();
  };
  // the gear leaves the nav on phones; this opens the same settings sheet (loading it the first
  // time). The menu stays until the sheet is up, then goes at once under it: no gap, no flash.
  (m.querySelector(".phone-menu__settings") as HTMLElement).onclick = () => {
    // the dialog gives focus back on close to what had it when it opened: the menu button, not
    // this row (hidden by then, so focus would fall to <body>)
    pj?.focus({ preventScroll: true });
    d.getElementById("setBtn")?.click();
    let n = 0;
    const settings = () => d.getElementById("sheet") as HTMLDialogElement | null;
    const wait = () =>
      settings()?.open || ++n > 180 ? toggle(false, false, true) : requestAnimationFrame(wait);
    wait();
  };
  (m.querySelector(".phone-menu__theme") as HTMLElement).onclick = (e) => {
    const b = (e.target as Element).closest<HTMLElement>("button");
    if (b && (b.dataset.t === "d") !== h.classList.contains("dark"))
      d.getElementById("themeBtn")?.click(); // core: switches and stores the choice
    mark();
  };
  m.addEventListener("click", (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
    if (!a) return;
    // a plain click that leaves in this tab takes the menu's history entry with it (replace), so
    // Back from the next page comes straight back here, menu closed
    if (
      entry.held &&
      !e.defaultPrevented &&
      e.button === 0 &&
      !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) &&
      !a.target &&
      !a.hasAttribute("download")
    ) {
      e.preventDefault();
      entry.forget();
      toggle(false);
      location.replace(a.href);
    } else toggle(false);
  });
  m.addEventListener("keydown", (e) => {
    if (e.key !== "Tab" || !pj) return;
    const f = [pj, ...m.querySelectorAll<HTMLElement>("a[href],button")];
    const j = f.indexOf(d.activeElement as HTMLElement);
    if (e.shiftKey ? j <= 0 : j === f.length - 1) {
      e.preventDefault();
      f[e.shiftKey ? f.length - 1 : 0].focus();
    }
  });
  return { sheet: m, refresh };
}
