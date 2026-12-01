// Theme and the saved display prefs (cd.theme, cd.prefs).
import { doc, getStored } from "./dom";

const theme = getStored("cd.theme");

/** a dark page: the saved theme, else the system's */
export const dark =
  theme === "dark" || (theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);

// the shell declares light (the page without JS); a dark page says so before it paints, so Chrome's
// address bar and the canvas before the CSS match the page, not the system (setDark and seo.ts keep
// them in step). iPhone Safari 26 ignores both for its bars: main.css (html.edge) handles those
if (dark) {
  for (const meta of doc.querySelectorAll<HTMLMetaElement>(
    "meta[name=color-scheme],meta[name=theme-color]",
  )) {
    meta.content = meta.name === "color-scheme" ? "dark" : "#000";
  }
}

/** the saved display prefs (cd.prefs, set in Settings) */
interface Prefs {
  compact?: boolean;
  noart?: boolean;
  view?: string;
  nodet?: boolean;
}

/** the saved display prefs; {} when absent or broken */
export const prefs = readPrefs();

function readPrefs(): Prefs {
  try {
    return JSON.parse(getStored("cd.prefs") || "{}") || {};
  } catch {
    return {};
  }
}
