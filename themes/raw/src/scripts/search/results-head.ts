// The results card: its header and its one-message state.
//
// The header holds the count (an h1 that screen readers announce), the Display menu and the button
// back to the folder. When there is nothing to list, the card shows a single message instead of
// rows. results.ts decides which of these to show for each answer.
import { $ } from "../shared/dom.ts";
import { t } from "../shared/edition.ts";
import { pagePath } from "../shared/page.ts";
import {
  currentPathView,
  currentResultLimit,
  PATH_VIEWS,
  RESULT_LIMITS,
} from "./display-settings.ts";
import { newResultList, stopDrawing } from "./draw.ts";
import { mainElement, navInput, navSearch, resultsCard } from "./page-elements.ts";

/** The icon on the Display button: three sliders. */
const SLIDERS_ICON =
  '<svg viewBox="0 0 24 24">' +
  '<path d="M4 6h9m4 0h3M4 12h3m4 0h9M4 18h11m4 0h1"/>' +
  '<circle cx="15" cy="6" r="2"/>' +
  '<circle cx="9" cy="12" r="2"/>' +
  '<circle cx="17" cy="18" r="2"/>' +
  "</svg>";

/** The icon on the close ("Back to folder") button: an X. */
const CLOSE_ICON = '<svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>';

/** The timer that ends the results card's slide-in animation. */
let slideInTimer = 0;

/**
 * Sets the results header, and makes the results card take the folder listing's place the first
 * time it is shown.
 *
 * @param html the header text, as HTML
 * @param kind 'err': an error, shown in red. 'none': nothing was found; the card's message says
 *   so, and the header is only read out to screen readers.
 */
export function showResultsHeader(html: string, kind = "") {
  // The card is hidden until the first answer of a search. Then it slides in (class "is-entering",
  // 250 ms).
  const isFirstShow = resultsCard().hidden;
  if (isFirstShow) {
    resultsCard().classList.add("is-entering");
    clearTimeout(slideInTimer);
    slideInTimer = setTimeout(() => resultsCard().classList.remove("is-entering"), 250);
  }
  mainElement().classList.add("is-showing-results");
  document.documentElement.classList.add("is-search-active");
  resultsCard().hidden = false;

  // The header and an empty result list are built once per search, so the Display menu stays
  // open while the results change under it.
  if (!resultsCard().firstChild) {
    const backLabel = pagePath === "/" ? t("Back to home") : t("Back to folder");
    resultsCard().innerHTML =
      '<div class="results-header">' +
      '<h1 aria-live="polite"></h1>' +
      '<span class="results-header__actions">' +
      '<span id="search-display">' +
      '<button class="toolbar-button" type="button" aria-haspopup="menu" aria-expanded="false" ' +
      `aria-controls="search-display-popup">${SLIDERS_ICON}<span>${t("Display")}</span></button>` +
      `<div class="dropdown" id="search-display-popup" role="menu" aria-label="${t("Display")}" ` +
      'aria-describedby="search-display-note"></div>' +
      "</span>" +
      '<button class="toolbar-button results-header__back" type="button">' +
      `${backLabel}${CLOSE_ICON}` +
      "</button>" +
      "</span>" +
      "</div>" +
      '<div class="result-list"></div>';
    updateDisplayMenu();
  }

  const header = resultsCard().firstChild as Element;
  header.classList.toggle("is-error", kind === "err");
  header.classList.toggle("is-no-match", kind === "none" || kind === "err");
  const headerTitle = header.firstChild as Element;
  headerTitle.innerHTML = html;

  // Searching from the nav field: scroll so the results start at the top, below the nav bar and
  // below the nav's options panel when it is open.
  if (isFirstShow && document.activeElement === navInput()) {
    const scrollTop = scrollY;
    const navPanel = $("#nav-search-options");

    // The bottom of the open options panel, relative to the viewport (0 when it is closed).
    const panelBottom =
      navSearch().classList.contains("is-open") && navPanel.offsetHeight
        ? navSearch().getBoundingClientRect().top + navPanel.offsetTop + navPanel.offsetHeight
        : 0;

    // The scroll position that puts the results card 8 px below the nav bar, or the panel.
    const top =
      resultsCard().getBoundingClientRect().top +
      scrollTop -
      Math.max($("#nav>.container").getBoundingClientRect().bottom, panelBottom) -
      8;

    // Only scroll up to it, never down.
    if (scrollTop > top) {
      scrollTo({ top });
    }
  }
}

