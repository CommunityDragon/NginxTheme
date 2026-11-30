// Runes view (?view=runes): the mock's rune tree from perkstyles.json + perks.json. Read from the
// folder itself when it is a .../global/<locale>/v1/ folder, otherwise from default/v1/; default/
// stands for the UI language's Riot locale when it has one (getLocalized). The selected path and
// rune live in the hash (#8100/8112) so a link opens on the same rune.
import { render } from "preact";
import { ViewFrame } from "../../components/view-frame";
import type { Ctx } from "../../core/ext/api";
import { t } from "../../core/i18n";
import { waitForViewWords } from "../../core/view-words";
import { gameDataRoot } from "../../lib/game-data";
import { rootSection } from "../../lib/view-root";
import { RuneView } from "./components/rune-view";
import "../../styles/game-views.css";
import "./runes.css";

export default async function mount({ route }: Ctx) {
  const el = rootSection("runes");
  await waitForViewWords();
  const here = /^plugins\/rcp-be-lol-game-data\/global\/[^/]+\/v1\/$/.test(route.prefix);
  const src = here ? location.pathname : `${gameDataRoot(route.patch)}v1/`;
  render(
    <ViewFrame name="runes" title={t("runes.title")} subtitle={t("runes.sub")}>
      <RuneView patch={route.patch} src={src} />
    </ViewFrame>,
    el,
  );
}
