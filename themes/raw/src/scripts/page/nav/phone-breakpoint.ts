// The phone layout's breakpoint. Up to this width the nav is the phone's, as in the CSS's phone
// sections: the projects button becomes a menu button that opens a full-screen sheet
// (phone-menu.ts) in place of the projects and links dropdowns, while the game chip keeps its
// dropdown (menus.ts).

/** Matches while the window is narrow enough for the phone layout (860px or less). */
export const phoneLayout = matchMedia("(max-width:860px)");
