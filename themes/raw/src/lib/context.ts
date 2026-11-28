// Facts about the current page, read once when the page code starts.
import { $ } from './dom.ts'

/** The URL path of this listing, e.g. "/latest/game/data/" */
export const pagePath = location.pathname

/** The path split into its folder names, e.g. ["latest", "game", "data"] */
export const pathSegments = pagePath.split('/').filter(Boolean)

/** The first folder of the path: the patch being browsed ("latest", "pbe", "14.1"), if any. */
export const pagePatch = pathSegments[0]

/** Whether a top-level folder name is a patch: "latest", "pbe" or a version such as "14.1". */
export const isPatchName = (folderName: string) => /^(latest|pbe|\d+\.\d+)$/.test(folderName)

/** The top navigation bar. */
export const navBar = $('#nav')

/** The <html> element; page-wide state is kept as classes on it. */
export const rootElement = document.documentElement
