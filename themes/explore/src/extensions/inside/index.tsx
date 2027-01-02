// Search inside files (?view=inside&q=<text>): finds text in every JSON, text and script file of a
// patch. The server (state/service.ts) searches the latest patch of each game and the PBE of
// League and Teamfight Tactics. On older patches a link takes the search to the latest one.
//
// The setup makes the search (state/search.ts, signals) from the address and renders it in the sheet (view):
// the patches in its bar, the parts of the game as tabs, the fields, and the files found. "/" goes to the text
// field.
import { definePage } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "../../styles/filter-select.css";
import "../../styles/number-views.css";
import "../../styles/list-views.css";
import { Inside } from "./components/Inside";
import { PatchSelect } from "./components/PatchSelect";
import type manifest from "./manifest";
import { createSearch } from "./state/search";
import "./inside.css";

export const page = definePage<typeof manifest>((ext) => {
  const { page, route, signal, t } = ext;
  const search = createSearch(route.patch || route.home, signal);
  page.render("view.bar", <PatchSelect t={t} search={search} ended={signal} />);
  const center = page.render("view", <Inside t={t} search={search} />, {
    class: "numbers list-view list-pages inside",
  });
  focusOnSlash(center, signal);
});
