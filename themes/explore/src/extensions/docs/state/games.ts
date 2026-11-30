// The side index lists the game picker's games (#gpop), less those the user turned off (CD.disabledExtensions).
import type { Ctx } from "../../../core/ext/api";

export interface GameLink {
  href: string;
  /** the picker's icon */
  image: string;
  name: string;
  /** not out yet ("soon" in the picker) */
  soon: boolean;
}

export function pickerGames(off: Ctx["CD"]["disabledExtensions"]): GameLink[] {
  return [...document.querySelectorAll<HTMLAnchorElement>("#gpop a[data-g]")]
    .filter((a) => !off[a.dataset.g || ""])
    .map((a) => ({
      href: a.getAttribute("href") || "/",
      image: a.querySelector("img")?.getAttribute("src") || "",
      name: a.querySelector(".tx>span")?.textContent || "",
      soon: !!a.querySelector('[data-i="games.soon"]'),
    }));
}
