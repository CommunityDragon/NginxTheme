// The short links of all five games (?view=cdn, see state/address.ts): one finds a thing by its name and copies
// a link to its picture, its sound, its 3D model or its data. The links are those that the service itself lists
// (state/service-links.ts); what the page knows of each game is in state/games.
//
// The setup makes the state (state/short-links.ts, signals) and renders its two parts: the kinds of things in
// #side (view.side), and the search with a list or the links of one thing in #center (view.center).
import { defineExtension } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "../../styles/side-views.css";
import "../../styles/number-views.css";
import "../../styles/filter-select.css";
import "../../styles/list-views.css";
import "./cdn.css";
import { KindNav } from "./components/KindNav";
import { ShortLinksView } from "./components/ShortLinksView";
import type manifest from "./manifest";
import { createShortLinks } from "./state/short-links";

export default defineExtension<typeof manifest>((ext) => {
  const { page, route, signal, t } = ext;
  const state = createShortLinks(route.patch || "lol/latest", signal);
  page.render("view.side", <KindNav t={t} state={state} />);
  const center = page.render("view.center", <ShortLinksView t={t} state={state} />, {
    class: "numbers list-view list-pages short-links",
  });
  // a version may not have the picture that a list shows for a thing
  center.addEventListener(
    "error",
    ({ target }) => (target as Element).classList.add("is-missing"),
    {
      capture: true,
      signal,
    },
  );
  focusOnSlash(center, signal);
});
