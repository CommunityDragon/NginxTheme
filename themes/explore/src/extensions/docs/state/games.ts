// The side index lists the game picker's games (#gpop), less those the user turned off
// (CD.disabledExtensions).
import type { Ctx } from "../../../core/ext/api";

/** a game of the side index */
export interface GameLink {
  href: string;
  /** the picker's icon */
  image: string;
  name: string;
  /** not out yet ("soon" in the picker) */
  soon: boolean;
}

/** the game picker's games, less the turned-off ones */
export function pickerGames(disabled: Ctx["CD"]["disabledExtensions"]): GameLink[] {
  return [...document.querySelectorAll<HTMLAnchorElement>("#gpop a[data-g]")]
    .filter((link) => !disabled[link.dataset.g || ""])
    .map((link) => ({
      href: link.getAttribute("href") || "/",
      image: link.querySelector("img")?.getAttribute("src") || "",
      name: link.querySelector(".tx>span")?.textContent || "",
      soon: link.querySelector('[data-i="games.soon"]') !== null,
    }));
}
