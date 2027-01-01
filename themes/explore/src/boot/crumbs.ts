// The bar above the list: the breadcrumbs, folded to one line, the buttons of extensions for this
// folder, and the links to it as JSON and as a zip file.

import { addedRoomKey } from "../lib/added-room";
import { serviceUrl } from "../lib/service-url";
import { isPageView, viewLink } from "../lib/view-root.ts";
import { zipUrl } from "../lib/zip-url";
import { $, escapeHtml, getStored } from "./dom";
import { base, pathname } from "./edition";
import {
  bin,
  CHANNEL_PATTERN,
  disabledExtensions,
  gameRoot,
  pageType,
  segments,
  versionKey,
  view,
} from "./route";
import { watchRows } from "./rows";
import { t } from "./text";

const SEPARATOR = '<span class="crumbs__separator">/</span>';

// the bar's width at the last fold, and the observer that refolds when it changes
let foldedWidth = 0;
let resizeObserver: ResizeObserver | undefined;

/** CD.fillCrumbs: the breadcrumbs and the two links, called inline right after the pathbar. The
 *  patch segment opens the patch popover (#patchpop, filled by core). One line always: while the
 *  last crumb would be cut, the middle folds into one "…" link, one more folder at a time (again
 *  whenever the bar's width changes); fully folded and still cut, the patch drops its version
 *  (.is-version-hidden), then the game crumb goes (.is-game-hidden) */
export function crumbs() {
  const nav = $("crumbs");
  addFolderActions();
  fillLinks();
  // a channel's version slot held empty (a skeleton) fades the version in once it is known
  const hasEmptyVersionSlot = nav.querySelector(".v:empty") !== null;
  // fully folded and still cut (the two actions beside it: a 280px phone, or the BIN viewer in
  // the column beside the details card), the actions go under the crumbs (main.css .wrapped),
  // which fold again for the row they now have to themselves: the folder or file it is on reads
  // whole
  const bar = nav.parentElement as HTMLElement;
  bar.classList.remove("wrapped");

  // the buttons of the extensions a visitor added come in between a moment later (store)
  const added = disabledExtensions.store ? 0 : getStored(addedRoomKey("actions"));
  nav.style.marginRight = `${added || 0}px`;

  if (fold(nav, hasEmptyVersionSlot)) {
    bar.classList.add("wrapped");
    nav.style.marginRight = "";
    fold(nav, hasEmptyVersionSlot);
  }
  foldedWidth = nav.clientWidth;
  refoldOnResize(nav);
  watchRows();
}

/** the links to this folder's files; more than two buttons for this folder are in a sheet of their own, which one
 *  button opens (src/extensions/library) */
function fillLinks() {
  const files =
    gameRoot && isPageView(view) && segments.length === 1 ? `/${gameRoot}/latest/` : pathname;
  ($("jsonA") as HTMLAnchorElement).href = serviceUrl("json", files);
  const zipLink = $("zipA") as HTMLAnchorElement;
  zipLink.href = zipUrl(pathname);
  zipLink.hidden = zipUrl(pathname) === "";

  const folderButton = $("folderBtn");
  const bar = folderButton.parentElement as HTMLElement;
  const own = [...bar.children].filter(
    (button) => !(button as HTMLElement).hidden && !(button as HTMLElement).dataset.opens,
  );
  const isGrouped = own.length > 2 && !disabledExtensions.library;
  bar.classList.toggle("is-grouped", isGrouped);
  folderButton.hidden = !isGrouped;
}

/** the extensions' buttons for this folder ("View in 3D"), before the page's own; once */
function addFolderActions() {
  const copyButton = $("copyBtn");
  if (pageType === "home" || view || copyButton.previousElementSibling) {
    return;
  }
  const folder = `${segments.join("/")}/`;
  const html = __EXT__.folderActions
    .filter(({ owner, match }) => !disabledExtensions[owner] && new RegExp(match).test(folder))
    .map(
      ({ label, en, icon, href, opens = "" }) =>
        `<a class="toolbar-button is-offer" href="${actionLink(href)}" data-opens="${opens}"><svg class="i sm"><use href="#i-${icon}"/></svg><span>${escapeHtml(t(label, en))}</span></a>`,
    );
  copyButton.insertAdjacentHTML("beforebegin", html.join(""));
}

function actionLink(href: string) {
  const link = viewLink(href, pathname);
  return link.startsWith("/") ? base + link : link;
}

/** Draws the crumbs with one more folder folded while the last crumb is cut; returns whether it
 *  still is. Past the folders, the patch's version hides, then the game crumb. */
