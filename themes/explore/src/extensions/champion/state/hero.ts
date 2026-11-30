// The page's hero for a champion: cross-fade the selected skin's splash in behind the heading and
// swap the heading text for the champion's name and title.
import { $ } from "../../../lib/view-root";

// the site's own heading and line, put back once no champion is shown
let siteHeading: string | null = null;
let siteLine: string | null = null;

/** cross-fades art.src in behind the heading (art.position: its CSS object-position) and shows
 *  art.heading and art.line as the heading and its line; null fades the art out and puts the
 *  site's back */
export function heroArt(
  art: {
    src: string;
    position?: string;
    heading?: string;
    line?: string;
    // language of heading/line when it is not the page's (English game data under a Dutch UI)
    lang?: string;
  } | null,
) {
  const hero = $("hero");
  const backdrop = hero?.querySelector(".hero-bg");
  const headingElement = $("heroH1");
  const lineElement = $("heroP");
  if (!hero || !backdrop || !headingElement || !lineElement) return;
  if (siteHeading == null) {
    siteHeading = headingElement.innerHTML;
    siteLine = lineElement.textContent;
  }
  if (art?.heading) headingElement.textContent = art.heading;
  else headingElement.innerHTML = siteHeading;
  // .has-name: the hero carries a name, not the site headline, so a phone folder's band opens
  // (main.css)
  hero.classList.toggle("has-name", !!art?.heading);
  lineElement.textContent = art?.line ?? siteLine ?? "";
  for (const element of [headingElement, lineElement])
    if (art?.lang && (art.heading || art.line)) element.lang = art.lang;
    else element.removeAttribute("lang");
  const shownImages = [
    ...backdrop.querySelectorAll<HTMLImageElement>("img.hero-bg__view-art:not(.is-leaving)"),
  ];
  const fadeOut = (image: HTMLImageElement) => {
    image.classList.add("is-leaving");
    image.classList.remove("on");
    setTimeout(() => image.remove(), 800);
  };
  if (!art || document.documentElement.classList.contains("p-noart")) {
    hero.classList.remove("has-view-art");
    shownImages.forEach(fadeOut);
    return;
  }
  const newest = shownImages[shownImages.length - 1];
  if (newest && newest.dataset.src === art.src) return;
  const image = new Image();
  image.className = "hero-bg__view-art";
  image.alt = "";
  image.decoding = "async";
  image.dataset.src = art.src;
  image.style.objectPosition = art.position || "50% 24%";
  image.onload = () =>
    requestAnimationFrame(() => {
      if (!image.isConnected) return;
      image.classList.add("on");
      hero.classList.add("has-view-art");
      shownImages.forEach(fadeOut);
    });
  image.onerror = () => image.remove();
  backdrop.append(image);
  image.src = art.src;
}

/** the heading alone, ahead of the rest: a pick on a phone opens the hero at the tap
 * (pick-scroll.ts) */
export function heroName(name: string, lang?: string) {
  const headingElement = $("heroH1");
  if (!headingElement) return;
  if (siteHeading == null) {
    siteHeading = headingElement.innerHTML;
    siteLine = $("heroP")?.textContent ?? null;
  }
  headingElement.textContent = name;
  $("hero")?.classList.add("has-name");
  if (lang) headingElement.lang = lang;
  else headingElement.removeAttribute("lang");
}
