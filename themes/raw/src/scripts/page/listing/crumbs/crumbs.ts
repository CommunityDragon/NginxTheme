// The crumbs (breadcrumbs) in the card's heading: "/latest/game/assets/" becomes
// [• latest 16.23 v] › game › assets. They always stay on one line: when the path does not fit,
// the folders fold into a "…" menu from the left (the parent goes last), and a current folder too
// long for what is left ends in an ellipsis (its full name is in its title).
// Called by initListing (page/listing/listing.ts) first of all: it hands the heading to the
// table and the home page, and refit to the version pill (alias-pill.ts).
//
// initCrumbs() writes the crumbs (crumbsHtml() and the HTML steps below it), wires up the "…" menu
// and asks for a fit; refit() and fitCrumbs() come after them. Each step is a function below its
// caller, in the order it is called.

import { readCache } from "../../../shared/cache.ts";
import { $ } from "../../../shared/dom.ts";
import { pathSegments } from "../../../shared/page.ts";
import { isPatchName } from "../../../shared/patches.ts";
import { escapeHtml, safeDecode } from "../../../shared/text.ts";

/** The down chevron, in the patch crumb and the menu button. */
const CHEVRON_DOWN_ICON = '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>';

/** The right-pointing separator between two crumbs. */
const SEPARATOR_ICON =
  '<svg class="crumbs__separator" viewBox="0 0 24 24" aria-hidden="true">' +
  '<path d="m9 6 6 6-6 6"/>' +
  "</svg>";

/**
 * The "…" menu for the folders that do not fit, placed after the first crumb. It starts hidden;
 * fitCrumbs() shows it when needed. (Its last child is the popup, filled in by fitCrumbs().)
 */
const FOLD_MENU_HTML =
  `<span id="crumbs-fold-menu" hidden>${SEPARATOR_ICON}` +
  '<button class="crumbs__segment" type="button" aria-label="Show hidden folders" ' +
  'aria-expanded="false">…</button>' +
  '<span class="dropdown" role="menu"></span>' +
  "</span>";

// The heading the crumbs are in, and the current folder's crumb in it.
let heading: HTMLElement;
let currentFolder: Element | null = null;

// The "…" menu, its button and its popup. There is no menu on a path with a single folder.
let foldMenu: HTMLElement | null = null;
let foldButton: HTMLElement;
let foldPopup: HTMLElement;

/** The heading's width when the crumbs were last fitted. */
let fittedWidth = -1;

// The frame that refit() waits for, and whether that fit must happen even at an unchanged width.
let pendingFrame = 0;
let forcePending = false;

/**
 * Writes the crumbs into the card's heading (h1) and keeps them to one line.
 *
 * @returns `heading`, the h1, and `refit`, which fits the crumbs again on the next frame.
 *   `refit(true)` does so even when the width is unchanged, for when the text in them changed.
 */
export function initCrumbs() {
  heading = $("#listing-card h1");
  heading.innerHTML = crumbsHtml();
  foldMenu = $("#crumbs-fold-menu") as HTMLElement | null;
  currentFolder = heading.querySelector(".crumbs__segment--current");

  if (foldMenu) {
    wireFoldMenu(foldMenu);
  }
  refit();
  return { heading, refit };
}

/** The crumbs: on the root just "All patches"; elsewhere one crumb per folder. */
function crumbsHtml() {
  if (!pathSegments.length) {
    return '<span class="crumbs__segment crumbs__segment--current">All patches</span>';
  }

  let html = "";
  pathSegments.forEach((segment, index) => {
    html += segmentHtml(segment, index);
  });
  return html;
}

/**
 * The crumb of `segment`, the folder at `index` in the path. The first folder is either a patch,
 * whose crumb is the patch crumb, or a plain folder after a RAW link; the "…" menu follows it.
 */
function segmentHtml(segment: string, index: number) {
  const href = `/${pathSegments.slice(0, index + 1).join("/")}/`;
  const isPatchCrumb = index === 0 && isPatchName(segment);

  let html = "";
  if (isPatchCrumb) {
    html += patchCrumbHtml(segment, href);
  } else if (index === 0) {
    html += '<a class="crumbs__segment" href="/">RAW</a>';
  }
  if (index === 0 && pathSegments.length > 1) {
    html += FOLD_MENU_HTML;
  }

  // The patch crumb already covers the first folder.
  if (isPatchCrumb) {
    return html;
  }
  return html + folderCrumbHtml(segment, href, index === pathSegments.length - 1);
}

