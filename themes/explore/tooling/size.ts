// The size report after `npm run build` (shared/tooling/size.ts says what it prints), for reading:
// nothing in it fails the build.
//
//   node tooling/size.ts <dist> [--json <out.json>] [--compare <base.json>]
//
// Besides the listing page it totals the critical path: what every listing page needs before it is
// complete and interactive, the listing page (with the inline boot script and the sprite), the core
// stylesheet and the core module. A page in another language also waits for its dictionary
// (v5/i18n/<lang>.<hash>.js) and, where a notice or the 404 shows, for <lang>.n.<hash>.js; their
// sizes are in the list.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LISTING_PAGE, runSizeReport } from "../../../shared/tooling/size.ts";

runSizeReport((dist) => {
  const header = readFileSync(join(dist, LISTING_PAGE[0]), "utf8");
  const core = /src=["']?\/\.theme\/(v5\/core\.[\w-]+\.js)/.exec(header)?.[1];
  const css = /href=["']?\/\.theme\/(v5\/[\w.-]+\.css)/.exec(header)?.[1];
  if (!core || !css) {
    throw new Error(`${LISTING_PAGE[0]}: no core script or stylesheet in it`);
  }
  return [{ name: "critical path", responses: [LISTING_PAGE, [core], [css]] }];
});
