// The page code, inlined at the end of every listing page (no framework). Each module only
// declares things at its top level; what it does is in its init function, called here once, in
// this order:
// 1. the fallback that shows the listing should the page code fail (boot/), armed first so a
//    failure in any later step still leaves a visible page;
// 2. the nav (nav/): its looks on scroll, the iPhone Safari workaround, the phone sheet before the
//    dropdowns (menus.ts hands the sheet its close function), and the theme button;
// 3. the card's header (header/): the toolbar and the breadcrumbs, which return the heading and a
//    refit function for the alias pill;
// 4. the patch versions (version/): the alias pill, the games menu and the patch switcher;
// 5. the listing (listing/), which takes the heading and returns the table and the row count;
// 6. the search's context and scope (search-launcher/);
// 7. showing the page (boot/), once everything that is visible at first has been made;
// 8. loading the search (search-launcher/), the folder's search metadata (seo/) and the ads
//    (ads/), which can all come after the page shows.
import { armRevealFallback } from './boot/ready-fallback.ts'
import { initNavSolid } from './nav/solid.ts'
import { initEdge } from './nav/edge.ts'
import { initPhoneSheet } from './nav/phone-sheet.ts'
import { initMenus } from './nav/menus.ts'
import { initThemeToggle } from './nav/theme.ts'
import { initToolbar } from './header/toolbar.ts'
import { initCrumbs } from './header/crumbs.ts'
import { initAliasPill } from './version/alias-pill.ts'
import { initGamesMenu } from './version/games-menu.ts'
import { initPatchSwitcher } from './version/patch-switcher.ts'
import { initListing } from './listing/index.ts'
import { makeSearchContext } from './search-launcher/context.ts'
import { initScope } from './search-launcher/scope.ts'
import { reveal } from './boot/reveal.ts'
import { initSearchLoader } from './search-launcher/launcher.ts'
import { initSeo } from './seo/meta.ts'
import { initAds } from './ads/ads.ts'

armRevealFallback()
initNavSolid()
initEdge()
initPhoneSheet()
initMenus()
initThemeToggle()
initToolbar()
// h1: the page's heading (the breadcrumbs); refit: fits the breadcrumbs again after a change.
const { h1, refit } = initCrumbs()
initAliasPill(refit)
initGamesMenu()
initPatchSwitcher()
// table: the listing's table; count: the rows in this folder (not the parent link).
const { table, count } = initListing(h1)
const searchContext = makeSearchContext()
initScope(searchContext)
reveal()
initSearchLoader(searchContext, table)
initSeo(count)
initAds()
