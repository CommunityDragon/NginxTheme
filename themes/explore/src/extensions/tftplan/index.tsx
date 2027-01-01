// TFT team planner (?view=tftplan, and the cdragon/tft/ folder): the units of the version's set with a cost
// filter, a 10-slot board and the traits the team turns on, with their breakpoints and tiers.
// Data: /<patch>/cdragon/tft/<locale>.json, fetched and trimmed once in a worker
// (workers/tftplan/), then cached in IndexedDB per patch + locale with its Last-Modified. A
// numbered patch never changes; latest / pbe are checked with a HEAD request. The team lives in the
// hash: #team=Ornn.Xayah (apiName without its prefix and set number), and &group=Collab when a group of
// units on the board gets that trait in the match.
// The setup renders the planner into the view's section (the build waits for the view's words
// first).
import { defineExtension } from "../../api";
import { TftplanView } from "./components/TftplanView";
import type manifest from "./manifest";
import "../../styles/game-views.css";
import "./tftplan.css";

export default defineExtension<typeof manifest>(({ route, toast, page }) => {
  page.render("view.root", <TftplanView patch={route.patch} toast={toast} />, {
    class: "view-root--tftplan",
  });
});
