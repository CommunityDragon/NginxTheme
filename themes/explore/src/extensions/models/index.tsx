// The 3D models of Teamfight Tactics, VALORANT, 2XKO and Runeterra (?view=models, see state/address.ts). A
// program on the server makes a .glb of each, which this shows and lets people save as it is; League's
// characters, which the browser puts together itself, are in extensions/model. What differs from game to game
// is in state/games.ts.
//
// The setup makes the state (state/models.ts, signals) and renders its two parts: the list that shows in
// #side (view.side), and all of it or one of its models in #center (view.center).
import { defineExtension } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "../../styles/side-views.css";
import "../../styles/number-views.css";
import "../../styles/filter-select.css";
import "../../styles/list-views.css";
import "../../styles/model-views.css";
import "./models.css";
import { ModelsSide } from "./components/ModelsSide";
import { ModelsView } from "./components/ModelsView";
import type manifest from "./manifest";
import { createModels } from "./state/models";

export default defineExtension<typeof manifest>((ext) => {
  const { page, signal, t } = ext;
  const state = createModels(ext);
  const side = page.render("view.side", <ModelsSide t={t} state={state} />, {
    class: "models-side",
  });
  const center = page.render("view.center", <ModelsView t={t} state={state} />, {
    class: "numbers list-view list-pages models",
  });
  const isWide = side.offsetParent !== null;
  focusOnSlash(isWide ? side : center, signal);
});