function fold(nav: HTMLElement, hasEmptyVersionSlot: boolean): boolean {
  const canHideGame = gameRoot !== "" && (segments.length > 1 || isPageView(view));
  const mostFolds = maxFold() + (canHideGame ? 2 : 1);
  let foldCount = 0;
  draw(nav, foldCount, hasEmptyVersionSlot);
  while (isLastCut(nav) && foldCount < mostFolds) {
    foldCount += 1;
    draw(nav, foldCount, hasEmptyVersionSlot);
  }
  return isLastCut(nav);
}

/** the folders the "…" link can stand for: all but the game, the channel and the last */
function maxFold(): number {
  return Math.max(0, segments.length - 3);
}

function draw(nav: HTMLElement, foldCount: number, hasEmptyVersionSlot: boolean) {
  nav.classList.toggle("is-version-hidden", foldCount > maxFold());
  nav.classList.toggle("is-game-hidden", foldCount > maxFold() + 1);
  nav.innerHTML = crumbsHtml(Math.min(foldCount, maxFold()), hasEmptyVersionSlot);
}

function isLastCut(nav: HTMLElement): boolean {
  const lastCrumb = nav.lastElementChild as HTMLElement | null;
  return lastCrumb !== null && lastCrumb.scrollWidth > lastCrumb.clientWidth;
}

/** a crumb per segment, the folded ones (from the third on) as one "…" link to the last of them,
 *  and the BIN viewer's file */
function crumbsHtml(foldCount: number, hasEmptyVersionSlot: boolean): string {
  const segmentCount = segments.length;
  const viewAtRoot = gameRoot && isPageView(view) && segmentCount === 1;
  const channelIndex = gameRoot ? 1 : 0;
  let html = "";
  if (!segmentCount) {
    html = `<span class="seg cur">${escapeHtml(t("list.root", "All patches"))}</span>`;
  }

  let href = `${base}/`;
  for (let i = 0; i < segmentCount; i++) {
    const segment = segments[i];
    href += `${encodeURIComponent(segment)}/`;
    const isFolded = i > 1 && i < foldCount + 2;
    if (isFolded) {
      if (i === foldCount + 1) {
        const foldedPath = escapeHtml(segments.slice(2, foldCount + 2).join("/"));
        html += `${SEPARATOR}<a class="seg" href="${href}" title="${foldedPath}">…</a>`;
      }
      continue;
    }
    if (i > 0) {
      html += SEPARATOR;
    }
    // the BIN viewer is a file inside the folder: the folder isn't the last crumb then
    const isLast = i === segmentCount - 1 && !bin && !viewAtRoot;
    if (i === channelIndex && CHANNEL_PATTERN.test(segment)) {
      html += patchButton(segment, isLast, hasEmptyVersionSlot);
    } else if (isLast) {
      html += `<span class="seg cur">${escapeHtml(segment)}</span>`;
    } else {
      html += `<a class="seg" href="${href}">${escapeHtml(segment)}</a>`;
    }
  }

  if (viewAtRoot && !bin) {
    html += SEPARATOR + patchButton("latest", true, hasEmptyVersionSlot);
  }
  if (bin) {
    html += `${SEPARATOR}<span class="seg cur">${escapeHtml(bin)}</span>`;
  }
  return html;
}

/** the channel crumb: opens the patch popover, with the channel's version once a visit stored
 *  it (latest and known channels hold the slot until then) */
function patchButton(segment: string, isLast: boolean, hasEmptyVersionSlot: boolean): string {
  const key = versionKey(segment);
  const versions = JSON.parse(getStored("cd.ver") || "{}") as Record<string, string>;
  const version = versions[key] || "";
  let versionSlot = "";
  if (version || segment === "latest" || __CHAN__(key)) {
    const fadeIn = version && hasEmptyVersionSlot ? " in" : "";
    versionSlot = `<span class="v${fadeIn}">${escapeHtml(version)}</span>`;
  }
  const current = isLast ? " cur" : "";
  const label = segment === "latest" && segments.length === 1 ? t("games.live", "Live") : segment;
  return `<button class="patch${current}" popovertarget="patchpop" aria-haspopup="true">${escapeHtml(label)}${versionSlot}<svg class="i sm"><use href="#i-down"/></svg></button>`;
}

function refoldOnResize(nav: HTMLElement) {
  if (resizeObserver) {
    return;
  }
  resizeObserver = new ResizeObserver(() => {
    if (foldedWidth !== nav.clientWidth) {
      crumbs();
    }
  });
  resizeObserver.observe(nav);
}
