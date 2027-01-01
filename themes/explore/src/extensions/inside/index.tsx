// Search inside files (?view=inside&q=<text>): finds text in every JSON, text and script file of a
// patch. The server (state/service.ts) searches the latest patch of each game and the PBE of
// League and Teamfight Tactics. On older patches a link takes the search to the latest one.
//
// The setup makes the search (state/search.ts, signals) from the address and renders it in #center
// (view.center): the parts of the game as tabs with the patches beside them, the fields, and the files found. "/" goes to the text field.
import { defineExtension } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "../../styles/filter-select.css";
import "../../styles/number-views.css";
import "../../styles/list-views.css";
import { Inside } from "./components/Inside";
import type manifest from "./manifest";
import { createSearch } from "./state/search";
import "./inside.css";

export default defineExtension<typeof manifest>((ext) => {
  const { page, route, signal, t } = ext;
  const search = createSearch(route.patch || route.home, signal);
  const center = page.render("view.center", <Inside t={t} search={search} ended={signal} />, {
    class: "numbers list-view list-pages inside",
  });
  focusOnSlash(center, signal);
});
