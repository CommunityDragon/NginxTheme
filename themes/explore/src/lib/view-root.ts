// Where a game-data view (champion, runes, emblem, tftplan) renders.

export const $ = (id: string) => document.getElementById(id);

/** the view's <section> above the listing (between the path bar and the filter): the layout's
 * #vwroot placeholder, which main.css already shows and sizes under html.vw-<name> */
export function root(name: string): HTMLElement {
  let el = $("vwroot");
  if (!el) {
    const c = $("center") as HTMLElement;
    el = document.createElement("section");
    el.id = "vwroot";
    c.insertBefore(el, c.querySelector(".toolbar"));
  }
  el.className = `vwr vwr-${name}`;
  return el;
}
