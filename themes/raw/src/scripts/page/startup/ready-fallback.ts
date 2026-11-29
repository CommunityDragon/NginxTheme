// The safety net for the listing's reveal. The listing stays hidden until the page code has made it
// (html.is-ready, states/reveal.css); page/page.ts arms this first, so that a failure anywhere
// later still leaves a visible listing.
import { rootElement } from "../../shared/page.ts";

/**
 * Shows the listing on the next task anyway, so that should the page code fail before reveal()
 * runs, the listing shows as nginx wrote it rather than not at all.
 */
export function armRevealFallback() {
  setTimeout(() => rootElement.classList.add("is-ready"));
}
