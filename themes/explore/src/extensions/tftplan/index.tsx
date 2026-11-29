// TFT team planner (?view=tftplan, and the cdragon/tft/ folder): the newest set's units with a cost
// filter, a 10-slot board and the traits the team turns on, with their breakpoints and tiers.
// Data: /<patch>/cdragon/tft/<locale>.json, fetched and trimmed once in a worker
// (workers/tftplan/), then cached in IndexedDB per patch + locale with its Last-Modified. A
// numbered patch never changes; latest / pbe are checked with a HEAD request. The team lives in the
// hash: #team=Ornn.Xayah (apiName without its TFT18_ / DA_18_ prefix)
import { render } from "preact";
import type { Ctx } from "../../core/ext/api";
import { words } from "../../core/view-words";
import { root } from "../../lib/view-root";
import { TftplanView } from "./components/tftplan-view";
import "../../styles/game-views.css";
import "./tftplan.css";

export default async function mount({ route, toast }: Ctx) {
  const el = root("tftplan");
  await words();
  render(<TftplanView patch={route.patch} toast={toast} />, el);
}
