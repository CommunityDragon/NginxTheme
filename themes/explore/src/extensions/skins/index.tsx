// League's skins with their chromas and skin lines, and everything else players collect (?view=skins, see
// state/address.ts). A program on the server reads them from the client's files and writes them down
// (state/files.ts).
//
// The setup makes the state (state/skins.ts, signals) and renders it in #center (view.center).
import { defineExtension } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "../../styles/side-views.css";
import "../../styles/number-views.css";
import "../../styles/picture-menu.css";
import "../../styles/list-views.css";
import "../../styles/video-screen.css";
import "./skins.css";
import { SkinsView } from "./components/SkinsView";
import type manifest from "./manifest";
import { createSkins } from "./state/skins";

export default defineExtension<typeof manifest>((ext) => {
  const { page, route, signal, t } = ext;
  const state = createSkins(route.patch || "lol/latest", t, signal);
  const center = page.render("view.center", <SkinsView t={t} state={state} />, {
    class: "numbers list-view list-pages skins",
  });
  focusOnSlash(center, signal);
});
