// Core: the only module script on every page (a deferred module, so it runs after the whole
// listing is parsed). Everything visible was already decided by the inline boot script; this adds
// behaviour only: nav state, theme toggle, popover placement, filter, copy, notice, recents and the
// extension host (./ext/host.ts). Anything bigger is an extension (src/extensions/*), loaded with
// import() when its manifest says: on a press, hover or focus, a hook, the page it is on, or idle.
// Each concern is a module here; the order of the imports is the order they run. It sets up, in
// order:
//   1. the iPhone Safari bar fix (edge), the nav's state (nav), the theme toggle (theme), the
//      popovers' placement (popover) and the filter (filter)
//   2. the nav's edge observers (trackNav)
//   3. the copy-URL button, the donation notice's close button and the recents list
//   4. the extension host (start), with this page's route
//   5. the per-page search metadata (./seo.ts, a chunk of its own)
import "../styles/main.css";
import { $, CD, htmlClasses } from "./dom";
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

// ---- copy URL -----------------------------------------------------------------------------------
$("copyBtn")?.addEventListener("click", () => {
  navigator.clipboard?.writeText(location.href).then(
    () => toast(CD.t("list.copied", "Copied")),
    () => {},
  );
});

// ---- the skip link: a viewer keeps what it shows behind the # of the address, so the link leaves it alone
$("skip")?.addEventListener("click", (e) => {
  // the home pages have no list of folders, and the one for what is not there has its picture only
  const content = ["center", "page", "hero"].map((id) => $(id)).find((part) => part?.offsetHeight);
  if (content) {
    e.preventDefault();
    content.tabIndex = -1;
    content.focus({ preventScroll: true });
    content.scrollIntoView();
  }
});

// ---- donation notice: hidden for 14 days (the boot script reads cd.notice before paint) ---------
$("noticeX")?.addEventListener("click", () => {
  CD.setStored("cd.notice", String(Date.now()));
  htmlClasses.add("is-notice-hidden");
});

// ---- recents: the last folders visited, shown by the side extension ----------------------------
if (CD.pageType === "dir" && !CD.view) {
  const path = CD.pathname;
  CD.setStored(
    "cd.recent",
    JSON.stringify(
      [path, ...readList("cd.recent").filter((recent) => recent !== path)].slice(0, 8),
    ),
  );
}

// ---- a page that was over another one -----------------------------------------------------------
// It came without a load, and its entries of the browser's history say in which one (lib/view-pages.ts).
// Back or Forward to one of them after another load: only the server can bring it then.
addEventListener("popstate", ({ state }) => {
  if (state?.pageOver && state.pageOver !== performance.timeOrigin) {
    location.reload();
  }
});

// ---- extensions ---------------------------------------------------------------------------------
const pageRoute = route(CD);
start(CD, pageRoute, toast);
// per-page title, description, canonical and breadcrumbs: its own small chunk, off the critical
// path
import("./seo").then((chunk) => chunk.seo(CD, pageRoute));
