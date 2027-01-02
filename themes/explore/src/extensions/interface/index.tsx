// The game's own interface (?view=interface, see state/address.ts): every picture of it, and every screen drawn live
// from the game's layout. A program on the server writes both down for each patch (lib/interface-url.ts).
//
// The setup makes the state (state/interface.ts, signals) and renders it in the sheet (view).
import { definePage } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "../../styles/side-views.css";
import "../../styles/number-views.css";
import "../../styles/list-views.css";
import "./interface.css";
import "./screen.css";
import { VersionSelect } from "../../components/VersionSelect";
import { InterfaceView } from "./components/InterfaceView";
import type manifest from "./manifest";
import { createInterface } from "./state/interface";

export const page = definePage<typeof manifest>((ext) => {
  const { page, route, signal, t } = ext;
  const state = createInterface(route.patch || "lol/latest", t, signal);
  page.render("view.bar", <VersionSelect label={t("version")} state={state} />);
  const center = page.render("view", <InterfaceView state={state} />, {
    class: "numbers list-view list-pages interface",
  });
  focusOnSlash(center, signal);
});
