// Teamfight Tactics' champions, traits, items and augments with their numbers, and what the shop has at
// each level (?view=tftset, see state/address.ts). A program on the server reads them from the game's
// files and writes them down (state/files.ts).
//
// The setup makes the state (state/tftset.ts, signals) and renders it in #center (view.center).
import { defineExtension } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/change-rows.css";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "../../styles/side-views.css";
import "../../styles/number-views.css";
import "../../styles/picture-menu.css";
import "../../styles/augment-tints.css";
import "../../styles/list-views.css";
import "../../styles/number-table.css";
import "./tftset.css";
import { TftsetView } from "./components/TftsetView";
import type manifest from "./manifest";
import { createTftset } from "./state/tftset";

export default defineExtension<typeof manifest>((ext) => {
  const { page, route, signal, t } = ext;
  const state = createTftset(route.patch || "tft/latest", t, signal);
  const center = page.render("view.center", <TftsetView t={t} state={state} />, {
    class: "numbers list-view list-pages tftset",
  });
  focusOnSlash(center, signal);
});
