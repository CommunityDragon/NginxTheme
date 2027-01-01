// The theme toggle: a press stores an explicit choice (cd.theme); without one the page follows the
// system. main.ts imports it for that alone.
import { showTheme } from "../lib/page-theme";
import { $, CD, hasClass } from "./dom";
import { navState, watchEdges } from "./nav";

const darkQuery = matchMedia("(prefers-color-scheme: dark)");

const setDark = (isDark: boolean) => {
  showTheme(isDark);
  watchEdges(); // the sheet's --st is the light theme's
};

darkQuery.addEventListener("change", (e) => {
  if (!CD.getStored("cd.theme")) {
    setDark(e.matches);
  }
});

$("themeBtn")?.addEventListener("click", () => {
  const dark = !hasClass("dark");
  setDark(dark);
  CD.setStored("cd.theme", themeToSave(dark));
  navState();
});

/** the cd.theme to keep: none when the choice matches the system's, else "dark" or "light" */
function themeToSave(dark: boolean) {
  if (dark === darkQuery.matches) {
    return null;
  }
  return dark ? "dark" : "light";
}
