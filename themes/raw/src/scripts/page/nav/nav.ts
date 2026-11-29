// The nav bar at the top of the page. page/page.ts calls initNav once, which sets the nav's pieces
// up in this order, each in its own module here:
//   1. its looks as the page scrolls: the blur, the mini search and the page's colours
//      (scroll-look.ts)
//   2. the iPhone Safari workaround, which hangs the bar from the bottom (iphone-keyboard-fix.ts)
//   3. the phone menu (phone-menu.ts), before the dropdowns, since menus.ts hands it the function
//      that closes them
//   4. the dropdown menus (menus.ts)
//   5. the theme button (theme-toggle.ts)
//   6. the League of Legends versions in the games menu (games-menu.ts)
// phone-breakpoint.ts holds the phone layout's media query, which several of them share.
import { initGamesMenu } from "./games-menu.ts";
import { initSafariFix } from "./iphone-keyboard-fix.ts";
import { initMenus } from "./menus.ts";
import { initPhoneMenu } from "./phone-menu.ts";
import { initNavLooks } from "./scroll-look.ts";
import { initThemeToggle } from "./theme-toggle.ts";

/** Sets up the nav bar, its menus and its buttons. */
export function initNav() {
  initNavLooks();
  initSafariFix();
  initPhoneMenu();
  initMenus();
  initThemeToggle();
  initGamesMenu();
}
