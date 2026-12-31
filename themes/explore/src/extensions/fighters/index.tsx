// 2XKO's fighters with their moves and videos, their skins, and everything players collect (?view=fighters,
// see state/address.ts). A program on the server reads them from the game's files and writes them down
// (state/files.ts).
//
// The setup makes the state (state/fighters.ts, signals) and renders its two parts: the list of the picked
// kind in #side (view.side), and all of them or one of them in #center (view.center).
import { defineExtension } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/change-rows.css";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "../../styles/side-views.css";
import "../../styles/number-views.css";
import "../../styles/number-table.css";
import "../../styles/picture-menu.css";
import "../../styles/filter-select.css";
import "../../styles/list-views.css";
import "../../styles/video-screen.css";
import "./fighters.css";
import { FightersSide } from "./components/FightersSide";
import { FightersView } from "./components/FightersView";
import type manifest from "./manifest";
import { createFighters } from "./state/fighters";

export default defineExtension<typeof manifest>((ext) => {
  const { page, route, signal, t } = ext;
  const state = createFighters(route.patch || "2xko/latest", signal);
  const side = page.render("view.side", <FightersSide t={t} state={state} />, {
    class: "fighters-side",
  });
  const center = page.render("view.center", <FightersView t={t} state={state} />, {
    class: "numbers list-view list-pages fighters",
  });
  const isWide = side.offsetParent !== null;
  focusOnSlash(isWide ? side : center, signal);
});
