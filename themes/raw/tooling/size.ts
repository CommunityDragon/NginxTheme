// The size report after `npm run build` (shared/tooling/size.ts says what it prints):
//
//   node tooling/size.ts <dist> [--json <out.json>] [--compare <base.json>]
//
// Raw's page is the listing page alone: the boot script, the CSS and the page code are inlined in
// it, and search is fetched only when used.
import { runSizeReport } from "../../../shared/tooling/size.ts";

runSizeReport();
