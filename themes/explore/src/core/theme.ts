// The theme toggle: a press stores an explicit choice (cd.theme); without one the page follows the
// system. main.ts imports it for that alone.
import { $, CD, doc, hasClass, htmlClasses } from "./dom";
import { navState, watchEdges } from "./nav";

const darkQuery = matchMedia("(prefers-color-scheme: dark)");

// no transition runs across the switch (.is-switching-theme): the nav's colour fade would trail the
// page
const setDark = (isDark: boolean) => {
  htmlClasses.add("is-switching-theme");
  htmlClasses.toggle("dark", isDark);
  watchEdges(); // the sheet's --st is the light theme's
  // the declared scheme follows the page (boot.ts sets it before the first paint; seo.ts keeps
  // theme-color in step with html.dark)
  const schemeMeta = doc.querySelector<HTMLMetaElement>("meta[name=color-scheme]");
  if (schemeMeta) {
    schemeMeta.content = isDark ? "dark" : "light";
  }
  requestAnimationFrame(() =>
    requestAnimationFrame(() => htmlClasses.remove("is-switching-theme")),
  );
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
