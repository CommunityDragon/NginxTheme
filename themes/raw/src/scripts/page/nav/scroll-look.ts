// The nav bar's looks as the page scrolls under it:
// - the blur (is-blurred) as soon as anything has scrolled under it;
// - the mini search (has-mini-search) once the hero search is behind it;
// - the page's colours (is-solid) once the page itself, not the art above it, is behind it.
// In light mode the page is a sheet whose top edge sits --sheet-top above <main>.
import { $ } from "../../shared/dom.ts";
import { navBar, rootElement } from "../../shared/page.ts";

/** The page sheet (<main>), set by initNavLooks(). */
let pageSheet: HTMLElement;

/**
 * Sets the nav's looks for where the page is now. Also run when the theme or the phone menu
 * changes.
 */
export const updateNavLooks = () => {
  const navHeight = navBar.offsetHeight;
  const sheetTop =
    pageSheet.getBoundingClientRect().top +
    (parseFloat(getComputedStyle(pageSheet).getPropertyValue("--sheet-top")) || 0);

  // The open phone menu scrolls under the bar too: it keeps the blur (never a tint).
  navBar.classList.toggle(
    "is-blurred",
    scrollY > 0 || rootElement.classList.contains("is-phone-menu-open"),
  );
  navBar.classList.toggle(
    "has-mini-search",
    $("#hero-search-box").getBoundingClientRect().bottom <= navHeight,
  );
  navBar.classList.toggle(
    "is-solid",
    sheetTop <= navHeight / 2 || rootElement.classList.contains("is-phone-menu-open"),
  );

  // Pinned column names: their panel colour covers what went under them
  // (parts/listing-card.css .is-stuck).
  const tableHead = $("#list thead") as HTMLElement | null;
  tableHead?.classList.toggle("is-stuck", tableHead.getBoundingClientRect().top <= navHeight + 1);
};

/** Keeps the nav's looks up to date as the page scrolls. */
export function initNavLooks() {
  pageSheet = $("main");
  addEventListener("scroll", updateNavLooks, { passive: true });
  updateNavLooks();
}
