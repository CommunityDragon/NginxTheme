// Theme and the saved display prefs (cd.theme, cd.prefs).
import { d, get } from "./dom";

const theme = get("cd.theme");
export const dark =
  theme === "dark" ||
  (theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
// the shell declares light (the page without JS); a dark page says so before it paints, so Chrome's
// address bar and the canvas before the CSS match the page, not the system (setDark and seo.ts keep
// them in step). iPhone Safari 26 ignores both for its bars: main.css (html.edge) handles those
if (dark)
  for (const m of d.querySelectorAll<HTMLMetaElement>(
    "meta[name=color-scheme],meta[name=theme-color]",
  ))
    m.content = m.name === "color-scheme" ? "dark" : "#000";
export let prefs: {
  compact?: boolean;
  noart?: boolean;
  view?: string;
  nodet?: boolean;
} = {};
try {
  prefs = JSON.parse(get("cd.prefs") || "{}") || {};
} catch {}