/**
 * The patch crumb: a link with a dot (a different one for "latest" and for "pbe") and the
 * version, plus a select (#version-menu-select, see patch-switcher.ts) to switch patch.
 */
function patchCrumbHtml(patch: string, href: string) {
  let dot = "";
  if (patch === "latest") {
    dot = '<span class="channel-dot"></span>';
  } else if (patch === "pbe") {
    dot = '<span class="channel-dot is-pbe"></span>';
  }

  const versionPill = versionPillHtml(patch);
  const patchName = escapeHtml(patch);
  return (
    '<span class="version-menu">' +
    `<a href="${href}">${dot}${patchName}${versionPill}</a>` +
    '<span class="version-menu__chevron">' +
    CHEVRON_DOWN_ICON +
    '<select id="version-menu-select" aria-label="Switch patch">' +
    `<option>${patchName}</option>` +
    "</select>" +
    "</span>" +
    "</span>"
  );
}

/**
 * The version that an alias points at (alias-pill.ts fills in the current one): the last one
 * known (of any age) shows from the start. If none is known, room is kept for it (the class
 * "is-version-pending"), so the crumbs do not move when it comes in.
 */
function versionPillHtml(patch: string) {
  const isAlias = patch === "latest" || patch === "pbe";
  const lastKnownVersion = isAlias && readCache(`m:${patch}`, Infinity)?.v;
  if (lastKnownVersion) {
    // Only major.minor is shown, e.g. "16.23" for "16.23.1".
    const shortVersion = lastKnownVersion.split(".").slice(0, 2).join(".");
    return `<i id="version-menu-version">${escapeHtml(shortVersion)}</i>`;
  }
  // A placeholder as wide as a version, kept invisible (parts/listing-crumbs.css:
  // .is-version-pending).
  if (isAlias) {
    return '<i id="version-menu-version" class="is-version-pending">00.00</i>';
  }
  return '<i id="version-menu-version"></i>';
}

/**
 * A folder's crumb. The last one is the current folder (`isCurrent`); the ones before it are
 * links (class "crumbs__foldable") that can fold into the menu.
 */
function folderCrumbHtml(segment: string, href: string, isCurrent: boolean) {
  const folderName = escapeHtml(safeDecode(segment));
  if (isCurrent) {
    return (
      `<span class="crumbs__current-group">${SEPARATOR_ICON}` +
      `<span class="crumbs__segment crumbs__segment--current" title="${folderName}">${folderName}</span>` +
      "</span>"
    );
  }
  return (
    `<span class="crumbs__foldable">${SEPARATOR_ICON}` +
    `<a class="crumbs__segment" href="${href}" title="${folderName}">${folderName}</a>` +
    "</span>"
  );
}

/** Wires up the "…" menu, and fits the crumbs again whenever their room or their font changes. */
function wireFoldMenu(menu: HTMLElement) {
  foldButton = menu.children[1] as HTMLElement;
  foldPopup = menu.lastChild as HTMLElement;
  foldButton.onclick = toggleFoldMenu;

  // Close the menu on a press outside it, and on Escape (with the focus back on the button).
  addEventListener("pointerdown", closeOnPressOutside);
  addEventListener("keydown", closeOnEscape);

  // Fit again whenever the heading changes size, and once the fonts have loaded (they change
  // the text's width even if the heading's size does not).
  new ResizeObserver(() => refit()).observe(heading);
  if (document.fonts?.status === "loading") {
    document.fonts.ready.then(() => refit(true));
  }
}

/** The "…" button opens the menu under it, kept inside the column, or closes it. */
function toggleFoldMenu() {
  if (foldMenu!.classList.contains("is-open")) {
    closeMenu();
    return;
  }

  foldMenu!.classList.add("is-open");
  foldButton.setAttribute("aria-expanded", "true");
  const rightmostLeft = heading.clientWidth - foldPopup.offsetWidth;
  const left = Math.max(0, Math.min(foldButton.offsetLeft - 6, rightmostLeft));
  foldPopup.style.left = `${left}px`;
}

/** A press outside the "…" menu closes it. */
function closeOnPressOutside(event: PointerEvent) {
  if (!foldMenu!.contains(event.target as Node)) {
    closeMenu();
  }
}

