// Core: the only module script on every page (a deferred module, so it runs after the whole
// listing is parsed). Everything visible was already decided by the inline boot script; this adds
// behaviour only: nav state, theme toggle, popover placement, filter, copy, notice, recents and the
// extension host (./ext/host.ts). Anything bigger is an extension (src/extensions/*), loaded with
// import() when its manifest says: on a press, hover or focus, a hook, the page it is on, or idle.
// Each concern is a module here; the order of the imports is the order they run.
import "../styles/main.css";
import { $, CD, cl } from "./dom";
import "./edge";
import { trackNav } from "./nav";
import "./theme";
import "./popover";
import "./filter";
import { readList } from "../lib/lists";
import { start } from "./ext/host";
import { route } from "./route";
import { toast } from "./toast";

trackNav();

// ---- copy URL ------------------------------------------------------------------------------------
$("copyBtn")?.addEventListener("click", () => {
  navigator.clipboard?.writeText(location.href).then(
    () => toast(CD.t("list.copied", "Copied")),
    () => {},
  );
});

// ---- donation notice: hidden for 14 days (the boot script reads cd.notice before paint) ---------
$("noticeX")?.addEventListener("click", () => {
  CD.setStored("cd.notice", String(Date.now()));
  cl.add("nn");
});

// ---- recents: the last folders visited, shown by the side extension --------------------------------
if (CD.pageType === "dir" && !CD.view) {
  const p = location.pathname;
  CD.setStored(
    "cd.recent",
    JSON.stringify([p, ...readList("cd.recent").filter((x) => x !== p)].slice(0, 8)),
  );
}

// ---- extensions ----------------------------------------------------------------------------------
const r = route(CD);
start(CD, r, toast);
// per-page title, description, canonical and breadcrumbs: its own small chunk, off the critical path
import("./seo").then((m) => m.seo(CD, r));
