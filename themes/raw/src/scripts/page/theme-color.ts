// The theme-color meta tags, which colour the browser's own chrome. The page's theme can differ
// from the system's (the theme toggle), so they follow html.is-dark-theme rather than the
// media queries they ship with (parts/head.html). On every page.
import { rootElement } from "../shared/page.ts";

/** Keeps the theme-color meta tags in step with the page's theme. */
export function initThemeColor() {
  const update = () => {
    for (const metaTag of document.head.querySelectorAll<HTMLMetaElement>(
      "meta[name=theme-color]",
    )) {
      metaTag.content = rootElement.classList.contains("is-dark-theme") ? "#000" : "#f3f3f3";
    }
  };
  update();
  new MutationObserver(update).observe(rootElement, { attributeFilter: ["class"] });
}
