// Facts about the current page, read once when the page code starts.
import { $ } from "./dom.ts";
import { base } from "./edition.ts";

/** The path of this listing, e.g. "/latest/game/data/" (also in the Chinese edition, without /cn) */
export const pagePath = location.pathname.slice(base.length) || "/";

/** The path split into its folder names, e.g. ["latest", "game", "data"] */
export const pathSegments = pagePath.split("/").filter(Boolean);

/** The first folder of the path: the patch being browsed ("latest", "pbe", "14.1"), if any. */
export const pagePatch = pathSegments[0];

/** The top navigation bar. */
export const navBar = $("#nav");

/** The <html> element; page-wide state is kept as classes on it. */
export const rootElement = document.documentElement;
