// TFT team planner (?view=tftplan, and the cdragon/tft/ folder): the newest set's units with a cost
// filter, a 10-slot board and the traits the team turns on, with their breakpoints and tiers.
// Data: /<patch>/cdragon/tft/<locale>.json, fetched and trimmed once in a worker
// (workers/tftplan/), then cached in IndexedDB per patch + locale with its Last-Modified. A
// numbered patch never changes; latest / pbe are checked with a HEAD request. The team lives in the
// hash: #team=Ornn.Xayah (apiName without its TFT18_ / DA_18_ prefix).
// mount() takes the view's section, waits for the view words and renders the planner into it.
import type { Ctx } from "../../core/ext/api";
import { waitForViewWords } from "../../core/view-words";
import { TftplanView } from "./components/TftplanView";
import "../../styles/game-views.css";
import "./tftplan.css";

/** renders the TFT planner for the route's patch */
export default async function mount({ route, toast, claim, render }: Ctx) {
  const section = claim("view.root", { class: "view-root--tftplan" });
  await waitForViewWords();
  render(section, <TftplanView patch={route.patch} toast={toast} />);
}
