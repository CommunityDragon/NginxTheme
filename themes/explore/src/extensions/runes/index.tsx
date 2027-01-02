// Runes view (#/rune-trees): the mock's rune tree from perkstyles.json + perks.json. Read from the
// folder itself when it is a .../global/<locale>/v1/ folder, otherwise from default/v1/; default/
// stands for the UI language's Riot locale when it has one (getLocalized). The selected path and
// rune live in the hash (#8100/8112) so a link opens on the same rune.
// The setup renders the view into the view's section (the build waits for the view's words first).
import { definePage, t } from "../../api";
import { ViewFrame } from "../../components/ViewFrame";
import { gameDataRoot } from "../../lib/game-data";
import { RuneView } from "./components/RuneView";
import type manifest from "./manifest";
import "../../styles/game-views.css";
import "./runes.css";

export const page = definePage<typeof manifest>(({ route, page }) => {
  const inLocaleFolder = /^plugins\/rcp-be-lol-game-data\/global\/[^/]+\/v1\/$/.test(route.prefix);
  const src = inLocaleFolder ? route.folder : `${gameDataRoot(route.patch)}v1/`;
  page.render(
    "view",
    <ViewFrame subtitle={t("runes.sub")}>
      <RuneView patch={route.patch} src={src} />
    </ViewFrame>,
  );
});
