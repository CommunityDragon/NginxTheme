// The crumbs (breadcrumbs) in the card's heading: "/latest/game/assets/" becomes
// [• latest 16.23 v] › game › assets. They always stay on one line: when the path does not fit,
// the folders fold into a "…" menu from the left (the parent goes last), and a current folder too
// long for what is left ends in an ellipsis (its full name is in its title).
// Called by initListing (page/listing/listing.ts) first of all: it hands the heading to the
// table and the home page, and refit to the version pill (alias-pill.ts).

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
 * Writes the crumbs into the card's heading (h1) and keeps them to one line.
 *
 * @returns `h1`, the heading, and `refit`, which fits the crumbs again on the next frame.
 *   `refit(true)` does so even when the width is unchanged, for when the text in them changed.
 */
export function initCrumbs() {
  // On the root, the heading is just "All patches"; elsewhere one crumb is added per folder.
  let crumbsHtml = pathSegments.length
    ? ""
    : '<span class="crumbs__segment crumbs__segment--current">All patches</span>';
  pathSegments.forEach((segment, index) => {
    const href = `/${pathSegments.slice(0, index + 1).join("/")}/`;
    const folderName = escapeHtml(safeDecode(segment));

    if (index === 0 && isPatchName(segment)) {
      // The patch crumb: a link with a dot (a different one for "latest" and for "pbe") and the
      // version, plus a select (#version-menu-select, see patch-switcher.ts) to
      // switch patch.
      let dot = "";
      if (segment === "latest") dot = '<span class="channel-dot"></span>';
      else if (segment === "pbe") dot = '<span class="channel-dot is-pbe"></span>';

      // The version that an alias points at (alias-pill.ts fills in the current
      // one): the last one known (of any age) shows from the start. If none is known, room is kept
      // for it (the class "is-version-pending"), so the crumbs do not move when it comes in.
      const alias = segment === "latest" || segment === "pbe";
      const lastKnownVersion = alias && readCache(`m:${segment}`, Infinity)?.v;
      let versionPill: string;
      if (lastKnownVersion) {
        // Only major.minor is shown, e.g. "16.23" for "16.23.1".
        const shortVersion = lastKnownVersion.split(".").slice(0, 2).join(".");
        versionPill = `<i id="version-menu-version">${escapeHtml(shortVersion)}</i>`;
      } else if (alias) {
        // A placeholder as wide as a version, kept invisible (parts/listing-crumbs.css:
        // .is-version-pending).
        versionPill = '<i id="version-menu-version" class="is-version-pending">00.00</i>';
      } else {
        versionPill = '<i id="version-menu-version"></i>';
      }
      const patchName = escapeHtml(segment);
      crumbsHtml +=
        '<span class="version-menu">' +
        `<a href="${href}">${dot}${patchName}${versionPill}</a>` +
        '<span class="version-menu__chevron">' +
        CHEVRON_DOWN_ICON +
        '<select id="version-menu-select" aria-label="Switch patch">' +
        `<option>${patchName}</option>` +
        "</select>" +
        "</span>" +
        "</span>";
    } else if (index === 0) crumbsHtml += '<a class="crumbs__segment" href="/">RAW</a>';

    // The "…" menu for the folders that do not fit, placed after the first crumb. It starts hidden;
    // fitCrumbs shows it when needed. (Its last child is the popup, filled in by fitCrumbs.)
    if (!index && pathSegments.length > 1) {
      crumbsHtml +=
        `<span id="crumbs-fold-menu" hidden>${SEPARATOR_ICON}` +
        '<button class="crumbs__segment" type="button" aria-label="Show hidden folders" ' +
        'aria-expanded="false">…</button>' +
        '<span class="dropdown" role="menu"></span>' +
        "</span>";
    }

    // The patch crumb above already covers the first folder.
    if (index === 0 && isPatchName(segment)) return;

    // The last crumb is the current folder; the ones before it are links (class "crumbs-foldable")
    // that can fold into the menu.
    if (index === pathSegments.length - 1) {
      crumbsHtml +=
        `<span class="crumbs__current-group">${SEPARATOR_ICON}` +
        `<span class="crumbs__segment crumbs__segment--current" title="${folderName}">${folderName}</span>` +
        "</span>";
    } else {
      crumbsHtml +=
        `<span class="crumbs__foldable">${SEPARATOR_ICON}` +
        `<a class="crumbs__segment" href="${href}" title="${folderName}">${folderName}</a>` +
        "</span>";
    }
  });

  const h1 = $("#listing-card h1");
  h1.innerHTML = crumbsHtml;
  const foldMenu = $("#crumbs-fold-menu") as HTMLElement | null;
  const currentFolder = h1.querySelector(".crumbs__segment--current");
  let fittedWidth = -1;

  /**
   * Folds as many folders into the "…" menu as it takes for the crumbs to fit on one line. Does
   * nothing on a path with a single folder (there is no menu then).
   */
  const fitCrumbs = (force?: boolean) => {
    if (!foldMenu) return;
    // The same width with the same text fits the same: nothing to undo and redo.
    if (h1.clientWidth === fittedWidth && force !== true) return;
    fittedWidth = h1.clientWidth;

    // Start from everything showing, and the menu hidden.
    const folders = h1.querySelectorAll<HTMLElement>(".crumbs__foldable");
    folders.forEach((folder) => (folder.hidden = false));
    foldMenu.hidden = true;
    // while measuring, the current folder must not shrink (parts/listing-crumbs.css:
    // h1.is-measuring .crumbs__current-group)
    h1.classList.add("is-measuring");

    // If the line overflows (by more than 1 px), show the menu and fold folders away from the
    // left until it fits; hiddenCount is how many are folded.
    let hiddenCount = 0;
    if (h1.scrollWidth > h1.clientWidth + 1) {
      foldMenu.hidden = false;
      while (hiddenCount < folders.length && h1.scrollWidth > h1.clientWidth + 1)
        folders[hiddenCount++].hidden = true;
    }
    h1.classList.remove("is-measuring");

    // The menu lists the folded folders, each indented one step (--indent-step) more than the one
    // before it (--depth). The step is tighter when there are many.
    const foldPopup = foldMenu.lastChild as HTMLElement;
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
    closeMenu();
  };

  /** Closes the "…" menu. */
  const closeMenu = () => {
    if (!foldMenu) return;
    foldMenu.classList.remove("is-open");
    foldMenu.children[1].setAttribute("aria-expanded", "false");
  };

  // fitCrumbs measures, so it waits for the next frame. Called right away it would lay out the
  // whole page (the table is not enhanced yet), only for the table code, which runs after
  // initCrumbs(), to undo that.
  let pendingFrame = 0;
  let forcePending = false;
  const refit = (force?: boolean) => {
    // a forced refit stays forced even if a plain one is requested before the frame comes
    forcePending ||= force === true;
    cancelAnimationFrame(pendingFrame);
    pendingFrame = requestAnimationFrame(() => {
      const forceNow = forcePending;
      forcePending = false;
      fitCrumbs(forceNow);
    });
  };

  if (foldMenu) {
    const menuButton = foldMenu.children[1] as HTMLElement;
    const menuPopup = foldMenu.lastChild as HTMLElement;

    menuButton.onclick = () => {
      if (foldMenu.classList.contains("is-open")) return closeMenu();
      foldMenu.classList.add("is-open");
      menuButton.setAttribute("aria-expanded", "true");
      // Place the popup under the "…", kept inside the column.
      const rightmostLeft = h1.clientWidth - menuPopup.offsetWidth;
      const left = Math.max(0, Math.min(menuButton.offsetLeft - 6, rightmostLeft));
      menuPopup.style.left = `${left}px`;
    };

    // Close the menu on a press outside it, and on Escape (with the focus back on the button).
    addEventListener("pointerdown", (event) => {
      if (!foldMenu.contains(event.target as Node)) closeMenu();
    });
    addEventListener("keydown", (event) => {
      if (event.key === "Escape" && foldMenu.classList.contains("is-open")) {
        closeMenu();
        menuButton.focus();
      }
    });

    // Fit again whenever the heading changes size, and once the fonts have loaded (they change
    // the text's width even if the heading's size does not).
    new ResizeObserver(() => refit()).observe(h1);
    if (document.fonts?.status === "loading") document.fonts.ready.then(() => refit(true));
  }

  refit();
  return { h1, refit };
}
