// The page code, inlined at the end of every page (no framework): the folder listing and the
// status pages (src/pages/). Each module only declares things at its top level; what it does is in
// its init function. Each part of the page has a folder here with one function that sets the whole
// part up, and this file calls those once, in this order:
// 1. the fallback that shows the page should the page code fail (page/startup/ready-fallback.ts),
//    armed first so a failure in any later step still leaves a visible page;
// 2. the nav (page/nav/nav.ts);
// 3. on a listing, its card: its bar, its breadcrumbs and the table (page/listing/listing.ts),
//    which returns the table and the row count; on a status page, its card (page/status/status.ts);
// 4. the search fields: the search's context and its scope (page/search-fields/search-fields.ts);
// 5. showing the page (page/startup/reveal.ts), once everything visible at first has been made;
// 6. loading the search (page/search-fields/load-search.ts) and the theme-color tags
//    (theme-color.ts), then on a listing the folder's search metadata (seo.ts) and the ads
//    (ads.ts), which can all come after the page shows. A status page has neither: it is not a
//    page to index, and ads may not go on one.

import { initAds } from "./ads.ts";
import { initListing } from "./listing/listing.ts";
import { initNav } from "./nav/nav.ts";
import { loadSearchWhenIdle } from "./search-fields/load-search.ts";
import { initSearchFields } from "./search-fields/search-fields.ts";
import { initSeo } from "./seo.ts";
import { armRevealFallback } from "./startup/ready-fallback.ts";
import { reveal } from "./startup/reveal.ts";
import { initStatus } from "./status/status.ts";
import { initThemeColor } from "./theme-color.ts";

armRevealFallback();
initNav();
const isListing = document.getElementById("listing-card") !== null;
// table: the listing's table (null when the page has none); count: the rows in this folder (not
// the parent link).
const { table, count } = isListing ? initListing() : { table: null, count: 0 };

if (!isListing) {
  initStatus();
}

// A status page's path is not a folder, so its search covers the patch.
const searchContext = initSearchFields(isListing);
reveal();
loadSearchWhenIdle(searchContext, table);
initThemeColor();

if (isListing) {
  initSeo(count);
  initAds();
}