/** Escape closes the "…" menu, and puts the focus back on its button. */
function closeOnEscape(event: KeyboardEvent) {
  if (event.key === "Escape" && foldMenu!.classList.contains("is-open")) {
    closeMenu();
    foldButton.focus();
  }
}

/**
 * Fits the crumbs again on the next frame; with `force`, even at an unchanged width.
 *
 * fitCrumbs() measures, so it waits for the next frame. Called right away it would lay out the
 * whole page (the table is not enhanced yet), only for the table code, which runs after
 * initCrumbs(), to undo that.
 */
function refit(force?: boolean) {
  // a forced refit stays forced even if a plain one is requested before the frame comes
  forcePending ||= force === true;
  cancelAnimationFrame(pendingFrame);
  pendingFrame = requestAnimationFrame(fitOnFrame);
}

/** The frame refit() waited for: fits the crumbs, forced if any refit since asked for that. */
function fitOnFrame() {
  const forceNow = forcePending;
  forcePending = false;
  fitCrumbs(forceNow);
}

/**
 * Folds as many folders into the "…" menu as it takes for the crumbs to fit on one line. Does
 * nothing on a path with a single folder (there is no menu then).
 */
function fitCrumbs(force?: boolean) {
  if (!foldMenu) {
    return;
  }
  // The same width with the same text fits the same: nothing to undo and redo.
  if (heading.clientWidth === fittedWidth && force !== true) {
    return;
  }
  fittedWidth = heading.clientWidth;

  const folders = heading.querySelectorAll<HTMLElement>(".crumbs__foldable");
  const hiddenCount = foldUntilItFits(foldMenu, folders);
  fillFoldMenu(folders, hiddenCount);
  closeMenu();
}

/**
 * Shows every folder, then, if the line overflows (by more than 1 px), shows `menu` and folds
 * `folders` away from the left until it fits. Returns how many are folded.
 */
function foldUntilItFits(menu: HTMLElement, folders: NodeListOf<HTMLElement>) {
  // Start from everything showing, and the menu hidden.
  for (const folder of folders) {
    folder.hidden = false;
  }
  menu.hidden = true;
  // while measuring, the current folder must not shrink (parts/listing-crumbs.css:
  // h1.is-measuring .crumbs__current-group)
  heading.classList.add("is-measuring");

  let hiddenCount = 0;
  if (heading.scrollWidth > heading.clientWidth + 1) {
    menu.hidden = false;
    while (hiddenCount < folders.length && heading.scrollWidth > heading.clientWidth + 1) {
      folders[hiddenCount].hidden = true;
      hiddenCount += 1;
    }
  }
  heading.classList.remove("is-measuring");
  return hiddenCount;
}

/**
 * Lists the first `hiddenCount` of `folders`, the folded ones, in the menu, each indented one
 * step (--indent-step) more than the one before it (--depth). The step is tighter when there are
 * many.
 */
function fillFoldMenu(folders: NodeListOf<HTMLElement>, hiddenCount: number) {
  foldPopup.style.setProperty("--indent-step", hiddenCount > 5 ? "10px" : "16px");

  const foldedLinks = [...folders].slice(0, hiddenCount).map((folder, depth) => {
    const link = folder.lastChild as Element;
    return (
      `<a role="menuitem" href="${link.getAttribute("href")}" style="--depth:${depth}">` +
      '<i class="file-icon file-icon--folder"></i>' +
      `<span>${link.innerHTML}</span>` +
      "</a>"
    );
  });

  // Touch has no title tooltip, so a current folder that is cut off is spelled out at the end
  // of the menu.
  let currentFolderItem = "";
  if (currentFolder && currentFolder.scrollWidth > currentFolder.clientWidth) {
    currentFolderItem =
      `<span class="dropdown__static-item" style="--depth:${hiddenCount}">` +
      '<i class="file-icon file-icon--folder"></i>' +
      `<span>${currentFolder.innerHTML}</span>` +
      "</span>";
  }

  foldPopup.innerHTML = foldedLinks.join("") + currentFolderItem;
}

/** Closes the "…" menu. */
function closeMenu() {
  if (!foldMenu) {
    return;
  }
  foldMenu.classList.remove("is-open");
  foldButton.setAttribute("aria-expanded", "false");
}
