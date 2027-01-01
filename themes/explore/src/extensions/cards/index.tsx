// Legends of Runeterra's cards, the champions, relics, powers, items and adventures of The Path of
// Champions, and the guardians, boards, card backs, emotes and icons that players collect (?view=cards, see
// state/address.ts). A program on the server reads them from the game's files and writes them down
// (state/files.ts).
//
// The setup makes the state (state/cards.ts, signals) and renders it in #center (view.center).
import { defineExtension } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/change-rows.css";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "../../styles/side-views.css";
import "../../styles/number-views.css";
import "../../styles/picture-menu.css";
import "../../styles/list-views.css";
import "./cards.css";
import "./collectibles.css";
import { CardsView } from "./components/CardsView";
import type manifest from "./manifest";
import { createCards } from "./state/cards";

export default defineExtension<typeof manifest>((ext) => {
  const { page, route, signal, t } = ext;
  const state = createCards(route.patch || "lor/latest", signal);
  const center = page.render("view.center", <CardsView t={t} state={state} />, {
    class: "numbers list-view cards",
  });
  focusOnSlash(center, signal);
});
