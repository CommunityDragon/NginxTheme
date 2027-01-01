// The game's own interface (?view=interface, see state/address.ts): every picture of it, and every screen drawn live
// from the game's layout. A program on the server writes both down for each patch (lib/interface-url.ts).
//
// The setup makes the state (state/interface.ts, signals) and renders it in #center (view.center).
import { defineExtension } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "../../styles/side-views.css";
import "../../styles/number-views.css";
import "../../styles/list-views.css";
import "./interface.css";
import "./screen.css";
import { InterfaceView } from "./components/InterfaceView";
import type manifest from "./manifest";
import { createInterface } from "./state/interface";

export default defineExtension<typeof manifest>((ext) => {
  const { page, route, signal, t } = ext;
  const state = createInterface(route.patch || "lol/latest", t, signal);
  const center = page.render("view.center", <InterfaceView state={state} />, {
    class: "numbers list-view list-pages interface",
  });
  focusOnSlash(center, signal);
});
