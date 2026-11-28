// The page code, inlined at the end of every listing page (no framework). Each module only
// declares things at its top level; what it does is in its init function, called here once, in
// this order:
// 1. the fallback that shows the listing should the page code fail (startup/), armed first so a
//    failure in any later step still leaves a visible page;
// 2. the nav (nav/): its looks on scroll, the iPhone Safari workaround, the phone menu before the
//    dropdowns (page/nav/menus.ts hands the phone menu its close function), and the theme button;
// 3. the top of the listing's card (listing/): the toolbar and the breadcrumbs (listing/crumbs/),
//    which return the heading and a refit function for the alias pill;
// 4. the patch versions: the alias pill in the crumbs, the games menu in the nav and the patch
//    switcher in the crumbs;
// 5. the listing (listing/), which takes the heading and returns the table and the row count;
// 6. the search's context and scope (search/search-context.ts, page/search-fields/show-scope.ts);
// 7. showing the page (startup/), once everything that is visible at first has been made;
// 8. loading the search (page/search-fields/load-search.ts), the folder's search metadata (seo.ts)
//    and the ads (ads.ts), which can all come after the page shows.
import { armRevealFallback } from './startup/ready-fallback.ts'
import { initNavLooks } from './nav/scroll-look.ts'
import { initSafariFix } from './nav/iphone-keyboard-fix.ts'
import { initPhoneMenu } from './nav/phone-menu.ts'
import { initMenus } from './nav/menus.ts'
import { initThemeToggle } from './nav/theme-toggle.ts'
import { initToolbar } from './listing/toolbar.ts'
import { initCrumbs } from './listing/crumbs/crumbs.ts'
import { initAliasPill } from './listing/crumbs/alias-pill.ts'
import { initGamesMenu } from './nav/games-menu.ts'
import { initPatchSwitcher } from './listing/crumbs/patch-switcher.ts'
import { initListing } from './listing/listing.ts'
import { makeSearchContext } from '../search/search-context.ts'
import { initScope } from './search-fields/show-scope.ts'
import { reveal } from './startup/reveal.ts'
import { initSearchLoader } from './search-fields/load-search.ts'
import { initSeo } from './seo.ts'
import { initAds } from './ads.ts'

armRevealFallback()
initNavLooks()
initSafariFix()
initPhoneMenu()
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
