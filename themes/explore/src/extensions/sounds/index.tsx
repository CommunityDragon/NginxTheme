// Voice lines, sound effects and music (?view=sounds, see state/address.ts). The sounds come
// from a service on the server (state/service.ts), which reads them from the game's archives; only
// the newest patches have them.
//
// The setup makes the state (state/sounds.ts, signals) and renders its two parts: the champions and
// everything else with sounds in #side (view.side), and the picked one's skins, sounds and player in
// #center (view.center).
import { defineExtension } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "../../styles/side-views.css";
import { SoundsSide } from "./components/SoundsSide";
import { SoundsView } from "./components/SoundsView";
import type manifest from "./manifest";
import { createSounds } from "./state/sounds";
import "./sounds.css";

export default defineExtension<typeof manifest>((ext) => {
  const { page, route, signal, t } = ext;
  const sounds = createSounds(route.patch || route.home, t, signal);
  page.render("view.side", <SoundsSide t={t} sounds={sounds} />);
  const center = page.render("view.center", <SoundsView t={t} sounds={sounds} />, {
    class: "sounds",
  });
  focusOnSlash(center, signal);
});
