// The page code, inlined at the end of every listing. Each module only declares things at its top
// level; what it does is in its init, called here in this order: the fallback that shows the
// listing should the page code fail (boot/), the nav (nav/), the card's header (header/), the
// patch versions (version/), the listing (listing/), the search's context and scope
// (search-launcher/), showing the page (boot/), loading the search (search-launcher/), the
// folder's search metadata (seo/) and the ads (ads/). No framework.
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
const { h1, refit } = initCrumbs()
initAliasPill(refit)
initGamesMenu()
initPatchSwitcher()
const { table, count } = initListing(h1)
const ctx = makeSearchContext()
initScope(ctx)
reveal()
initSearchLoader(ctx, table)
initSeo(count)
initAds()
