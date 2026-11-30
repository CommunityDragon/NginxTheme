// Where a game-data view (champion, runes, emblem, tftplan) renders.

/** document.getElementById */
export const $ = (id: string) => document.getElementById(id);

/** the view's <section> above the listing (between the path bar and the filter): the layout's
 *  #vwroot placeholder, which main.css already shows and sizes under html.has-view-<name> */
export function rootSection(name: string): HTMLElement {
  let section = $("vwroot");
  if (!section) {
    const center = $("center") as HTMLElement;
    section = document.createElement("section");
    section.id = "vwroot";
    center.insertBefore(section, center.querySelector(".toolbar"));
  }
  section.className = `view-root view-root--${name}`;
  return section;
}
