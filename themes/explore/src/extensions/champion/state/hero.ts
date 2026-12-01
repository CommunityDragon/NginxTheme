// The page's hero for a champion: cross-fade the selected skin's splash in behind the heading and
// swap the heading text for the champion's name and title.
/** document.getElementById */
const $ = (id: string) => document.getElementById(id);

/** how long a replaced splash takes to fade out before it is removed */
const FADE_OUT_MS = 800;
/** the splash's object-position when the art names none */
const DEFAULT_POSITION = "50% 24%";

/** what heroArt shows */
interface HeroArt {
  src: string;
  position?: string;
  heading?: string;
  line?: string;
  // language of heading/line when it is not the page's (English game data under a Dutch UI)
  lang?: string;
}

/** the hero's parts that heroArt changes */
interface HeroParts {
  hero: HTMLElement;
  backdrop: Element;
  heading: HTMLElement;
  line: HTMLElement;
}

// the site's own heading and line, put back once no champion is shown; null until first replaced
let siteText: { heading: string; line: string | null } | null = null;

/** cross-fades art.src in behind the heading (art.position: its CSS object-position) and shows
 *  art.heading and art.line as the heading and its line; null fades the art out and puts the
 *  site's back */
export function heroArt(art: HeroArt | null) {
  const parts = heroParts();
  if (!parts) {
    return;
  }
  showText(parts, art);
  showArt(parts, art);
}

/** the heading alone, ahead of the rest: a pick on a phone opens the hero at the tap
 * (pick-scroll.ts) */
export function heroName(name: string, lang?: string) {
  const headingElement = $("heroH1");
  if (!headingElement) {
    return;
  }
  rememberSiteText(headingElement, $("heroP"));
  headingElement.textContent = name;
  $("hero")?.classList.add("has-name");
  if (lang) {
    headingElement.lang = lang;
  } else {
    headingElement.removeAttribute("lang");
  }
}

function heroParts(): HeroParts | null {
  const hero = $("hero");
  const backdrop = hero?.querySelector(".hero-bg");
  const heading = $("heroH1");
  const line = $("heroP");
  if (!hero || !backdrop || !heading || !line) {
    return null;
  }
  return { hero, backdrop, heading, line };
}

/** the champion's name and title in the heading and its line, or the site's own */
function showText({ hero, heading, line }: HeroParts, art: HeroArt | null) {
  const site = rememberSiteText(heading, line);
  if (art?.heading) {
    heading.textContent = art.heading;
  } else {
    heading.innerHTML = site.heading;
  }
  // .has-name: the hero carries a name, not the site headline, so a phone folder's band opens
  // (main.css)
  hero.classList.toggle("has-name", (art?.heading ?? "") !== "");
  line.textContent = art?.line ?? site.line ?? "";
  for (const element of [heading, line]) {
    if (art?.lang && (art.heading || art.line)) {
      element.lang = art.lang;
    } else {
      element.removeAttribute("lang");
    }
  }
}

/** keeps the site's heading and line the first time they are replaced; returns them */
function rememberSiteText(heading: HTMLElement, line: HTMLElement | null) {
  if (siteText === null) {
    siteText = { heading: heading.innerHTML, line: line?.textContent ?? null };
  }
  return siteText;
}

/** cross-fades the art's splash in, or fades every splash out for none (or with art off) */
function showArt({ hero, backdrop }: HeroParts, art: HeroArt | null) {
  const shownImages = [
    ...backdrop.querySelectorAll<HTMLImageElement>("img.hero-bg__view-art:not(.is-leaving)"),
  ];
  if (!art || document.documentElement.classList.contains("p-noart")) {
    hero.classList.remove("has-view-art");
    shownImages.forEach(fadeOut);
    return;
  }
  const newest = shownImages[shownImages.length - 1];
  if (newest && newest.dataset.src === art.src) {
    return;
  }

  const image = splashImage(art);
  image.onload = () =>
    requestAnimationFrame(() => {
      if (!image.isConnected) {
        return;
      }
      image.classList.add("on");
      hero.classList.add("has-view-art");
      shownImages.forEach(fadeOut);
    });
  image.onerror = () => image.remove();
  backdrop.append(image);
  image.src = art.src;
}

function fadeOut(image: HTMLImageElement) {
  image.classList.add("is-leaving");
  image.classList.remove("on");
  setTimeout(() => image.remove(), FADE_OUT_MS);
}

/** a splash's <img>, still without its src */
function splashImage(art: HeroArt) {
  const image = new Image();
  image.className = "hero-bg__view-art";
  image.alt = "";
  image.decoding = "async";
  image.dataset.src = art.src;
  image.style.objectPosition = art.position || DEFAULT_POSITION;
  return image;
}
