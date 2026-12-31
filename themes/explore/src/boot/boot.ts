// Inline in <head> of nginx-before.html (bundled and minified at build time, ~4.8 KB brotli).
// Runs before <body> exists, so everything decided here is in place for the first paint:
//   - html classes: js, dark, pt-<page type>, g-<game>, p-compact, p-noart, is-notice-hidden
//   - the locale; non-English locales document.write() a blocking dictionary script
//   - window.CD: the helpers the shell's inline calls (<script>CD.fillHero()</script>) use
// Keep it dependency-free and small: every byte here is on every page. The build bundles these
// modules into one script (tooling/plugin/boot.ts); the order of the imports is the order they run.
//   dom       document, <html>, storage and escape helpers
//   edition   global or Chinese (/cn/), and the address without its base
//   prefs     theme and saved display prefs
//   route     path, game root, page type, view, extensions that are off
//   embed     a 3D view in a frame on somebody else's page: the usual page ends here
//   classes   the <html> classes, --g, the hero art preload
//   locale    the page's language
//   cd        window.CD, from text (strings), shell (hero, search labels, versions),
//             crumbs and listing (the rows nginx streams)
// i18n.ts is not one of them: it is the body of each language's dictionary script.
import "./dom";
import "./edition";
import "./prefs";
import "./route";
import "./embed";
import "./classes";
import { htmlClasses } from "./classes";
import { embeddedView, startEmbed } from "./embed";
import { lang } from "./locale";
import { isRedirecting, pageType } from "./route";
import "./cd";

// plus the notice / 404 strings (<lang>.n.<hash>.js) where they show: the 404 page, and listing
// and game pages until the notice is hidden. One write, so both are fetched in parallel.
if (embeddedView) {
  startEmbed();
} else if (lang !== "en" && !isRedirecting) {
  const dictionaryBase = `/.theme/v5/i18n/${lang}.`;
  const scriptTag = (variant: string) =>
    `<script src="${dictionaryBase}${variant}${__I18N__[lang]}.js"></script>`;
  document.write(
    scriptTag("") +
      (pageType === "nf" || (pageType !== "home" && !htmlClasses.includes("is-notice-hidden"))
        ? scriptTag("n.")
        : ""),
  );
}
