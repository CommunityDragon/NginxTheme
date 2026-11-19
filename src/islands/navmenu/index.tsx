// Nav menus as one NavigationMenu, after shadcn's navigation-menu (Base UI): the three panels
// (#gpop, #ppop, #lpop) move into one shared popup under the nav. Opening scales it in from the
// trigger; moving to another trigger slides its width, height and position over, while the old
// panel slides out one way and the new one in from the other, by trigger order. Opens on hover
// (mouse) or click, closes on leave, outside press or Esc; arrows and Tab move through it.
// Plain DOM, no Preact: the panels are already in the page. The CSS is inlined into this chunk
// (one file fewer in core's preload map, which is on the critical path).
import css from "./navmenu.css?inline";

const OPEN_DELAY = 50;
const CLOSE_DELAY = 50;
const DUR = 350; // the CSS transition, also how long an old panel stays for its exit
const OUT = 150;

export default function mount() {
  const d = document;
  const nav = d.getElementById("nav");
  if (!nav || nav.dataset.nm) return;
  nav.dataset.nm = "1";
  const sty = d.createElement("style");
  sty.textContent = css;
  d.head.append(sty);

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
    // a press before this chunk arrived opened the native popover: reopen it here
    if (p.matches(":popover-open")) {
      p.hidePopover();
      was = bs.length;
    }
    p.removeAttribute("popover");
    p.classList.remove("glass");
    p.hidden = true;
    pop.append(p);
    b.removeAttribute("popovertarget");
    b.setAttribute("aria-expanded", "false");
    b.setAttribute("aria-controls", id);
    bs.push(b);
    ps.push(p);
  }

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
  window.CD?.tr?.(pop);

  // ---- phones (after raw): the menu button opens a full-screen sheet under the nav instead of the
  // Projects dropdown: games, projects, community links, this page and the theme, with Support us
  // at the bottom; theme and settings move in from the nav. Built on the first tap, from the desktop menus' links.
  const h = d.documentElement;
  const phone = matchMedia("(max-width:860px)");
  const pj = d.getElementById("projBtn");
  const mb = pj?.querySelector(".mb");
  // three bars that fold into an X (the sprite's single path cannot)
  if (mb)
    mb.innerHTML =
      '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>';
  let mm: HTMLElement | undefined;
  let tMm = 0;
  const kids = (id: string) =>
    [...(d.getElementById(id)?.children || [])].map(
      (a) => a.cloneNode(true) as HTMLElement,
    );
  const icon = (n: string) => `<svg class=i><use href=#i-${n} /></svg>`;
  const t = (k: string, en: string) => window.CD?.t?.(k, en) ?? en;
  const build = () => {
    const m = d.createElement("div");
    m.id = "mm";
    m.hidden = true;
    m.setAttribute("role", "dialog");
    m.setAttribute("aria-modal", "true");
    m.setAttribute("aria-label", t("navbar.menu", "Menu"));
    const sec = (title: string, cls: string, els: Node[]) => {
      const x = d.createElement("section");
      x.innerHTML = `<h3>${title}</h3><div class="${cls}"></div>`;
      (x.lastChild as HTMLElement).append(...els);
      return x;
    };
    const games = kids("gpop");
    const g = window.CD?.g;
    for (const a of games) a.classList.toggle("on", a.dataset.g === g);
    const lk = kids("lpop");
    const pat = lk.pop() as HTMLAnchorElement;
    const box = d.createElement("div");
    box.className = "mmi";
    box.append(
      sec(t("games.label", "Games"), "mgm", games),
      sec(t("navbar.projects", "Projects"), "mpj", kids("ppop")),
      sec(t("footer.community", "Community"), "mlk", lk),
    );
    // this page: only where the listing has its Copy URL / JSON buttons
    const cp = d.getElementById("copyBtn");
    const js = d.getElementById("jsonA") as HTMLAnchorElement | null;
    if (cp && js) {
      const pg = d.createElement("div");
      pg.innerHTML = `<button type=button class=mc>${icon("link")}<span>${t("list.copy", "Copy URL")}</span></button><a class=mj href="${js.href}">${icon("braces")}<span>Open as JSON</span></a>`;
      (pg.firstChild as HTMLElement).onclick = () => cp.click();
      box.append(sec("This page", "mpg", [...pg.children]));
    }
    const ft = d.createElement("div");
    ft.className = "mft";
    ft.innerHTML = `<button type=button class=mset>${icon("gear")}<span data-i=settings.title>Settings</span></button><div class=mth role=group aria-label=Theme><button type=button data-t=l>${icon("sun")}Light</button><button type=button data-t=d>${icon("moon")}Dark</button></div><a class=support href="${pat.href}">${icon("heart")}<span data-i=navbar.supportUs>Support us</span></a>`;
    box.append(ft);
    m.append(box);
    nav.after(m);
    for (const el of m.querySelectorAll("[id]")) el.removeAttribute("id");
    window.CD?.tr?.(m);
    const th = m.querySelectorAll<HTMLElement>(".mth button");
    const mark = () => {
      for (const b of th)
        b.setAttribute(
          "aria-pressed",
          String((b.dataset.t === "d") === h.classList.contains("dark")),
        );
    };
    mark();
    // the gear leaves the nav on phones; this opens the same settings sheet (and loads it the first time)
    (m.querySelector(".mset") as HTMLElement).onclick = () => {
      menu(false);
      d.getElementById("setBtn")?.click();
    };
    (m.querySelector(".mth") as HTMLElement).onclick = (e) => {
      const b = (e.target as Element).closest("button");
      if (b && b.getAttribute("aria-pressed") === "false") {
        d.getElementById("themeBtn")?.click();
        mark();
      }
    };
    m.addEventListener("click", (e) => {
      if ((e.target as Element).closest("a[href]")) menu(false);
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
  const menu = (on = !h.classList.contains("mo"), kb?: boolean) => {
    if (!pj || on === h.classList.contains("mo")) return;
    if (on) mm ||= build();
    if (!mm) return;
    clearTimeout(tMm);
    pj.setAttribute("aria-expanded", String(on));
    pj.setAttribute("aria-label", on ? "Close menu" : "Menu");
    if (on) {
      hide();
      // the page may have moved on (client-side routing) since the sheet was built
      const js = d.getElementById("jsonA") as HTMLAnchorElement | null;
      const mj = mm.querySelector<HTMLAnchorElement>(".mj");
      if (js && mj) mj.href = js.href;
      (d.activeElement as HTMLElement | null)?.blur?.();
      mm.hidden = false;
      mm.scrollTop = 0;
      void mm.offsetWidth;
      h.classList.add("mo");
      if (kb) mm.querySelector<HTMLElement>("a[href]")?.focus();
    } else {
      h.classList.remove("mo");
      const m = mm;
      tMm = window.setTimeout(() => {
        m.hidden = true;
      }, 250);
      if (kb) pj.focus();
    }
    dispatchEvent(new Event("scroll")); // core's nav state: solid while open
  };
  d.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && h.classList.contains("mo")) menu(false, true);
  });
  phone.addEventListener("change", () => phone.matches || menu(false));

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
    b.addEventListener("click", () => {
      if (b === pj && phone.matches) return menu(undefined, false);
      // a click right after hover opened it keeps it open (the pointer was on its way to click)
      if (cur === i && Date.now() - hovAt > 400) hide();
      else show(i);
    });
    b.addEventListener("keydown", (e) => {
      const k = e.key;
      if (k === "ArrowDown" || (k === "Tab" && !e.shiftKey && cur === i)) {
        e.preventDefault();
        show(i);
        links()[0]?.focus();
      } else if (k === "ArrowRight" || k === "ArrowLeft") {
        const vis = bs.filter((x) => x.offsetParent);
        const j = vis.indexOf(b) + (k === "ArrowRight" ? 1 : -1);
        const n = vis[(j + vis.length) % vis.length];
        if (!n) return;
        e.preventDefault();
        n.focus();
        if (cur >= 0) show(bs.indexOf(n));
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
    const ls = links();
    const at = ls.indexOf(d.activeElement as HTMLElement);
    const k = e.key;
    if (k === "ArrowDown" || k === "ArrowUp") {
      e.preventDefault();
      const n = at + (k === "ArrowDown" ? 1 : -1);
      if (n < 0) bs[cur]?.focus();
      else ls[Math.min(n, ls.length - 1)]?.focus();
    } else if (k === "Tab") {
      // the panel lives at the end of <body>: keep Tab order as if it sat after its trigger
      if (e.shiftKey && at <= 0) {
        e.preventDefault();
        bs[cur]?.focus();
      } else if (!e.shiftKey && at === ls.length - 1) {
        e.preventDefault();
        const b = bs[cur];
        const all = [
          ...nav.querySelectorAll<HTMLElement>("a[href],button"),
        ].filter((x) => x.offsetParent);
        hide();
        all[all.indexOf(b) + 1]?.focus();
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
}
