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
// The modules:
// - init.ts wires everything to the page;
// - controls.ts: the option pills (patch, scope, regex);
// - worker-client.ts: sending queries to the worker and receiving its answers;
// - status.ts: the progress bar, and clearing the search;
// - results-head.ts: the results card's header, the Display menu and the empty message;
// - results.ts: showing an answer;
// - draw.ts: drawing the result rows;
// - observe.ts: dressing the rows on screen with icons and highlights;
// - search-state.ts: the state that more than one of them changes, and the Display menu's choices;
// - page-elements.ts: the page elements the search works on, and the context the page handed it;
// - search-context.ts: that context, which the page makes (types and makeSearchContext).
// biome-ignore lint/performance/noBarrelFile: the chunk's entry, which load-search.ts import()s
export { init } from "./init.ts";
