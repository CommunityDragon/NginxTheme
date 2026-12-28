// Search inside files (?view=inside&q=<text>): finds text in every JSON, text and script file of a
// patch. The search itself runs on the server (state/service.ts); League's latest patch and PBE can
// be searched, and other patches say so.
//
// The setup makes the search (state/search.ts, signals) from the address and renders its two parts:
// the parts of the game and the patches in #side (view.side), and the fields with the files found
// in #center (view.center). "/" goes to the text field.
import { defineExtension } from "../../api";
import "../../styles/tool-views.css";
import { Inside } from "./components/Inside";
import { SideList } from "./components/SideList";
import type manifest from "./manifest";
import { createSearch } from "./state/search";
import "./inside.css";

export default defineExtension<typeof manifest>((ext) => {
  const { page, route, signal, t } = ext;
  const search = createSearch(route.patch || route.home, signal);
  page.render("view.side", <SideList t={t} search={search} ended={signal} />);
  const center = page.render("view.center", <Inside t={t} search={search} />, { class: "inside" });
  focusOnSlash(center, signal);
});

/** "/" jumps to the text field instead of opening site search (Ctrl+K still opens it) */
function focusOnSlash(center: HTMLElement, signal: AbortSignal) {
  addEventListener(
    "keydown",
    (e) => {
      const isTyping = (e.target as Element).closest?.("input,textarea,select,[contenteditable]");
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || isTyping) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      center.querySelector("input")?.focus();
    },
    { capture: true, signal },
  );
}
