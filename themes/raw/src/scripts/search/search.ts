// The search: the entry point of its own chunk, which page/search-fields/load-search.ts loads once
// the page is idle.
//
// It works the way raw's search always has: it lists the files whose path matches, in tree order,
// in place of the folder listing, but it updates as you type. There are two search fields that
// share one search: the hero one, with its options and tips under it, and the nav bar one, whose
// panel shows the same options while it has focus. The matching runs in a worker
// (worker/worker.ts), which only answers the newest query.
//
// Every result goes into the page, so the browser's find in page (Ctrl/Cmd+F) sees all of them.
// To stay quick on slow devices, rows go in as plain text, one time slice per task, so typing and
// scrolling stay smooth, and blocks that are off screen skip style and layout
// (content-visibility). The first screenful is complete at once (icons, thumbnails and match
// highlights); rows scrolled to later get theirs once they have stayed on screen for a moment.
// While a query is out, the folder listing (or the previous results) stays in place, dimmed, and
// the field shows the progress. The Display menu picks how paths read and how many results to
// draw; "Show all" lifts that limit for one search at a time.
//
// The modules, from the top down. Each file imports only from files below it in this list (a
// type may be imported from above), so there are no import cycles; the build fails on one.
// - init.ts wires everything to the page;
// - worker-client.ts: starting and clearing a search, and talking to the worker;
// - results.ts: showing an answer;
// - results-head.ts: the results card's header, the Display menu and the empty message;
// - draw.ts: drawing the result rows;
// - observe.ts: dressing the rows on screen with icons and highlights;
// - status.ts: the progress bar;
// - search-options.ts: the patch, scope and regex, and their pills;
// - display-settings.ts: the Display menu's two settings (path view, result limit);
// - page-elements.ts: the page elements the search works on, and the context the page handed it;
// - search-context.ts: that context, which the page makes (types and makeSearchContext).
// biome-ignore lint/performance/noBarrelFile: the chunk's entry, which load-search.ts import()s
export { init } from "./init.ts";
