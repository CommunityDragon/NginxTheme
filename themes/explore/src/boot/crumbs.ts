// The breadcrumbs, folded to one line, and the JSON link.
import { $, esc, get } from "./dom";
import { watchRows } from "./listing";
import { bin, CH, P, r0, seg, vk } from "./route";
import { t } from "./text";

// crumbs: the bar's width at the last fold, and the observer that refolds when it changes
let cw = 0;
let ro: ResizeObserver | undefined;

// breadcrumbs + JSON link. Inline right after the pathbar. The patch segment opens the patch
// popover (#patchpop, filled by core). One line always: while the last crumb would be cut, the
// middle folds into one "…" link, one more folder at a time (again whenever the bar's width changes);
// fully folded and still cut, the patch drops its version (.nv), then the game crumb goes (.ng)
export const crumbs = () => {
  const nav = $("crumbs");
  const n = seg.length;
  const fresh = nav.querySelector(".v:empty");
  const m = Math.max(0, n - 3);
  const draw = (k: number) => {
    nav.classList.toggle("nv", k > m);
    nav.classList.toggle("ng", k > m + 1);
    k = Math.min(k, m);
    let href = "/";
    let html = n
      ? ""
      : `<span class="seg cur">${esc(t("list.root", "All patches"))}</span>`;
    seg.forEach((s, i) => {
      href += `${encodeURIComponent(s)}/`;
      const last = i === n - 1 && !bin;
      if (i) {
        if (i > 1 && i < k + 2) {
          if (i === k + 1)
            html += `<span class="sep">/</span><a class="seg" href="${href}" title="${esc(seg.slice(2, k + 2).join("/"))}">…</a>`;
          return;
        }
        html += '<span class="sep">/</span>';
      }
      if (i === (r0 ? 1 : 0) && CH.test(s)) {
        const v = (JSON.parse(get("cd.ver") || "{}") as Record<string, string>)[
          vk(s)
        ];
        // a channel's version arrives after a first visit: its slot is held (a skeleton) and fades in
        html += `<button class="patch${last ? " cur" : ""}" popovertarget="patchpop" aria-haspopup="true">${esc(s)}${v || s === "latest" || __CHAN__(vk(s)) ? `<span class="v${v && fresh ? " in" : ""}">${esc(v || "")}</span>` : ""}<svg class="i sm"><use href="#i-down"/></svg></button>`;
      } else
        html += last
          ? `<span class="seg cur">${esc(s)}</span>`
          : `<a class="seg" href="${href}">${esc(s)}</a>`;
    });
    // the BIN viewer is a file inside the folder: one more crumb
    if (bin)
      html += `<span class="sep">/</span><span class="seg cur">${esc(bin)}</span>`;
    nav.innerHTML = html;
  };
  const cut = () => {
    const l = nav.lastElementChild as HTMLElement;
    return l && l.scrollWidth > l.clientWidth;
  };
  const fold = () => {
    let k = 0;
    draw(k);
    while (cut() && k < m + (r0 && n > 1 ? 2 : 1)) draw(++k);
    return cut();
  };
  // fully folded and still cut (the two actions beside it: a 280px phone, or the BIN viewer in the
  // column beside the details card), the actions go under the crumbs (main.css .wrapped), which fold
  // again for the row they now have to themselves: the folder or file it is on reads whole
  const bar = nav.parentElement as HTMLElement;
  bar.classList.remove("wrapped");
  if (fold()) {
    bar.classList.add("wrapped");
    fold();
  }
  cw = nav.clientWidth;
  if (!ro) {
    ro = new ResizeObserver(() => cw !== nav.clientWidth && crumbs());
    ro.observe(nav);
  }
  ($("jsonA") as HTMLAnchorElement).href = `/json${P}`;
  watchRows();
};
