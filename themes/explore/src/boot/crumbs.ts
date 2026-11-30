// The breadcrumbs, folded to one line, and the JSON link.
import { $, escapeHtml, getStored } from "./dom";
import { watchRows } from "./listing";
import { bin, CHANNEL_PATTERN, gameRoot, pathname, segments, versionKey } from "./route";
import { t } from "./text";

// the bar's width at the last fold, and the observer that refolds when it changes
let foldedWidth = 0;
let resizeObserver: ResizeObserver | undefined;

/** CD.fillCrumbs: the breadcrumbs and the JSON link, called inline right after the pathbar. The
 *  patch segment opens the patch popover (#patchpop, filled by core). One line always: while the
 *  last crumb would be cut, the middle folds into one "…" link, one more folder at a time (again
 *  whenever the bar's width changes); fully folded and still cut, the patch drops its version
 *  (.is-version-hidden), then the game crumb goes (.is-game-hidden) */
export const crumbs = () => {
  const nav = $("crumbs");
  const segmentCount = segments.length;
  const emptyVersionSlot = nav.querySelector(".v:empty");
  const maxFold = Math.max(0, segmentCount - 3);
  const draw = (foldCount: number) => {
    nav.classList.toggle("is-version-hidden", foldCount > maxFold);
    nav.classList.toggle("is-game-hidden", foldCount > maxFold + 1);
    foldCount = Math.min(foldCount, maxFold);
    let href = "/";
    let html = segmentCount
      ? ""
      : `<span class="seg cur">${escapeHtml(t("list.root", "All patches"))}</span>`;
    segments.forEach((segment, i) => {
      href += `${encodeURIComponent(segment)}/`;
      const last = i === segmentCount - 1 && !bin;
      if (i) {
        if (i > 1 && i < foldCount + 2) {
          if (i === foldCount + 1)
            html += `<span class="crumbs__separator">/</span><a class="seg" href="${href}" title="${escapeHtml(segments.slice(2, foldCount + 2).join("/"))}">…</a>`;
          return;
        }
        html += '<span class="crumbs__separator">/</span>';
      }
      if (i === (gameRoot ? 1 : 0) && CHANNEL_PATTERN.test(segment)) {
        const version = (JSON.parse(getStored("cd.ver") || "{}") as Record<string, string>)[
          versionKey(segment)
        ];
        // a channel's version arrives after a first visit: its slot is held (a skeleton) and fades
        // in
        html += `<button class="patch${last ? " cur" : ""}" popovertarget="patchpop" aria-haspopup="true">${escapeHtml(segment)}${version || segment === "latest" || __CHAN__(versionKey(segment)) ? `<span class="v${version && emptyVersionSlot ? " in" : ""}">${escapeHtml(version || "")}</span>` : ""}<svg class="i sm"><use href="#i-down"/></svg></button>`;
      } else
        html += last
          ? `<span class="seg cur">${escapeHtml(segment)}</span>`
          : `<a class="seg" href="${href}">${escapeHtml(segment)}</a>`;
    });
    // the BIN viewer is a file inside the folder: one more crumb
    if (bin)
      html += `<span class="crumbs__separator">/</span><span class="seg cur">${escapeHtml(bin)}</span>`;
    nav.innerHTML = html;
  };
  const isLastCut = () => {
    const lastCrumb = nav.lastElementChild as HTMLElement;
    return lastCrumb && lastCrumb.scrollWidth > lastCrumb.clientWidth;
  };
  const fold = () => {
    let foldCount = 0;
    draw(foldCount);
    while (isLastCut() && foldCount < maxFold + (gameRoot && segmentCount > 1 ? 2 : 1))
      draw(++foldCount);
    return isLastCut();
  };
  // fully folded and still cut (the two actions beside it: a 280px phone, or the BIN viewer in the
  // column beside the details card), the actions go under the crumbs (main.css .wrapped), which
  // fold again for the row they now have to themselves: the folder or file it is on reads whole
  const bar = nav.parentElement as HTMLElement;
  bar.classList.remove("wrapped");
  if (fold()) {
    bar.classList.add("wrapped");
    fold();
  }
  foldedWidth = nav.clientWidth;
  if (!resizeObserver) {
    resizeObserver = new ResizeObserver(() => foldedWidth !== nav.clientWidth && crumbs());
    resizeObserver.observe(nav);
  }
  ($("jsonA") as HTMLAnchorElement).href = `/json${pathname}`;
  watchRows();
};
