// Champion view on .../global/<locale>/v1/champions/: a picker from ../champion-summary.json and,
// for the champion in the hash (#103, #103/103009 for a skin), the mock's champion card from
// <id>.json: skins strip (sets the hero art), abilities, playstyle, voice lines and file links.
// The setup renders the champion view into the view's section (the build waits for the view's
// words first).
import { defineExtension } from "../../api";
import { ChampionView } from "./components/ChampionView";
import type manifest from "./manifest";
import "../../styles/game-views.css";
import "./champion.css";

export default defineExtension<typeof manifest>((ext) => {
  ext.page.render("view.root", <ChampionView patch={ext.route.patch} />, {
    class: "view-root--champion",
  });
});
