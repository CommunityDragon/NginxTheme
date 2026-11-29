// Core: the only module script on every page (a deferred module, so it runs after the whole
// listing is parsed). Everything visible was already decided by the inline boot script; this adds
// behaviour only: nav state, theme toggle, popover placement, filter, copy, notice, recents and the
// extension host (./ext/host.ts). Anything bigger is an extension (src/extensions/*), loaded with
// import() when its manifest says: on a press, hover or focus, a hook, the page it is on, or idle.
import "../styles/main.css";
import { start } from "./ext/host";
import { route } from "./route";
import { onScroll, scroller, sy } from "./scroll";

const CD = window.CD;
const d = document;
const h = d.documentElement;
const cl = h.classList;
const has = (c: string) => cl.contains(c);
const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  d.getElementById(id) as T | null;
const r = route(CD);
const filt = $<HTMLInputElement>("filt");

// ---- toast -------------------------------------------------------------------------------------
let tt: ReturnType<typeof setTimeout> | number = 0;
const toast = (msg: string, ms = 1800) => {
  const el = $("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("on");
  clearTimeout(tt);
  tt = setTimeout(() => el.classList.remove("on"), ms);
};

// ---- nav: blur once scrolled, solid (page text colour) once the page sheet reaches it, ms (mini
// search) once the hero search is behind it. The sheet's top edge is #page + its --st offset. ----
const nav = $("nav") as HTMLElement; // always in the shell
const page = $("page");
const hs = $("heroQ")?.parentElement; // the hero search button
// 404: no sheet (#page is hidden), the footer is the first thing to reach the bar
const ft = CD.pt === "nf" ? d.querySelector("footer.site") : null;
// the sheet's --st offset (theme dependent)
const st = () =>
  parseFloat(getComputedStyle(page as HTMLElement).getPropertyValue("--st")) ||
  0;
// scroll events already come at most once a frame, so no rAF throttle
const br = (el: Element) => el.getBoundingClientRect();
const navState = () => {
  const bar = nav.offsetHeight;
  const c = nav.classList;
  const mo = has("mo"); // the phone menu (navmenu extension) is open
  const solid = !page || mo || br(page).top + st() <= bar / 2;
  const sr = hs && br(hs);
  c.toggle("blur", sy() > 0 || mo);
  c.toggle("solid", solid);
  c.toggle("ms", sr?.height ? sr.bottom <= bar : solid);
  // ovf: the footer is under the bar, which then drops its white-on-art colours (main.css)
  if (ft) c.toggle("ovf", br(ft).top <= bar);
};
navState();
onScroll(navState);

// ---- iPhone Safari 26.0 (html.edge): once a keyboard has been up, Safari keeps the visual
// viewport G px (some 20) shorter than the layout viewport whenever its own bar is small, and then
// draws everything fixed or sticky too high: by as much as the page has moved down since it last
// turned, up to that difference, and back again on the way up (WebKit 297779; only restarting
// Safari clears it). The bar therefore hangs from the bottom of the layout viewport (#no, main.css):
// as Safari's bar shrinks, that bottom goes down by as much as Safari takes the bar up, with no
// script in between. What is left to do here is to tell #no how far down that is (--k):
// min(G, up + e), where e is how far Safari's bar is out (100lvh - innerHeight) and up is how far
// Safari draws fixed boxes too high, counted from the scroll alone (visualViewport.offsetTop is no
// measure of it) and led by one step of the scroll once two go the same way (a first step of 3px
// or more by 1px only), as what is set here reaches the screen a frame or more late. G is read
// whenever the difference shows (it is 100lvh - visualViewport.height then) and kept in
// sessionStorage by width, as the stale keyboard outlives the page; a tab that turns out to have
// none (no difference with Safari's bar further in than G) gives it up. With no G (any healthy
// Safari), an open keyboard or a zoomed page nothing is set at all. Same as raw's page.js.
const no = $("no");
const vv = window.visualViewport;
if (has("edge") && no && vv) {
  const F = 1000 / 60; // a frame, ms
  let L = 0; // 100lvh, read again whenever the looks start: Safari can lay a page out before its own bars are in place
  let up = 0; // how far Safari draws fixed boxes too high, px
  let set = 0; // what #no has now
  let py = sy(); // the frame before: the scroll,
  let pg = 0; // the difference,
  let pd = 0; // the scroll's step
  let pt = 0; // and its time
  let gw = 0; // the width G belongs to (a turned phone has its own),
  let G = 0; // and G
  let run = 0; // frames still to look at
  let raf = 0; // the next frame's look, once asked for
  let hold = 0; // the keyboard is still leaving until then
  const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  // (by selector rather than raw's tag name test: onKey's below starts the same, so it costs next to
  // nothing in the core budget)
  const typing = () => {
    const e = d.activeElement as HTMLElement | null;
    return !!e && (e.matches("input,textarea,select") || e.isContentEditable);
  };
  const keep = (v: number) => {
    G = v;
    try {
      sessionStorage[`navg${gw}`] = v;
    } catch {}
  };
  const pin = () => {
    const t = performance.now();
    const m = (t - pt) / F; // frames since the last look
    if (m < 0.4) return; // this frame has had its look
    const n = !run && pt ? 1 : m; // the looks had stopped: what is new came in the frame before
    const y = sy();
    const q = Math.abs(vv.scale - 1) > 0.01 || typing() || t < hold; // nothing to go by
    const g = q ? 0 : innerHeight - vv.height;
    const dy = y - py;
    if (!run) L = no.getBoundingClientRect().height + set;
    if (innerWidth !== gw) {
      gw = innerWidth;
      G = 0;
      try {
        G = +sessionStorage[`navg${gw}`] || 0;
      } catch {}
    }
    const e = L - innerHeight;
    let c = 0;
    if (g > 0.5 && g < 60) {
      if (Math.abs(g + e - G) > 0.25) keep(g + e);
      up = cl(up + dy, 0, g);
      // the scroll's step once the one before went the same way; a first one of 3px a frame or
      // more leads by 1px only, all a lead may cost when the finger turns right after it
      c = cl(
        up +
          (n < 4
            ? dy * pd > 0
              ? dy / n
              : Math.abs(dy) >= 3 * n
                ? Math.sign(dy)
                : 0
            : 0),
        0,
        g,
      );
    } else {
      up = 0;
      if (!q && e < G - 1) keep(Math.max(e, 0));
    }
    c = q
      ? 0
      : cl(Math.round((c + e) * devicePixelRatio) / devicePixelRatio, 0, G);
    run = dy || g !== pg ? 3 : run && run - 1;
    py = y;
    pg = g;
    pd = m < 4 ? dy : 0; // in real frames, even when the looks had stopped
    pt = t;
    if (c !== set) {
      set = c;
      no.style.setProperty("--k", `${c}px`);
    }
  };
  // looked at on every scroll and resize, and once a frame until three have brought nothing new
  const frame = () => {
    raf = 0;
    pin();
    if (run) raf = requestAnimationFrame(frame);
  };
  const look = () => {
    pin();
    if (!raf) raf = requestAnimationFrame(frame);
  };
  addEventListener(
    "focusout",
    () => {
      hold = performance.now() + 600;
      look();
    },
    true,
  );
  onScroll(look);
  // (the window's own resize too: Safari's bar moves innerHeight alone while the difference shows)
  addEventListener("resize", look);
  vv.addEventListener("resize", look);
  vv.addEventListener("scroll", look);
  look();
}
// ...and whenever the page moves under the bar without a scroll of its own: the hero grows and
// shrinks while the extensions build (Safari has no scroll anchoring to hide it). Each edge navState
// measures is an IntersectionObserver edge, so crossing it calls navState: the hero search's bottom
// at the bar (ms), the hero's bottom where the sheet below it (#page, --st) reaches half the bar
// (solid), and on 404 the end of <main> where the footer reaches the bar (ovf).
// Set again when the bar, the layout or the theme (--st) changes.
let ios: IntersectionObserver[] = [];
const watch = () => {
  for (const o of ios) o.disconnect();
  ios = [];
  const h = nav.offsetHeight;
  // navState whenever el's bottom passes y px from the top of the screen, either way
  const edge = (el: Element | null | undefined, y: number) => {
    if (!el) return;
    const o = new IntersectionObserver(navState, {
      rootMargin: `${-y}px 0px 0px`,
    });
    o.observe(el);
    ios.push(o);
  };
  edge(hs, h);
  const hero = $("hero");
  if (page && hero && !ft)
    edge(hero, h / 2 - st() - (br(page).top - br(hero).bottom));
  const m = $("main");
  if (ft && m) edge(m, h - (br(ft).top - br(m).bottom));
};
watch();
addEventListener(
  "resize",
  () => {
    navState();
    watch();
  },
  { passive: true },
);

// ---- theme: toggle stores an explicit choice; without one, follow the system ------------------
const mq = matchMedia("(prefers-color-scheme: dark)");
// no transition runs across the switch (.notr): the nav's colour fade would trail the page
const setDark = (on: boolean) => {
  cl.add("notr");
  cl.toggle("dark", on);
  watch(); // the sheet's --st is the light theme's
  // the declared scheme follows the page (boot.ts sets it before the first paint; seo.ts keeps
  // theme-color in step with html.dark)
  const cs = d.querySelector<HTMLMetaElement>("meta[name=color-scheme]");
  if (cs) cs.content = on ? "dark" : "light";
  requestAnimationFrame(() => requestAnimationFrame(() => cl.remove("notr")));
};
mq.addEventListener("change", (e) => {
  if (!CD.get("cd.theme")) setDark(e.matches);
});
$("themeBtn")?.addEventListener("click", () => {
  const dark = !has("dark");
  setDark(dark);
  CD.set("cd.theme", dark === mq.matches ? null : dark ? "dark" : "light");
  navState();
});

// ---- popovers: native [popover] (they work without JS); here they open under their button ----
// .popv[popover] is fixed (main.css), so the button's viewport rect is all it takes, whatever the
// page has scrolled (and wherever it scrolls: html.edge). Too little room below and more above: it
// opens upwards instead (by its bottom). Its height isn't known before it opens (and the patch
// extension fills it in its own beforetoggle, or later on a first press), so it is placed with the
// height it had last time, then again from its real one: a ResizeObserver on its children fires
// once they lay out (and when one is filled later), before that frame paints. Not on the popover
// itself: placing it sets its max-height, which would resize it again within the same frame (a
// "ResizeObserver loop" error). A scroll closes it.
const pops = d.querySelectorAll<HTMLElement>(".popv[popover]");
let popY = 0;
const place = (p: HTMLElement, b: Element, hgt: number) => {
  const a = br(b);
  const w = Math.min(340, innerWidth - 16);
  const below = innerHeight - a.bottom - 16;
  const up = below < hgt && a.top - 16 > below;
  const s = p.style;
  s.left = `${Math.max(8, Math.min(a.left, innerWidth - w - 8))}px`;
  s.top = up ? "auto" : `${a.bottom + 8}px`;
  s.bottom = up ? `${innerHeight - a.top + 8}px` : "auto";
  s.maxHeight = `${Math.max(160, up ? a.top - 16 : below)}px`;
  p.classList.toggle("up", up);
};
for (const p of pops) {
  let hgt = 0; // its content's height the last time it was open (0: not yet, so below)
  let by: Element | null = null; // the button that opened it
  const ro = new ResizeObserver(() => {
    const h = p.scrollHeight;
    if (!by || !h || h === hgt || !p.matches(":popover-open")) return;
    hgt = h;
    const was = p.classList.contains("up");
    place(p, by, h);
    // turned round while coming in: come in from the new side (its own duration and easing)
    const tr =
      was !== p.classList.contains("up") &&
      p
        .getAnimations()
        .find((a) => (a as CSSTransition).transitionProperty === "transform");
    if (tr) {
      const t = tr.effect?.getTiming();
      tr.cancel();
      p.animate(
        { transform: [`translateY(${was ? -6 : 6}px) scale(.97)`, "none"] },
        { duration: t?.duration as number, easing: t?.easing },
      );
    }
  });
  for (const c of p.children) ro.observe(c);
  p.addEventListener("beforetoggle", (e) => {
    if ((e as ToggleEvent).newState !== "open") return;
    by =
      (e as ToggleEvent & { source?: Element | null }).source ||
      d.querySelector(`[popovertarget="${p.id}"]`);
    if (!by) return;
    place(p, by, hgt);
    popY = sy();
  });
}
const popClose = () => {
  for (const p of pops) if (p.matches(":popover-open")) p.hidePopover();
};
onScroll(() => Math.abs(sy() - popY) > 8 && popClose());
addEventListener("resize", popClose, { passive: true });

// ---- filter: hides rows in place; huge listings hand the query to the vlist extension --------
// On a folder page "/" goes to the filter (its hint says so); elsewhere it opens search. Registered
// before the extension host's keys, which skip a key taken here.
d.addEventListener("keydown", (e) => {
  if (
    e.key === "/" &&
    !(e.ctrlKey || e.metaKey || e.altKey) &&
    CD.pt === "dir" &&
    filt?.offsetParent &&
    !(e.target as Element).closest?.(
      "input,textarea,select,[contenteditable],dialog,[role=dialog],#searchRoot",
    )
  ) {
    e.preventDefault();
    filt.focus();
  }
});
const empty = $("empty");
const cnt = $("cnt");
const total = cnt?.textContent || "";
if (filt) {
  let raf = 0;
  // typing deep in a long folder (phones: the toolbar rides under the nav, details.css html.tbs) the
  // results start right under the filter; else the page, now shorter, is left at its footer
  const anchor = () => {
    const tb = filt.closest(".toolbar");
    const list = $(has("gv") ? "grid" : "list");
    if (!tb || !list) return;
    const y = br(list).top - br(tb).bottom - 8;
    // scrollTo: iPhone Safari 26 applies an instant scrollBy of #sc a second time, later
    if (y < 0) scroller().scrollTo({ top: sy() + y, behavior: "instant" });
  };
  filt.addEventListener("input", () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const q = filt.value.trim().toLowerCase();
      if (CD.big) {
        d.dispatchEvent(new CustomEvent("cd:filter", { detail: q }));
        anchor();
        return;
      }
      const rows = (
        d.querySelector("#list tbody") as HTMLTableSectionElement | null
      )?.rows;
      if (!rows) return;
      let shown = 0;
      for (const row of rows) {
        if (row.className === "up") continue;
        const a = row.cells[0]?.firstElementChild as HTMLAnchorElement | null;
        const hit =
          !q || (a?.title || a?.textContent || "").toLowerCase().includes(q);
        if (row.hidden === hit) row.hidden = !hit;
        if (hit) shown++;
      }
      if (empty) empty.hidden = shown > 0;
      if (cnt)
        cnt.textContent = q
          ? CD.f(CD.t("list.of", "{n} of {total}"), {
              n: shown.toLocaleString(CD.lang),
              total: CD.n.toLocaleString(CD.lang),
            })
          : total;
      anchor();
    });
  });
}

// ---- copy URL ------------------------------------------------------------------------------------
$("copyBtn")?.addEventListener("click", () => {
  navigator.clipboard?.writeText(location.href).then(
    () => toast(CD.t("list.copied", "Copied")),
    () => {},
  );
});

// ---- donation notice: hidden for 14 days (the boot script reads cd.notice before paint) ---------
$("noticeX")?.addEventListener("click", () => {
  CD.set("cd.notice", String(Date.now()));
  cl.add("nn");
});

// ---- recents: the last folders visited, shown by the side extension --------------------------------
if (CD.pt === "dir" && !CD.vw) {
  let rec: string[] = [];
  try {
    rec = JSON.parse(CD.get("cd.recent") || "[]");
  } catch {}
  const p = location.pathname;
  CD.set(
    "cd.recent",
    JSON.stringify([p, ...rec.filter((x) => x !== p)].slice(0, 8)),
  );
}

// ---- extensions ----------------------------------------------------------------------------------
start(CD, r, toast);
// per-page title, description, canonical and breadcrumbs: its own small chunk, off the critical path
import("./seo").then((m) => m.seo(CD, r));
