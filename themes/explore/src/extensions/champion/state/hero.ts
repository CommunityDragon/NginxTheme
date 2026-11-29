// The page's hero for a champion: cross-fade the selected skin's splash in behind the heading and
// swap the heading text for the champion's name and title.
import { $ } from "../../../lib/view-root";

// the site's own heading and line, put back once no champion is shown
let h1: string | null = null;
let hp: string | null = null;
export function heroArt(
  a: {
    src: string;
    pos?: string;
    h?: string;
    p?: string;
    // language of h/p when it is not the page's (English game data under a Dutch UI)
    lang?: string;
  } | null,
) {
  const hero = $("hero");
  const bg = hero?.querySelector(".hero-bg");
  const H = $("heroH1");
  const Pp = $("heroP");
  if (!hero || !bg || !H || !Pp) return;
  if (h1 == null) {
    h1 = H.innerHTML;
    hp = Pp.textContent;
  }
  if (a?.h) H.textContent = a.h;
  else H.innerHTML = h1;
  // .hn: the hero carries a name, not the site headline, so a phone folder's band opens (main.css)
  hero.classList.toggle("hn", !!a?.h);
  Pp.textContent = a?.p ?? hp ?? "";
  for (const x of [H, Pp])
    if (a?.lang && (a.h || a.p)) x.lang = a.lang;
    else x.removeAttribute("lang");
  const live = [...bg.querySelectorAll<HTMLImageElement>("img.wa:not(.out)")];
  const drop = (x: HTMLImageElement) => {
    x.classList.add("out");
    x.classList.remove("on");
    setTimeout(() => x.remove(), 800);
  };
  if (!a || document.documentElement.classList.contains("p-noart")) {
    hero.classList.remove("wart");
    live.forEach(drop);
    return;
  }
  const top = live[live.length - 1];
  if (top && top.dataset.src === a.src) return;
  const im = new Image();
  im.className = "wa";
  im.alt = "";
  im.decoding = "async";
  im.dataset.src = a.src;
  im.style.objectPosition = a.pos || "50% 24%";
  im.onload = () =>
    requestAnimationFrame(() => {
      if (!im.isConnected) return;
      im.classList.add("on");
      hero.classList.add("wart");
      live.forEach(drop);
    });
  im.onerror = () => im.remove();
  bg.append(im);
  im.src = a.src;
}

/** the heading alone, ahead of the rest: a pick on a phone opens the hero at the tap
 * (pick-scroll.ts) */
export function heroName(h: string, lang?: string) {
  const H = $("heroH1");
  if (!H) return;
  if (h1 == null) {
    h1 = H.innerHTML;
    hp = $("heroP")?.textContent ?? null;
  }
  H.textContent = h;
  $("hero")?.classList.add("hn");
  if (lang) H.lang = lang;
  else H.removeAttribute("lang");
}
