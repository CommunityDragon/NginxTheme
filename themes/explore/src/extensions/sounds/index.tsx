// Voice lines, sound effects and music (?view=sounds). Two pages in one, for the sounds come in two ways:
//   - League's from a service on the server (state/service.ts), which reads them from the game's archives;
//     only the newest patches have them. Its state is state/sounds.ts, its components are Sounds*.tsx.
//   - The other games' are files, with lists of them beside each version (state/files.ts). Their state is
//     state/catalog.ts, their components are Catalog*.tsx (a chunk of its own, catalog.tsx), and what is different in
//     each game is in state/valorant.ts, two-xko.ts, tft.ts and runeterra.ts.
// Both have the player (state/player.ts) and the cards of sounds (components/SoundGroups.tsx).
import { definePage } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "../../styles/side-views.css";
import "../../styles/number-views.css";
import "../../styles/filter-select.css";
import "../../styles/list-views.css";
import { VersionSelect } from "../../components/VersionSelect";
import { SoundsView } from "./components/SoundsView";
import type manifest from "./manifest";
import { createSounds } from "./state/sounds";
import "./sounds.css";

/** the games with lists of their sounds */
const LISTED = /^(?:val|2xko|tft|lor)\//;

export const page = definePage<typeof manifest>(async (ext) => {
  const { page, route, signal, t } = ext;
  const patch = route.patch || route.home;
  if (LISTED.test(patch)) {
    const { renderCatalog } = await import("./catalog");
    if (!signal.aborted) {
      renderCatalog(ext, patch);
    }
    return;
  }

  const sounds = createSounds(patch, t, signal);
  page.render("view.bar", <VersionSelect label={t("patch")} state={sounds} />);
  const center = page.render("view", <SoundsView t={t} sounds={sounds} />, {
    class: "numbers list-view list-pages sounds",
  });
  focusOnSlash(center, signal);
});
