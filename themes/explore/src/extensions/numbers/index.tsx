// Champions, items, runes and augments with their numbers (?view=numbers, see state/address.ts). A
// program on the server reads them from the game's files and writes them down (state/files.ts).
//
// The setup makes the state (state/numbers.ts, signals) and renders it in #center (view.center).
import { defineExtension } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/change-rows.css";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "../../styles/side-views.css";
import "../../styles/number-views.css";
import "../../styles/picture-menu.css";
import "../../styles/list-views.css";
import "../../styles/number-table.css";
import "./numbers.css";
import "./units.css";
import "./history.css";
import { NumbersView } from "./components/NumbersView";
import type manifest from "./manifest";
import { createNumbers } from "./state/numbers";

export default defineExtension<typeof manifest>((ext) => {
  const { page, route, signal, t } = ext;
  const state = createNumbers(route.patch || route.home, t, signal);
  const center = page.render("view.center", <NumbersView t={t} state={state} />, {
    class: "numbers list-view list-pages",
  });
  focusOnSlash(center, signal);
});
