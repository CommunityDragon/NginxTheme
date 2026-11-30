// Champion view on .../global/<locale>/v1/champions/: a picker from ../champion-summary.json and,
// for the champion in the hash (#103, #103/103009 for a skin), the mock's champion card from
// <id>.json: skins strip (sets the hero art), abilities, playstyle, voice lines and file links.
//
// mount() sets up, in order:
// 1. the view's section;
// 2. waits for the view's words;
// 3. renders the champion view into it.
import { render } from "preact";
import type { Ctx } from "../../core/ext/api";
import { waitForViewWords } from "../../core/view-words";
import { rootSection } from "../../lib/view-root";
import { ChampionView } from "./components/champion-view";
import "../../styles/game-views.css";
import "./champion.css";

/** renders the champion view */
export default async function mount({ route }: Ctx) {
  const section = rootSection("champion");
  await waitForViewWords();
  render(<ChampionView patch={route.patch} />, section);
}
