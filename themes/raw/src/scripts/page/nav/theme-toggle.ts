// The light/dark theme switch. No transition may run across the switch, or the nav's colour fade
// trails the page. So the new colours take one style pass over the page (updateNavLooks() reads
// layout), and then every transition that pass started skips straight to its end. (A class that
// turned transitions off instead cost a second full style pass.)
import { $ } from "../../shared/dom.ts";
import { rootElement } from "../../shared/page.ts";
import { updateNavLooks } from "./scroll-look.ts";

/** Switches the page to the dark or the light theme. */
const showTheme = (dark: boolean) => {
  // The animations already running before the switch; only the ones it starts are finished.
  const runningBefore = new Set(document.getAnimations?.());
  rootElement.classList.toggle("is-dark-theme", dark);
  updateNavLooks();
  for (const animation of document.getAnimations?.() ?? []) {
    if ("transitionProperty" in animation && !runningBefore.has(animation)) {
      animation.finish();
    }
  }
};

/**
 * Switches the theme and keeps the choice in localStorage.t ('d' or 'l'), which head/head.ts reads
 * on the next page load.
 */
export const setTheme = (dark: boolean) => {
  showTheme(dark);
  try {
    localStorage.t = dark ? "d" : "l";
  } catch {}
};

/** Without a choice of its own the page goes with the system, also when that changes (at sunset). */
function followSystem({ matches }: MediaQueryListEvent) {
  let choice: unknown;
  try {
    choice = localStorage.t;
  } catch {}
  if (!choice) {
    showTheme(matches);
  }
}

/** Sets up the nav's theme button (#nav-theme-toggle), and follows the system without a choice. */
export function initThemeToggle() {
  $("#nav-theme-toggle").onclick = () => setTheme(!rootElement.classList.contains("is-dark-theme"));
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", followSystem);
}
