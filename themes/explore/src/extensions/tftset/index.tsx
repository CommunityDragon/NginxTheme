// Teamfight Tactics' champions, traits, items and augments with their numbers, and what the shop has at
// each level (?view=tftset, see state/address.ts). A program on the server reads them from the game's
// files and writes them down (state/files.ts).
//
// The setup makes the state (state/tftset.ts, signals) and renders it in the sheet (view).
import { definePage } from "../../api";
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
import { VersionSelect } from "../../components/VersionSelect";
import { TftsetView } from "./components/TftsetView";
import type manifest from "./manifest";
import { createTftset } from "./state/tftset";

export const page = definePage<typeof manifest>((ext) => {
  const { page, route, signal, t } = ext;
  const state = createTftset(route.patch || "tft/latest", t, signal);
  page.render("view.bar", <VersionSelect label={t("patches")} state={state.choice} />);
  const center = page.render("view", <TftsetView t={t} state={state} />, {
    class: "numbers list-view list-pages tftset",
  });
  focusOnSlash(center, signal);
});
