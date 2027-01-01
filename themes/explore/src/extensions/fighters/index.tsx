// 2XKO's fighters with their moves and videos, their skins, and everything players collect (?view=fighters,
// see state/address.ts). A program on the server reads them from the game's files and writes them down
// (state/files.ts).
//
// The setup makes the state (state/fighters.ts, signals) and renders it in #center (view.center).
import { defineExtension } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/change-rows.css";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "../../styles/side-views.css";
import "../../styles/number-views.css";
import "../../styles/number-table.css";
import "../../styles/picture-menu.css";
import "../../styles/list-views.css";
import "../../styles/video-screen.css";
import "./fighters.css";
import { FightersView } from "./components/FightersView";
import type manifest from "./manifest";
import { createFighters } from "./state/fighters";

export default defineExtension<typeof manifest>((ext) => {
  const { page, route, signal, t } = ext;
  const state = createFighters(route.patch || "2xko/latest", signal);
  const center = page.render("view.center", <FightersView t={t} state={state} />, {
    class: "numbers list-view list-pages fighters",
  });
  focusOnSlash(center, signal);
});
