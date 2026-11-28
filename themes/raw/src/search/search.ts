// Search, wired once the page is idle. Works like raw's search always has:
// files whose path matches, in tree order, listed in place of the folder, but as
// you type. Two inputs share one search: the hero one, with its options and tips
// under it, and the nav one, whose panel shows them while it has focus. Matching
// runs in worker/worker.ts; the worker only answers the newest query.
//
// Every result goes in the page, so the browser's find (Cmd/Ctrl F) sees them
// all, and it has to stay quick on slow devices: rows go in as plain text, a
// slice per task so typing and scrolling stay smooth; blocks off screen skip
// style and layout (content-visibility). The first screenful goes in complete
// (icons, thumbnails, match highlights); rows scrolled to later get theirs once
// they have stayed on screen for a moment. While a search is out the folder (or
// the last results) stays put, dimmed, and the field shows the progress. The
// Display menu picks how paths read and how many results to draw; "Show all"
// lifts that cap for one search at a time.
//
// init.ts wires it; the rest, by part: the options (controls.ts), the worker (worker-client.ts),
// the progress and clearing (status.ts), the results' card (results-head.ts) and the answer
// (results.ts), drawing the results (draw.ts) and dressing the rows on screen (observe.ts). What
// more than one of them changes is in state.ts (S).
export { init } from './init.ts'
