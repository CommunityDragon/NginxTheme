// What players of Teamfight Tactics collect: little legends, arenas, booms, portals, emotes and icons
// (?view=collection, see state/address.ts). A program on the server reads them from the game's files and writes
// them down (lib/tft-collection.ts).
//
// The setup makes the state (state/collection.ts, signals) and renders it in the sheet (view).
import { definePage } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "../../styles/side-views.css";
import "../../styles/number-views.css";
import "../../styles/list-views.css";
import "./collection.css";
import { VersionSelect } from "../../components/VersionSelect";
import { CollectionView } from "./components/CollectionView";
import type manifest from "./manifest";
import { createCollection } from "./state/collection";

export const page = definePage<typeof manifest>((ext) => {
  const { page, route, signal, t } = ext;
  const state = createCollection(route.patch || "tft/latest", t, signal);
  page.render("view.bar", <VersionSelect label={t("version")} state={state} />);
  const center = page.render("view", <CollectionView t={t} state={state} />, {
    class: "numbers list-view list-pages collection",
  });
  focusOnSlash(center, signal);
});
