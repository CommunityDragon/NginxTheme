// Champion profiles (#/profiles/103, #/profiles/103/103009 for a skin), from a folder
// .../global/<locale>/v1/champions/: a picker from ../champion-summary.json and, for the champion in
// the address, its card from <id>.json: the skin's splash, skins, abilities, playstyle, voice lines
// and file links.
import { definePage } from "../../api";
import { ChampionView } from "./components/ChampionView";
import type manifest from "./manifest";
import "../../styles/game-views.css";
import "./champion.css";

export const page = definePage<typeof manifest>((ext) => {
  const { patch, folder } = ext.route;
  ext.page.render("view", <ChampionView patch={patch} folder={folder} />);
});
