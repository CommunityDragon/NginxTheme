// Champions, items, runes and augments with their numbers (?view=numbers, see state/address.ts). A
// program on the server reads them from the game's files and writes them down (state/files.ts).
//
// The setup makes the state (state/numbers.ts, signals) and renders its two parts: the list of the
// picked kind in #side (view.side), and all of them or one of them in #center (view.center).
import { defineExtension } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/change-rows.css";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "../../styles/side-views.css";
import "../../styles/number-views.css";
import "../../styles/picture-menu.css";
import "../../styles/filter-select.css";
import "../../styles/number-table.css";
import "./numbers.css";
import "./units.css";
import "./history.css";
import { NumbersSide } from "./components/NumbersSide";
import { NumbersView } from "./components/NumbersView";
import type manifest from "./manifest";
import { createNumbers } from "./state/numbers";

export default defineExtension<typeof manifest>((ext) => {
  const { page, route, signal, t } = ext;
  const state = createNumbers(route.patch || route.home, signal);
  const side = page.render("view.side", <NumbersSide t={t} state={state} />);
  page.render("view.center", <NumbersView t={t} state={state} />, { class: "numbers" });
  focusOnSlash(side, signal);
});
