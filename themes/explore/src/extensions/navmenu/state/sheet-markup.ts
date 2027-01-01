// The phone sheet's markup: search, games with the tools' button, pins, projects, community links, this page, settings
// and the theme, with Support us at the bottom, from the desktop menus' links.
import type { PageExt } from "../../../api";
import { escapeHtml } from "../../../lib/html";
import { icon, word } from "./words";

/** the sheet and the parts that change on each open */
export interface SheetMarkup {
  /** #mm, placed after the nav, hidden */
  sheet: HTMLElement;
  /** the search row */
  search: HTMLButtonElement;
  /** the pins section, drawn on each open */
  pins: HTMLElement;
}

const cloneChildren = (id: string) =>
  [...(document.getElementById(id)?.children || [])].map(
    (child) => child.cloneNode(true) as HTMLElement,
  );

const section = (title: string, className: string, children: Node[]) => {
  const element = document.createElement("section");
  element.innerHTML = `<h3>${escapeHtml(title)}</h3><div class="${className}"></div>`;
  (element.lastChild as HTMLElement).append(...children);
  return element;
};

/** opens the Tools sheet (src/extensions/library), as the nav's button does (phone-sheet.ts) */
function toolsRow() {
  const row = document.createElement("div");
  row.className = "phone-menu__links phone-menu__tools";
  const href = (document.getElementById("toolsBtn") as HTMLAnchorElement | null)?.href ?? "/";
  row.innerHTML = `<a href="${escapeHtml(href)}">${icon("layers")}<span>${escapeHtml(word("footer.tools", "Tools"))}</span></a>`;
  return row;
}

/** builds the sheet (hidden) after the nav (the nav.after place), from the desktop menus' links */
export function sheetMarkup(mount: PageExt["page"]["mount"]): SheetMarkup {
  const doc = document;
  const CD = window.CD;

  const sheet = mount("nav.after", { id: "mm" });
  sheet.hidden = true;
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.setAttribute("aria-label", word("navbar.menu", "Menu"));

  const box = doc.createElement("div");
  box.className = "phone-menu__inner";
  // search first: a [data-search] button, so core opens the palette from it like any other
  const searchButton = doc.createElement("button");
  searchButton.type = "button";
  searchButton.className = "phone-menu__search";
  searchButton.setAttribute("data-search", "");
  searchButton.innerHTML = `${icon("search")}<span></span>`;

  const games = cloneChildren("gpop");
  for (const link of games) {
    link.classList.toggle("on", CD?.pageType !== "home" && link.dataset.g === CD?.game);
  }
  const gamesSection = section(word("games.label", "Games"), "mgm", games);
  gamesSection.append(toolsRow());
  const pinsSection = doc.createElement("section");
  pinsSection.className = "phone-menu__pins-section";
  const communityLinks = cloneChildren("lpop");

  box.append(
    searchButton,
    gamesSection,
    pinsSection,
    section(word("navbar.projects", "Projects"), "phone-menu__projects", cloneChildren("ppop")),
    section(word("footer.community", "Community"), "phone-menu__links", communityLinks),
  );

  // this page: only where the listing has its Copy URL / JSON buttons, and is there
  const copyButton = doc.getElementById("copyBtn");
  const jsonLink = doc.getElementById("jsonA") as HTMLAnchorElement | null;
  if (copyButton && jsonLink && !["home", "nf"].includes(CD?.pageType ?? "")) {
    const pageButtons = doc.createElement("div");
    pageButtons.innerHTML = `<button type=button class=phone-menu__copy>${icon("link")}<span>${escapeHtml(word("list.copy", "Copy URL"))}</span></button><a class=phone-menu__json href="${escapeHtml(jsonLink.href)}">${icon("braces")}<span>${escapeHtml(word("list.openJson", "Open as JSON"))}</span></a>`;
    (pageButtons.firstChild as HTMLElement).onclick = () => copyButton.click();
    box.append(
      section(word("navbar.thisPage", "This page"), "phone-menu__page", [...pageButtons.children]),
    );
  }

  const footer = doc.createElement("div");
  footer.className = "phone-menu__footer";
  footer.innerHTML = `<button type=button class=phone-menu__settings aria-haspopup=dialog>${icon("gear")}<span data-i=settings.title>Settings</span></button><div class=phone-menu__theme role=group aria-label="${escapeHtml(word("settings.theme", "Theme"))}"><button type=button data-t=l>${icon("sun")}<span>${escapeHtml(word("theme.light", "Light"))}</span></button><button type=button data-t=d>${icon("moon")}<span>${escapeHtml(word("theme.dark", "Dark"))}</span></button></div>`;
  box.append(footer);

  for (const element of box.querySelectorAll("[id]")) {
    element.removeAttribute("id");
  }
  sheet.append(box);
  CD?.translateTree?.(sheet);
  return { sheet: sheet, search: searchButton, pins: pinsSection };
}