/**
 * Hides the results card and empties it, bringing the folder listing back with its entrance
 * animation (main.is-returning).
 */
export function hideResultsCard() {
  if (mainElement().classList.contains("is-showing-results")) {
    mainElement().classList.add("is-returning");
    setTimeout(() => mainElement().classList.remove("is-returning"), 250);
  }

  // Stop the slide-in, if it is still running.
  clearTimeout(slideInTimer);
  slideInTimer = 0;
  resultsCard().classList.remove("is-entering");

  resultsCard().hidden = true;
  resultsCard().innerHTML = "";
  mainElement().classList.remove("is-showing-results");
  document.documentElement.classList.remove("is-search-active");
}

/**
 * Shows one message in place of the results: no match, or an error. It goes on the same card as
 * the results.
 *
 * @param message the message, as HTML
 * @param detail a second paragraph, as HTML (e.g. the "Search the whole patch" button)
 * @param isError style the message as an error
 */
export function showEmptyMessage(message: string, detail = "", isError = false) {
  stopDrawing();
  newResultList(isError ? "result-list result-list--error" : "result-list").innerHTML =
    `<div class="result-list__empty"><p>${message}</p>${detail && `<p>${detail}</p>`}</div>`;
}

/**
 * Builds the Display menu's items the first time, and marks the ones currently chosen: how paths
 * read (PATH_VIEWS) and how many results to draw (RESULT_LIMITS).
 */
export function updateDisplayMenu() {
  const menuElement = $("#search-display .dropdown") as HTMLElement | null;
  if (!menuElement) {
    return;
  }

  // The items are built once and afterwards only marked, so focus stays on the item you picked.
  // The arrow keys move between items (resultsCard.onkeydown in init.ts), so the items are left
  // out of the Tab order.
  if (!menuElement.firstChild) {
    /** One menu item: its data-* attribute, its label and an optional description under it. */
    const menuItem = (dataAttribute: string, label: string, description = "") => {
      const descriptionHtml = description ? `<small>${description}</small>` : "";
      return (
        `<button type="button" role="menuitemradio" tabindex="-1" ${dataAttribute}>` +
        `<span class="dropdown__item-text">${label}${descriptionHtml}</span>` +
        "</button>"
      );
    };

    menuElement.innerHTML =
      `<p id="search-display-paths-heading" aria-hidden="true">${t("Paths")}</p>` +
      '<div role="group" aria-labelledby="search-display-paths-heading">' +
      menuItem(
        'data-path-view="name"',
        t(PATH_VIEWS.name),
        t("Name first, its folder dimmed on the right"),
      ) +
      menuItem('data-path-view="full"', t(PATH_VIEWS.full), t("The whole path, never cut off")) +
      menuItem(
        'data-path-view="grouped"',
        t(PATH_VIEWS.grouped),
        t("A heading per folder, its files below"),
      ) +
      "</div>" +
      `<p id="search-display-results-heading" aria-hidden="true">${t("Results")}</p>` +
      '<div role="group" aria-labelledby="search-display-results-heading">' +
      RESULT_LIMITS.map((limit) =>
        menuItem(`data-limit="${limit}"`, t("Up to {0}", limit.toLocaleString())),
      ).join("") +
      "</div>" +
      '<p class="dropdown__note" id="search-display-note">' +
      t("More than that? Use “Show all” above the results, each time.") +
      "</p>";
  }

  for (const item of menuElement.querySelectorAll<HTMLElement>("[data-path-view],[data-limit]")) {
    const isChosen = item.dataset.pathView
      ? item.dataset.pathView === currentPathView()
      : Number(item.dataset.limit) === currentResultLimit();
    item.classList.toggle("is-selected", isChosen);
    item.setAttribute("aria-checked", isChosen);
  }
}

/**
 * Opens or closes the Display menu.
 *
 * @param open whether the menu should be open
 * @param focusChosen move focus onto the menu's chosen item (when it is opened with the keyboard)
 * @returns whether this call closed a menu that was open
 */
export function toggleDisplayMenu(open: boolean, focusChosen?: boolean) {
  const displayMenu = $("#search-display") as HTMLElement | null;
  if (!displayMenu) {
    return false;
  }

  const wasOpen = displayMenu.classList.contains("is-open");
  displayMenu.classList.toggle("is-open", open);
  const displayButton = displayMenu.firstChild as Element;
  displayButton.setAttribute("aria-expanded", open);
  if (open && focusChosen) {
    displayMenu.querySelector<HTMLElement>(".dropdown .is-selected")?.focus();
  }
  return wasOpen && !open;
}
