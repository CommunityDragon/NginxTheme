// The short links of all five games (?view=cdn, see state/address.ts): one finds a thing by its name and copies
// a link to its picture, its sound, its 3D model or its data. The links are those that the service itself lists
// (state/service-links.ts); what the page knows of each game is in state/games.
//
// The setup makes the state (state/short-links.ts, signals) and renders it in the sheet (view).
import { definePage } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "../../styles/side-views.css";
import "../../styles/number-views.css";
import "../../styles/filter-select.css";
import "../../styles/list-views.css";
import "./cdn.css";
import { VersionSelect } from "../../components/VersionSelect";
import { ShortLinksView } from "./components/ShortLinksView";
import type manifest from "./manifest";
import { createShortLinks } from "./state/short-links";

export const page = definePage<typeof manifest>((ext) => {
  const { page, route, signal, t } = ext;
  const state = createShortLinks(route.patch || "lol/latest", signal);
  page.render("view.bar", <VersionSelect label={t("version")} state={state} />);
  const center = page.render("view", <ShortLinksView t={t} state={state} />, {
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
