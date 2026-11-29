// Nav menus as one NavigationMenu, after shadcn's navigation-menu (Base UI): the three panels
// (#gpop, #ppop, #lpop) move into one shared popup under the nav. Opening scales it in from the
// trigger; moving to another trigger slides its width, height and position over, while the old
// panel slides out one way and the new one in from the other, by trigger order. Opens on hover
// (mouse) or click, closes on leave, outside press or Esc; arrows and Tab move through it.
// Plain DOM, no Preact: the panels are already in the page. The CSS is inlined into this chunk
// (one file fewer in core's preload map, which is on the critical path).
import type { Ctx } from "../../core/ext/api";
import { esc } from "../../lib/html";
import { readList } from "../../lib/lists";
import css from "./navmenu.css?inline";

const OPEN_DELAY = 50;
const CLOSE_DELAY = 50;
const DUR = 350; // the CSS transition, also how long an old panel stays for its exit
const OUT = 150;

// own copies: a lazy chunk shared by navmenu alone would be a new request (lib/rows dec is canonical)
const dec = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

export default function mount(ctx: Ctx) {
  const d = document;
  const CD = window.CD;
  const nav = d.getElementById("nav");
  if (!nav || nav.dataset.nm) return;
  nav.dataset.nm = "1";
  const sty = d.createElement("style");
  sty.textContent = css;
  d.head.append(sty);

  const h = d.documentElement;
  const phone = matchMedia("(max-width:860px)");
  const full = matchMedia("(max-width:640px),(max-height:480px)"); // search's full-screen palette
  // the press that activated this was held by core and is replayed on its button once this returns,
  // so the button's own click handler below opens the panel (or, on a phone, the sheet)
  const pj = d.getElementById("projBtn");

  const pos = d.createElement("div");
  pos.className = "nmp";
  pos.hidden = true;
  const pop = d.createElement("div");
  pop.className = "nm glass";
  pos.append(pop);
  d.body.append(pos);

  const bs: HTMLElement[] = [];
  const ps: HTMLElement[] = [];
  let was = -1;
  for (const id of ["gpop", "ppop", "lpop"]) {
    const p = d.getElementById(id);
    const b = nav.querySelector<HTMLElement>(`[popovertarget="${id}"]`);
    if (!p || !b) continue;
    // the native popover is open (it was used before this extension was on): reopen it here
    if (p.matches(":popover-open")) {
      p.hidePopover();
      if (!(b === pj && phone.matches)) was = bs.length;
    }
    p.removeAttribute("popover");
    // and drop the fixed-popover geometry core placed it with then (main.ts), or the panel keeps
    // that left/top inside the shared popup
    p.removeAttribute("style");
    p.classList.remove("glass", "up");
    p.hidden = true;
    pop.append(p);
    b.removeAttribute("popovertarget");
    b.setAttribute("aria-expanded", "false");
    b.setAttribute("aria-controls", id);
    bs.push(b);
    ps.push(p);
  }
  // the current game, as raw marks it (main.css also highlights it from g-<game> on <html>)
  if (CD?.pt !== "home")
    for (const a of d.querySelectorAll<HTMLElement>("#gpop a[data-g]"))
      a.classList.toggle("on", a.dataset.g === CD?.g);

  // master's navbar has six items per menu; two of them live here rather than in the shell because
  // the critical path has no bytes left. Only the native-popover fallback shows five.
  const add = (
    id: string,
    after: number,
    href: string,
    icon: string,
    key: string,
    title: string,
    desc: string,
  ) => {
    const a = d.getElementById(id)?.querySelectorAll("a")[after];
    a?.insertAdjacentHTML(
      "afterend",
      `<a href="${href}"><svg class=i><use href=#i-${icon} /></svg><span class=tx><span data-i=${key}.title>${title}</span><small data-i=${key}.description>${desc}</small></span></a>`,
    );
  };
  add(
    "ppop",
    1,
    "https://universe.communitydragon.org/events",
    "folder",
    "navbar.projectsMenu.universe",
    "Universe",
    "Riot's event pages and assets, archived by year",
  );
  add(
    "lpop",
    1,
    "https://www.communitydragon.org/blog",
    "globe",
    "navbar.linksMenu.blog",
    "Blog",
    "Our blog page regarding updates to CommunityDragon",
  );
  CD?.tr?.(pop);

  // ---- phones (after raw): the menu button opens a full-screen sheet under the nav instead of the
  // Projects dropdown: search, games, pins, projects, community links, this page, settings and the
  // theme, with Support us at the bottom. Built on the first open, from the desktop menus' links.
  // The bar's phone layout is in main.css (mobile:chrome), there from the first paint.
  const t = (k: string, en: string) => CD?.t?.(k, en) ?? en;
  const mb = pj?.querySelector(".mb");
  // three bars that fold into an X (the sprite's single path cannot); drawn on the sprite's 24 grid
  if (mb) {
    mb.innerHTML =
      '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>';
    mb.setAttribute("viewBox", "0 0 24 24");
  }
  // on a phone the button is the menu, not Projects
  const role = () => {
    if (!pj) return;
    if (phone.matches) {
      pj.setAttribute("aria-label", t("navbar.menu", "Menu"));
      pj.setAttribute("aria-controls", "mm");
    } else {
      pj.removeAttribute("aria-label");
      pj.setAttribute("aria-controls", "ppop");
    }
  };
  role();
  let mm: HTMLElement | undefined;
  let tMm = 0;
  let refresh = () => {};
  const kids = (id: string) =>
    [...(d.getElementById(id)?.children || [])].map(
      (a) => a.cloneNode(true) as HTMLElement,
    );
  const icon = (n: string) => `<svg class=i><use href=#i-${n} /></svg>`;
  const sheet = () => d.getElementById("sheet") as HTMLDialogElement | null;
  const build = () => {
    const m = d.createElement("div");
    m.id = "mm";
    m.hidden = true;
    m.setAttribute("role", "dialog");
    m.setAttribute("aria-modal", "true");
    m.setAttribute("aria-label", t("navbar.menu", "Menu"));
    const sec = (title: string, cls: string, els: Node[]) => {
      const x = d.createElement("section");
      x.innerHTML = `<h3>${esc(title)}</h3><div class="${cls}"></div>`;
      (x.lastChild as HTMLElement).append(...els);
      return x;
    };
    const box = d.createElement("div");
    box.className = "mmi";
    // search first: a [data-search] button, so core opens the palette from it like any other. The
    // sheet stays until the palette is up over it (search says so), then goes: at once under a
    // full-screen palette once its backdrop is opaque, with its own fade under a card. Never stuck:
    // it goes after 1.5 s whatever happened.
    const sr = d.createElement("button");
    sr.type = "button";
    sr.className = "msr";
    sr.setAttribute("data-search", "");
    sr.innerHTML = `${icon("search")}<span></span>`;
    sr.addEventListener("click", () => {
      const go = () => {
        d.removeEventListener("cd:search-open", go);
        clearTimeout(tt);
        adopt();
        if (!full.matches) menu(false);
        else
          setTimeout(
            () => menu(false, false, true),
            matchMedia("(prefers-reduced-motion:reduce)").matches ? 0 : 120,
          );
      };
      d.addEventListener("cd:search-open", go);
      const tt = setTimeout(go, 1500);
    });
    const games = kids("gpop");
    for (const a of games)
      a.classList.toggle("on", CD?.pt !== "home" && a.dataset.g === CD?.g);
    // pins (the details panel's Pin): the sidebar that lists them is for wide screens only
    const pn = d.createElement("section");
    pn.className = "mps";
    const lk = kids("lpop");
    const pat = lk.pop() as HTMLAnchorElement;
    box.append(
      sr,
      sec(t("games.label", "Games"), "mgm", games),
      pn,
      sec(t("navbar.projects", "Projects"), "mpj", kids("ppop")),
      sec(t("footer.community", "Community"), "mlk", lk),
    );
    // this page: only where the listing has its Copy URL / JSON buttons
    const cp = d.getElementById("copyBtn");
    const js = d.getElementById("jsonA") as HTMLAnchorElement | null;
    if (cp && js && CD?.pt !== "home") {
      const pg = d.createElement("div");
      pg.innerHTML = `<button type=button class=mc>${icon("link")}<span>${esc(t("list.copy", "Copy URL"))}</span></button><a class=mj href="${esc(js.href)}">${icon("braces")}<span>${esc(t("list.openJson", "Open as JSON"))}</span></a>`;
      (pg.firstChild as HTMLElement).onclick = () => cp.click();
      box.append(
        sec(t("navbar.thisPage", "This page"), "mpg", [...pg.children]),
      );
    }
    const ft = d.createElement("div");
    ft.className = "mft";
    ft.innerHTML = `<button type=button class=mset aria-haspopup=dialog>${icon("gear")}<span data-i=settings.title>Settings</span></button><div class=mth role=group aria-label="${esc(t("settings.theme", "Theme"))}"><button type=button data-t=l>${icon("sun")}<span>${esc(t("theme.light", "Light"))}</span></button><button type=button data-t=d>${icon("moon")}<span>${esc(t("theme.dark", "Dark"))}</span></button></div><a class=support href="${esc(pat.href)}" target=_blank rel=noopener>${icon("heart")}<span data-i=navbar.supportUs>Support us</span></a>`;
    box.append(ft);
    m.append(box);
    (nav.closest("#no") || nav).after(m);
    for (const el of m.querySelectorAll("[id]")) el.removeAttribute("id");
    CD?.tr?.(m);
    const th = m.querySelectorAll<HTMLElement>(".mth button");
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
    const drawPins = () => {
      const l = readList("cd.pins");
      pn.hidden = !l.length;
      pn.innerHTML = l.length
        ? `<h3>${esc(t("pins.title", "Pinned"))}</h3><div class=mpn>${l
            .slice(0, 8)
            .map((p) => {
              const dir = p.endsWith("/");
              const n = dec(p.replace(/\/$/, "").split("/").pop() || "/");
              const i = p.lastIndexOf("/") + 1;
              const href = dir ? p : `${p.slice(0, i)}#f=${p.slice(i)}`;
              const ic = dir
                ? icon("folder")
                : '<span class=i style="background:currentColor;-webkit-mask:var(--i-file) center/contain no-repeat;mask:var(--i-file) center/contain no-repeat"></span>';
              return `<a href="${esc(href)}" title="${esc(dec(p))}">${ic}<span>${esc(n)}</span></a>`;
            })
            .join("")}</div>`
        : "";
    };
    // what may have changed since the last open: the scope (search label), pins, the theme, and the
    // page itself (the JSON link)
    refresh = () => {
      const q = d.getElementById("miniQ")?.innerHTML;
      (sr.lastElementChild as HTMLElement).innerHTML =
        q || esc(t("search.label", "Search"));
      const js = d.getElementById("jsonA") as HTMLAnchorElement | null;
      const mj = m.querySelector<HTMLAnchorElement>(".mj");
      if (js && mj) mj.href = js.href;
      drawPins();
      mark();
    };
    // the gear leaves the nav on phones; this opens the same settings sheet (loading it the first
    // time). The menu stays until the sheet is up, then goes at once under it: no gap, no flash.
    (m.querySelector(".mset") as HTMLElement).onclick = () => {
      // the dialog gives focus back on close to what had it when it opened: the menu button, not
      // this row (hidden by then, so focus would fall to <body>)
      pj?.focus({ preventScroll: true });
      d.getElementById("setBtn")?.click();
      let n = 0;
      const wait = () =>
        sheet()?.open || ++n > 180
          ? menu(false, false, true)
          : requestAnimationFrame(wait);
      wait();
    };
    (m.querySelector(".mth") as HTMLElement).onclick = (e) => {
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
        held &&
        !e.defaultPrevented &&
        e.button === 0 &&
        !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) &&
        !a.target &&
        !a.hasAttribute("download")
      ) {
        e.preventDefault();
        held = false;
        menu(false);
        location.replace(a.href);
      } else menu(false);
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
    return m;
  };

  // Back (Android's, the iOS edge swipe) closes the sheet first: it holds one history entry (same
  // URL) while open. Closed any other way, that entry is dropped again (skip: its popstate is ours,
  // nothing else needs to see it, and the page must not scroll for it).
  let held = false;
  let skip = 0;
  let at = "";
  let restore: ScrollRestoration = "auto";
  // Search opened from the sheet takes its entry over (ms, marked with its URL: a copy another
  // extension pushes under another URL is not it) instead of the sheet dropping it: Back then closes
  // search, and no history traversal runs while search focuses its field (on iOS one blocked the
  // page for up to a second as the keyboard came up). Once search has closed some other way, that
  // entry repeats the page under it (own): the next menu reuses it, and a Back onto the page under
  // it steps on to the entry before, so no press is lost.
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
        menu(false);
      } else if (mine()) {
        // onto search's entry again (Back from a later one): the page as it stands
        own = true;
        ownAt = location.href;
      } else if (own) {
        own = false;
        // off it to another URL (a result in this folder sets #f=): an ordinary step
        if (location.href !== ownAt) return;
        e.stopImmediatePropagation();
        const x = d.querySelector<HTMLElement>(
          "#searchRoot .cds-w:not(.bye) .cds-x",
        );
        if (x) x.click();
        else history.back();
      } else if (history.state?.mm) {
        // Forward onto the entry a closed menu left behind: the menu again, as Back took it away.
        // With a dialog up (Settings, opened from the menu) or on a wide screen it is skipped instead.
        e.stopImmediatePropagation();
        if (!phone.matches || d.querySelector("dialog[open]")) back();
        else {
          held = true;
          at = location.href;
          menu(true);
        }
      }
    },
    true,
  );

  // quick: no fade, for a hand-off to what opens on top (search, settings)
  const menu = (
    on = !h.classList.contains("mo"),
    kb?: boolean,
    quick?: boolean,
  ) => {
    if (!pj || on === h.classList.contains("mo")) return;
    if (on) mm ||= build();
    if (!mm) return;
    clearTimeout(tMm);
    // first: hide() resets the expanded state of a desktop trigger, the menu button included
    if (on) hide();
    pj.setAttribute("aria-expanded", String(on));
    pj.setAttribute(
      "aria-label",
      on ? t("navbar.closeMenu", "Close menu") : t("navbar.menu", "Menu"),
    );
    if (on) {
      refresh();
      (d.activeElement as HTMLElement | null)?.blur?.();
      mm.hidden = false;
      mm.scrollTop = 0;
      void mm.offsetWidth;
      h.classList.add("mo");
      hold();
      if (kb) mm.querySelector<HTMLElement>("a[href],button")?.focus();
      // Settings and search are a tap away: the extensions listening for this get ready
      ctx.hooks.emit("nav:open");
    } else {
      const m = mm;
      if (quick) {
        h.classList.add("mmq");
        m.hidden = true;
        requestAnimationFrame(() =>
          requestAnimationFrame(() => h.classList.remove("mmq")),
        );
      } else
        tMm = window.setTimeout(() => {
          m.hidden = true;
        }, 250);
      h.classList.remove("mo");
      release();
      if (kb) pj.focus();
    }
    dispatchEvent(new Event("scroll")); // core's nav state: solid and blurred while open
  };
  d.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && h.classList.contains("mo")) menu(false, true);
  });
  phone.addEventListener("change", () => {
    role();
    if (!phone.matches) menu(false);
  });

  let cur = -1;
  let hovAt = 0;
  let tOpen = 0;
  let tClose = 0;
  let tHide = 0;
  const outs = new Map<HTMLElement, number>();
  const reflow = () => pop.offsetWidth;

  const place = (i: number) => {
    const a = bs[i].getBoundingClientRect();
    const p = ps[i];
    const w = p.offsetWidth;
    const left = Math.max(8, Math.min(a.left, innerWidth - w - 8));
    pos.style.top = `${a.bottom + 8}px`;
    pos.style.left = `${left}px`;
    pop.style.width = `${w}px`;
    pop.style.height = `${p.offsetHeight}px`;
    pop.style.transformOrigin = `${a.left + a.width / 2 - left}px 0`;
  };

  const show = (i: number) => {
    clearTimeout(tClose);
    clearTimeout(tHide);
    if (i === cur) return;
    const p = ps[i];
    const t = outs.get(p);
    if (t) {
      clearTimeout(t);
      outs.delete(p);
    }
    p.classList.remove("nmo");
    p.hidden = false;
    if (cur < 0 || pos.hidden || pop.classList.contains("nme")) {
      // fresh open: jump into place, then scale in
      for (const q of ps) if (q !== p) q.hidden = true;
      pos.hidden = false;
      pos.classList.add("ni");
      pop.classList.remove("nme");
      pop.classList.add("nms");
      p.classList.remove("nmi");
      place(i);
      reflow();
      pos.classList.remove("ni");
      pop.classList.remove("nms");
    } else {
      // switch: old panel out one way, new one in from the other, popup morphs between them
      const old = ps[cur];
      const fwd = i > cur;
      p.style.setProperty("--nx", fwd ? "50%" : "-50%");
      old.style.setProperty("--nx", fwd ? "-50%" : "50%");
      p.classList.add("nmi");
      reflow();
      place(i);
      p.classList.remove("nmi");
      old.classList.add("nmo");
      outs.set(
        old,
        window.setTimeout(() => {
          outs.delete(old);
          old.classList.remove("nmo");
          if (ps[cur] !== old) old.hidden = true;
        }, DUR),
      );
      bs[cur].setAttribute("aria-expanded", "false");
    }
    cur = i;
    bs[i].setAttribute("aria-expanded", "true");
  };

  const hide = (focus?: boolean) => {
    clearTimeout(tOpen);
    clearTimeout(tClose);
    if (cur < 0) return;
    const b = bs[cur];
    b.setAttribute("aria-expanded", "false");
    if (focus) b.focus();
    cur = -1;
    pop.classList.add("nme");
    tHide = window.setTimeout(() => {
      pos.hidden = true;
      pop.classList.remove("nme");
      for (const q of ps) q.hidden = true;
    }, OUT);
  };

  const later = () => {
    clearTimeout(tOpen);
    clearTimeout(tClose);
    tClose = window.setTimeout(() => hide(), CLOSE_DELAY);
  };

  const links = () =>
    cur < 0 ? [] : [...ps[cur].querySelectorAll<HTMLElement>("a[href]")];

  // the next (or previous) trigger in the bar, its panel open if one is: Left/Right on a trigger,
  // or past a panel's edge column
  const step = (b: HTMLElement, by: number) => {
    const vis = bs.filter((x) => x.offsetParent);
    const n = vis[(vis.indexOf(b) + by + vis.length) % vis.length];
    if (!n) return;
    n.focus();
    if (cur >= 0) show(bs.indexOf(n));
  };

  bs.forEach((b, i) => {
    b.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse") return;
      clearTimeout(tClose);
      clearTimeout(tOpen);
      if (cur >= 0) {
        if (cur !== i) hovAt = Date.now();
        show(i);
      } else
        tOpen = window.setTimeout(() => {
          hovAt = Date.now();
          show(i);
        }, OPEN_DELAY);
    });
    b.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "mouse") later();
    });
    b.addEventListener("click", (e) => {
      // a keyboard press (no pointer) moves focus into the sheet, and back to the button on close
      if (b === pj && phone.matches) return menu(undefined, e.detail === 0);
      // a click right after hover opened it keeps it open (the pointer was on its way to click)
      if (cur === i && Date.now() - hovAt > 400) hide();
      else show(i);
    });
    b.addEventListener("keydown", (e) => {
      const k = e.key;
      if (b === pj && phone.matches) return; // the sheet's button, not a menubar trigger
      if (k === "ArrowDown" || (k === "Tab" && !e.shiftKey && cur === i)) {
        e.preventDefault();
        show(i);
        links()[0]?.focus();
      } else if (k === "ArrowRight" || k === "ArrowLeft") {
        e.preventDefault();
        step(b, k === "ArrowRight" ? 1 : -1);
      }
    });
  });

  pos.addEventListener("pointerenter", () => {
    clearTimeout(tClose);
    clearTimeout(tHide);
  });
  pos.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") later();
  });
  pos.addEventListener("keydown", (e) => {
    if (cur < 0) return;
    const ls = links();
    const at = ls.indexOf(d.activeElement as HTMLElement);
    const k = e.key;
    // the two-column panels move like the grid they are: Up/Down by a row, Left/Right by a column
    const cols =
      getComputedStyle(ps[cur]).gridTemplateColumns.split(" ").length || 1;
    if (k === "ArrowDown" || k === "ArrowUp") {
      e.preventDefault();
      const n = at < 0 ? 0 : at + (k === "ArrowDown" ? cols : -cols);
      if (n < 0) bs[cur]?.focus();
      else ls[Math.min(n, ls.length - 1)]?.focus();
    } else if ((k === "ArrowRight" || k === "ArrowLeft") && at >= 0) {
      e.preventDefault();
      const c = at % cols;
      const by = k === "ArrowRight" ? 1 : -1;
      if (c + by < 0 || c + by >= cols || !ls[at + by]) step(bs[cur], by);
      else ls[at + by].focus();
    } else if (k === "Tab") {
      // the panel lives at the end of <body>: keep Tab order as if it sat after its trigger
      if (e.shiftKey && at <= 0) {
        e.preventDefault();
        bs[cur]?.focus();
      } else if (!e.shiftKey && at === ls.length - 1) {
        // back on the trigger, the browser's own Tab carries on to whatever follows it
        bs[cur]?.focus();
        hide();
      }
    }
  });

  d.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && cur >= 0) hide(true);
  });
  d.addEventListener(
    "pointerdown",
    (e) => {
      const t = e.target as Node;
      if (cur >= 0 && !pos.contains(t) && !bs.some((b) => b.contains(t)))
        hide();
    },
    { passive: true },
  );
  addEventListener("resize", () => hide(), { passive: true });
  pos.addEventListener("click", (e) => {
    if ((e.target as Element).closest("a")) hide();
  });

  if (was >= 0) show(was);
  // on a phone, build the (hidden) sheet ahead, so the first tap only has to show it
  else if (phone.matches)
    (window.requestIdleCallback ?? setTimeout)(() => {
      mm ||= build();
    });
  // activated by the pointer over a trigger: its pointerenter came before this, so open it as that
  // would have (if the pointer is still there)
  else if (matchMedia("(hover:hover)").matches) {
    const i = bs.findIndex((b) => b.matches(":hover"));
    if (i >= 0)
      tOpen = window.setTimeout(() => {
        if (cur < 0 && bs[i].matches(":hover")) {
          hovAt = Date.now();
          show(i);
        }
      }, OPEN_DELAY);
  }
}
