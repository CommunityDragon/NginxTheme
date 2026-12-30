// What players of Teamfight Tactics collect: little legends, arenas, booms, portals, emotes and icons
// (?view=collection, see state/address.ts). A program on the server reads them from the game's files and writes
// them down (lib/tft-collection.ts).
//
// The setup makes the state (state/collection.ts, signals) and renders its two parts: the list of the picked
// kind in #side (view.side), and all of them or one of them in #center (view.center).
import { defineExtension } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "../../styles/side-views.css";
import "../../styles/number-views.css";
import "../../styles/filter-select.css";
import "../../styles/list-views.css";
import "./collection.css";
import { CollectionSide } from "./components/CollectionSide";
import { CollectionView } from "./components/CollectionView";
import type manifest from "./manifest";
import { createCollection } from "./state/collection";

export default defineExtension<typeof manifest>((ext) => {
  const { page, route, signal, t } = ext;
  const state = createCollection(route.patch || "tft/latest", t, signal);
  const side = page.render("view.side", <CollectionSide t={t} state={state} />, {
    class: "collection-side",
  });
  const center = page.render("view.center", <CollectionView t={t} state={state} />, {
    class: "numbers list-view list-pages collection",
  });
  const isWide = side.offsetParent !== null;
  focusOnSlash(isWide ? side : center, signal);
});
