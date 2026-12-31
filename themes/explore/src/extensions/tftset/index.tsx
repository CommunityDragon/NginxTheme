// Teamfight Tactics' champions, traits, items and augments with their numbers, and what the shop has at
// each level (?view=tftset, see state/address.ts). A program on the server reads them from the game's
// files and writes them down (state/files.ts).
//
// The setup makes the state (state/tftset.ts, signals) and renders its two parts: the list of the picked
// kind in #side (view.side), and all of them, one of them or the shop in #center (view.center).
import { defineExtension } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/change-rows.css";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "../../styles/side-views.css";
import "../../styles/number-views.css";
import "../../styles/picture-menu.css";
import "../../styles/augment-tints.css";
import "../../styles/filter-select.css";
import "../../styles/number-table.css";
import "./tftset.css";
import { TftsetSide } from "./components/TftsetSide";
import { TftsetView } from "./components/TftsetView";
import type manifest from "./manifest";
import { createTftset } from "./state/tftset";

export default defineExtension<typeof manifest>((ext) => {
  const { page, route, signal, t } = ext;
  const state = createTftset(route.patch || "tft/latest", t, signal);
  const side = page.render("view.side", <TftsetSide t={t} state={state} />, {
    class: "tftset-side",
  });
  page.render("view.center", <TftsetView t={t} state={state} />, { class: "numbers tftset" });
  focusOnSlash(side, signal);
});
