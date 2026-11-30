// The phone sheet's markup: search, games, pins, projects, community links, this page, settings
// and the theme, with Support us at the bottom, from the desktop menus' links.
import { escapeHtml } from "../../../lib/html";
import { icon, word } from "./words";

export interface SheetMarkup {
  /** #mm, placed after the nav, hidden */
  sheet: HTMLElement;
  /** the search row */
  search: HTMLButtonElement;
  /** the pins section, drawn on each open */
  pins: HTMLElement;
}

const kids = (id: string) =>
  [...(document.getElementById(id)?.children || [])].map((a) => a.cloneNode(true) as HTMLElement);

const section = (title: string, cls: string, els: Node[]) => {
  const x = document.createElement("section");
  x.innerHTML = `<h3>${escapeHtml(title)}</h3><div class="${cls}"></div>`;
  (x.lastChild as HTMLElement).append(...els);
  return x;
};

export function sheetMarkup(nav: HTMLElement): SheetMarkup {
  const d = document;
  const CD = window.CD;
  const m = d.createElement("div");
  m.id = "mm";
  m.hidden = true;
  m.setAttribute("role", "dialog");
  m.setAttribute("aria-modal", "true");
  m.setAttribute("aria-label", word("navbar.menu", "Menu"));
  const box = d.createElement("div");
  box.className = "phone-menu__inner";
  // search first: a [data-search] button, so core opens the palette from it like any other
  const sr = d.createElement("button");
  sr.type = "button";
  sr.className = "phone-menu__search";
  sr.setAttribute("data-search", "");
  sr.innerHTML = `${icon("search")}<span></span>`;
  const games = kids("gpop");
  for (const a of games)
    a.classList.toggle("on", CD?.pageType !== "home" && a.dataset.g === CD?.game);
  const pn = d.createElement("section");
  pn.className = "phone-menu__pins-section";
  const lk = kids("lpop");
  const pat = lk.pop() as HTMLAnchorElement;
  box.append(
    sr,
    section(word("games.label", "Games"), "mgm", games),
    pn,
    section(word("navbar.projects", "Projects"), "phone-menu__projects", kids("ppop")),
    section(word("footer.community", "Community"), "phone-menu__links", lk),
  );
  // this page: only where the listing has its Copy URL / JSON buttons
  const cp = d.getElementById("copyBtn");
  const js = d.getElementById("jsonA") as HTMLAnchorElement | null;
  if (cp && js && CD?.pageType !== "home") {
    const pg = d.createElement("div");
    pg.innerHTML = `<button type=button class=phone-menu__copy>${icon("link")}<span>${escapeHtml(word("list.copy", "Copy URL"))}</span></button><a class=phone-menu__json href="${escapeHtml(js.href)}">${icon("braces")}<span>${escapeHtml(word("list.openJson", "Open as JSON"))}</span></a>`;
    (pg.firstChild as HTMLElement).onclick = () => cp.click();
    box.append(section(word("navbar.thisPage", "This page"), "phone-menu__page", [...pg.children]));
  }
  const ft = d.createElement("div");
  ft.className = "phone-menu__footer";
  ft.innerHTML = `<button type=button class=phone-menu__settings aria-haspopup=dialog>${icon("gear")}<span data-i=settings.title>Settings</span></button><div class=phone-menu__theme role=group aria-label="${escapeHtml(word("settings.theme", "Theme"))}"><button type=button data-t=l>${icon("sun")}<span>${escapeHtml(word("theme.light", "Light"))}</span></button><button type=button data-t=d>${icon("moon")}<span>${escapeHtml(word("theme.dark", "Dark"))}</span></button></div><a class=support href="${escapeHtml(pat.href)}" target=_blank rel=noopener>${icon("heart")}<span data-i=navbar.supportUs>Support us</span></a>`;
  box.append(ft);
  m.append(box);
  (nav.closest("#no") || nav).after(m);
  for (const el of m.querySelectorAll("[id]")) el.removeAttribute("id");
  CD?.translateTree?.(m);
  return { sheet: m, search: sr, pins: pn };
}
