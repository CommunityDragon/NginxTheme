// Search inside files (?view=inside&q=<text>): finds text in every JSON, text and script file of a
// patch. The server (state/service.ts) searches the latest patch of each game and the PBE of
// League and Teamfight Tactics. On older patches a link takes the search to the latest one.
//
// The setup makes the search (state/search.ts, signals) from the address and renders its two parts:
// the parts of the game and the patches in #side (view.side), and the fields with the files found
// in #center (view.center). "/" goes to the text field.
import { defineExtension } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/tool-views.css";
import "../../styles/filter-select.css";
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
