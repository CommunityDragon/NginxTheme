// Inline in <head> of nginx-before.html (bundled and minified at build time, ~4.8 KB brotli).
// Runs before <body> exists, so everything decided here is in place for the first paint:
//   - html classes: js, dark, pt-<page type>, g-<game>, p-compact, p-noart, nn (notice hidden)
//   - the locale; non-English locales document.write() a blocking dictionary script
//   - window.CD with small helpers that inline <script>CD.x()</script> calls in the shell use
// Keep it dependency-free and small: every byte here is on every page. The build bundles these
// modules into one script (scripts/theme/boot.ts); the order of the imports is the order they run.
//   dom       document, <html>, storage and escape helpers
//   prefs     theme and saved display prefs
//   route     path, game root, page type, view, extensions that are off
//   classes   the <html> classes, --g, the hero art preload
//   locale    the page's language
//   cd        window.CD, from text (strings), shell (hero, search labels, versions),
//             crumbs and listing (the rows nginx streams)
// i18n.ts is not one of them: it is the body of each language's dictionary script.
import "./dom";
import "./prefs";
import "./route";
import "./classes";
import { cls } from "./classes";
import { lang } from "./locale";
import { pt, rd } from "./route";
import "./cd";

// plus the notice / 404 strings (<lang>.n.<hash>.js) where they show: the 404 page, and listing
// and game pages until the notice is hidden. One write, so both are fetched in parallel.
if (lang !== "en" && !rd) {
  const u = `/.theme/v5/i18n/${lang}.`;
  const s = (f: string) =>
    `<script src="${u}${f}${__I18N__[lang]}.js"></script>`;
  document.write(
    s("") +
      (pt === "nf" || (pt !== "home" && !cls.includes("nn")) ? s("n.") : ""),
  );
}
