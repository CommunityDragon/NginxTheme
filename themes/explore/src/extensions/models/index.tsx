// The 3D models of Teamfight Tactics, VALORANT, 2XKO and Runeterra (?view=models, see state/address.ts). A
// program on the server makes a .glb of each, which this shows and lets people save as it is; League's
// characters, which the browser puts together itself, are in extensions/model. What differs from game to game
// is in state/games.ts.
//
// The setup makes the state (state/models.ts, signals) and renders it in the sheet (view).
import { definePage, definePreview } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "../../styles/side-views.css";
import "../../styles/number-views.css";
import "../../styles/list-views.css";
import "../../styles/model-views.css";
import "./models.css";
import { VersionSelect } from "../../components/VersionSelect";
import { FilePreview } from "./components/FilePreview";
import { ModelsView } from "./components/ModelsView";
import type manifest from "./manifest";
import { createModels } from "./state/models";
import { createPreview } from "./state/preview";

export const page = definePage<typeof manifest>((ext) => {
  const { page, signal, t } = ext;
  const state = createModels(ext);
  page.render("view.bar", <VersionSelect label={t("version")} state={state} />);
  const center = page.render("view", <ModelsView t={t} state={state} />, {
    class: "numbers list-view list-pages models",
  });
  focusOnSlash(center, signal);
});

export const preview = definePreview<typeof manifest>((ext, options) => {
  const state = createPreview(ext, options);
  ext.page.render("preview", <FilePreview t={ext.t} state={state} isSeen={options.isSeen} />);
  return state.follow;
});
