import { $, CD, cl, d, has } from "./dom";
import { navState, watch } from "./nav";

// ---- theme: toggle stores an explicit choice; without one, follow the system ------------------
const mq = matchMedia("(prefers-color-scheme: dark)");
// no transition runs across the switch (.notr): the nav's colour fade would trail the page
const setDark = (on: boolean) => {
  cl.add("notr");
  cl.toggle("dark", on);
  watch(); // the sheet's --st is the light theme's
  // the declared scheme follows the page (boot.ts sets it before the first paint; seo.ts keeps
  // theme-color in step with html.dark)
  const cs = d.querySelector<HTMLMetaElement>("meta[name=color-scheme]");
  if (cs) cs.content = on ? "dark" : "light";
  requestAnimationFrame(() => requestAnimationFrame(() => cl.remove("notr")));
};
mq.addEventListener("change", (e) => {
  if (!CD.getStored("cd.theme")) setDark(e.matches);
});
$("themeBtn")?.addEventListener("click", () => {
  const dark = !has("dark");
  setDark(dark);
  CD.setStored("cd.theme", dark === mq.matches ? null : dark ? "dark" : "light");
  navState();
});
