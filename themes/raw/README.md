# Raw theme

The theme for [raw.communitydragon.org](https://raw.communitydragon.org): nginx
fancyindex header and footer files, plus a lazy-loaded search. There is no framework
and no CSS toolchain: one stylesheet (plain CSS, in section files under `src/styles/`), one
page script, and a search module that loads once the page is idle.

## Develop

```sh
npm install        # once, at the repo root (one lock for both workspaces)
npm run dev        # here, or `npm run dev:raw` at the root: http://localhost:8080/  (PORT=… to change)
npm run preview    # the production build, served the same way
```

Both behave like raw's nginx. A folder URL gets the table fancyindex would write (the
same markup, `?C=&O=` sorting and name truncation), built from raw's live `/json/`
listing, with the theme around it. Every other request (files, `/t/` thumbnails,
`/json/`, search indexes) is proxied to raw. Vite prints the theme's own URL,
`/.theme/`; the listings are at `/`.

- `npm run dev` serves `index.html` and `src/` through Vite: saving a file under `src/styles/`
  swaps the styles in place, and any other edit reloads the page.
- `npm run preview` builds `dist/` first and wraps the listings in `nginx-before.html`
  and `nginx-after.html`, the exact bytes production serves.

Set `RAW=https://…` to use a different host.

## Layout

| File | What it is |
| --- | --- |
| `index.html` | The whole page: head, nav, hero, card toolbar and footer, one element per line with a comment over each part (the build drops the comments and the line breaks between tags). fancyindex writes the path and the table where `<h1>{{index}}</h1>` is; the build cuts the page there into `nginx-before.html` and `nginx-after.html`. |
| `src/styles/` | All page styling, inlined into the header: `index.css` imports the section files in cascade order (tokens, base, `nav/`, `hero/`, `listing/` with home between its grid and its panel, footer, light mode, `phone/`, landscape, touch). It styles the raw fancyindex table, so the page looks right before JS runs. |
| `src/boot/` | What runs first, and the reveal. `no-flash.ts` is inlined into the `<head>` and runs before first paint: theme (dark/light), page kind and the iPhone Safari layout, so nothing flashes. `ready-fallback.ts` makes sure the listing shows even if the page code fails, and `reveal.ts` shows it once it is made. |
| `src/main.ts` | The page code, inlined at the end. It calls the init function of each part below, in the order the page is set up. Modules only declare things at their top level, so that is the order things happen in. |
| `src/nav/` | The nav bar: how it looks as the page scrolls (`looks.ts`), the iPhone Safari 26.0 bar fix (`safari-fix.ts`), the dropdowns (`menus.ts`), the phone menu in place of the Projects and Links ones (`phone-menu.ts`, up to the width in `phone-breakpoint.ts`) and the theme switch (`theme.ts`). |
| `src/version/` | Patch versions: what latest and pbe point at (`version-of.ts`, which the home page's cards read too), shown in their crumb (`alias-pill.ts`) and in the games menu's LoL line (`games-menu.ts`), and the patch crumb's switcher to the same folder in another patch (`patch-switcher.ts`). |
| `src/listing/` | The listing's card: the table fancyindex writes, enhanced in place, with the crumbs above it, which fold into a "…" menu to stay on one line (`crumbs.ts`), and the bar's Copy URL button and JSON link (`toolbar.ts`). `index.ts` sets up the table's parts in order: the sortable headers (`headers.ts`), the read of the rows and the folder's summary (`read.ts`), the home page's cards, tiles and timeline (`home.ts`), the sort (`arrange.ts` orders the rows, `sort.ts` handles the clicks), names cut to fit (`names.ts`), row icons, thumbnails and relative dates (`enhance.ts`), list or grid view (`view.ts`), the rows near the screen (`band.ts`) and the filter (`filter.ts`). What more than one of them changes is in `state.ts` (`listingState`); the row types are in `types.ts`. |
| `src/search/` | The search. `context.ts` is what the page hands the dialog (`makeSearchContext()`). `page/` is the rest of the search's part in the page code: its scope in the search fields and pills (`scope.ts`), and loading the dialog once the page is idle or a search field is used, with the keyboard shortcuts (`launcher.ts`). `dialog/` is the search dialog, loaded with `import()` as `r/search.<hash>.js`: `search.ts` is the chunk's entry, `init.ts` wires it and adds `search.css`, `elements.ts` holds the elements it works on; then the options (`controls.ts`), the worker (`worker-client.ts`), the progress and clearing (`status.ts`), the results' card (`results-head.ts`) and the answer (`results.ts`), drawing the results (`draw.ts`) and dressing the rows on screen (`observe.ts`), with `constants.ts` and `util.ts`. What more than one of them changes is in `state.ts` (`state`). `worker/` is the web worker, `r/worker.<hash>.js`: it downloads `/<patch>/cdragon/files.exported.txt` once, keeps the index in IndexedDB (`store.ts`, ETag-revalidated) and answers queries off the main thread; `protocol.ts` types its messages. `index/` is the search index the worker builds, stores and queries; `index.ts` lists its modules, and the worker imports only that file. |
| `src/seo.ts` | What search engines read about each folder: its own title and description, canonical URL, robots and breadcrumb trail, where they apply. Also keeps the theme-color meta in step with the theme. |
| `src/ads.ts` | The ad script, loaded once the visitor pauses. |
| `src/lib/` | Helpers that are no part of the page on their own: finding elements (`dom.ts`), text, the localStorage cache, `/json/` requests, where the page is (`page.ts`), sizes and dates (`format.ts`), the patch order, and the row icons, thumbnails and name labels (`icons.ts`). The search chunk bundles its own copy of the ones it uses (`dom.ts`, `icons.ts`). Types that cross a file boundary live next to the code that owns them: `search/worker/protocol.ts`, `search/index/format.ts`, `search/context.ts`. |
| `src/globals.d.ts` | The browser globals the theme uses that the DOM types don't declare. |
| `assets/` | Images: the logo, touch icon and link preview (`brand/`), the game icons (`games/`) and the hero and home-card art (`art/`). In `index.html` and the CSS, refer to one as `/assets/<folder>/<name>`. The build swaps in the hashed URL it is deployed under, `/.theme/r/<name>.<hash>.<ext>` (without the folder, so every file name must be unique). Only referenced files are emitted. |
| `vite.config.ts` | The build. Vite builds `index.html` (`main.ts`, the search chunk, the worker and the assets) and minifies the code with terser and the CSS with esbuild (which, unlike Lightning CSS, keeps declarations in their order). |
| `tooling/` | The build's own code. The Vite plugins in `tooling/vite/` inline `boot/no-flash.ts`, `styles/` and `main.ts` (`inline-script.ts`, `nginx-pages.ts`), cut the page at the listing slot and check the result, and make `npm run dev` serve listings (`fancyindex-dev.ts`, `fancyindex.ts`). `size.ts` prints the size report after `npm run build`. |
| `tsconfig.json` | Type checking (`npm run typecheck`), which the build skips: Vite only strips the types. `tsconfig.base.json` holds the shared options; `tsconfig.app.json` checks the page and the search dialog against the DOM, `tsconfig.worker.json` `src/search/worker/` and `src/search/index/` against a worker's globals, `tsconfig.node.json` the Vite config and `tooling/` under Node. |
| `biome.json` | Formatting and lint rules (`npm run lint`; `npm run lint:fix` formats). The TypeScript and the CSS are formatted at 100 columns; import sorting is off. `dist/`, `assets/` and the HTML are left alone: `index.html` is laid out by hand, one element per line with a comment over each part. |

What gets stored in the browser:
- **localStorage:** theme, patch list, `latest`/`pbe` versions (1 h), search display options (`sv` path view, `sn` result cap).
- **sessionStorage:** list/grid choice per folder (`v:<path>`), whether the hero has been seen this session (`hi`), and the iPhone keyboard gap per window width (`navg<width>`, `nav/safari-fix.ts`).
- **IndexedDB `raw-search`:** search indexes.

## Class names

Classes follow [BEM](https://getbem.com/naming/): a block (`result-list`), its elements
(`result-list__row`) and its modifiers (`result-list--error`), always next to the base class
(`class="file-icon file-icon--folder"`).
- **States** the scripts switch on and off are `is-*` / `has-*` (`is-ready`, `is-dark-theme`,
  `is-phone-menu-open`, `has-mini-search`). The ones on `<html>` are set before first paint by
  `boot/no-flash.ts`.
- **Blocks without a class of their own:** the nav bar (`#nav`, elements `site-nav__*`), the
  crumbs (`#listing-card h1`, `crumbs__*`) and the phone menu (`#phone-menu`, `phone-menu__*`).
- **Fixed by others, never renamed:** the table fancyindex writes (`#list`, its `link`, `size`
  and `date` cells, the `?C=&O=` sort links). Ids are what the scripts look elements up by.

## How it runs

### A page load, in order

1. **nginx sends `nginx-before.html`**, the page up to the listing's `<h1>`. Its `<head>` holds
   the whole stylesheet (`src/styles/index.css` and every file it imports) and
   `src/boot/no-flash.ts`, which runs before first paint and sets the `<html>` classes
   `is-dark-theme` (from `localStorage.t`), `is-mac`, `is-home-page`, `is-hero-seen` (from
   `sessionStorage.hi`) and `is-iphone-safari`, so nothing flashes. Then come the nav, the hero
   and the search fields.
2. **fancyindex writes the folder's table** (`#list`), styled at once by
   `styles/listing/table.css`; `styles/listing/reveal.css` keeps the raw parts hidden until step 3
   is done.
3. **nginx sends `nginx-after.html`**: the footer and the page code, `src/main.ts`, which calls,
   in this order:
   - `boot/ready-fallback.ts`: a timer that shows the listing even if the code below fails;
   - the nav bar: `nav/looks.ts`, `nav/safari-fix.ts`, `nav/phone-menu.ts`, `nav/menus.ts`,
     `nav/theme.ts`;
   - the card's header: `listing/toolbar.ts`, `listing/crumbs.ts`;
   - the versions: `version/alias-pill.ts`, `version/games-menu.ts`, `version/patch-switcher.ts`;
   - the listing, `listing/index.ts`: headers, read, home, up, arrange, names, enhance, view,
     band, filter, sort;
   - the search's page part: `search/context.ts` (what the dialog will be handed) and
     `search/page/scope.ts` (placeholders and pills);
   - `boot/reveal.ts`, which adds `is-ready`: the listing shows;
   - `search/page/launcher.ts`, `seo.ts`, `ads.ts`.
4. **The search dialog**: once the browser is idle, or on the first hover or focus of a search
   field, `launcher.ts` imports `search/dialog/search.ts` (`r/search.<hash>.js`).
   `search/dialog/init.ts` finds the elements, adds `search.css`, copies the option pills into the
   nav's panel, wires the fields and keys, and restores a search from the history entry when you
   come back to the page.
5. **The worker**: on the first focus of a search field (or a restored search),
   `search/dialog/worker-client.ts` starts `r/worker.<hash>.js` and sends
   `{type: 'load', patch}`, so the index is ready before you type.

### Typing a search, to results on screen

1. **Input** (`search/dialog/init.ts`): a key in `#hero-search-input` or `#nav-search-input`
   copies the text to the other field and calls `scheduleSearch()` in `worker-client.ts`.
2. **Wait** (`worker-client.ts`): it keeps the query in the history entry (`q`, `p`, `s`, `rx`).
   An empty field clears the search (`status.ts`, `clearSearch()`); the same query as last time
   does nothing; anything else is sent after 120 ms (300 ms for a regular expression).
3. **Send**: the query gets the next `state.queryId` and goes to the worker as
   `{type: 'query', id, patch, query, scope, regex, limit}` (`search/worker/protocol.ts`);
   `status.ts` (`updateStatus()`) starts the progress bar.
4. **The worker** (`search/worker/worker.ts`) keeps only the newest query and runs it on the next
   tick, so a burst of keys costs one search. A patch's index comes from memory, else IndexedDB
   (`store.ts`), else a download of `/<patch>/cdragon/files.exported.txt`, built while it streams
   in (`search/index/build.ts`). Meanwhile it sends `progress` (`receivedBytes`, `totalBytes`) and
   `status` (`build`, `ready` or `error`), which `worker-client.ts` shows as the bar and its
   "12 / 40 MB" or "Indexing…" text.
5. **The answer**: `search/index/path-query.ts` matches the paths, and the worker replies with
   `{type: 'result', id, total, paths, pathCount, durationMs, capped?, error?}`, every path in one
   `\n`-joined string.
6. **On the page**: `worker-client.ts` drops any answer that is not for the newest `id`; then
   `results.ts` (`showAnswer()`) has `results-head.ts` slide the results card in over the listing
   with the count and the Display menu (or "nothing found", or the error), and `draw.ts` writes the
   rows as plain links, 12 ms of work at a time, in blocks of 100 rows grouped in sets of 20
   (`constants.ts`), so typing never freezes.
7. **Dressing the rows**: `observe.ts` watches the sets, then the blocks, then the rows; a row that
   stays on screen for 150 ms gets its icon, thumbnail and match highlights (the first screenful
   at once).
8. **Clearing** (the X, Esc, an empty field, "Back to folder"): `clearSearch()` drops the pending
   query, stops the drawing, hides the card and brings the listing back.

## Build and deploy

```sh
npm run build      # or `npm run build:raw` at the root: vite build, then a report of every file's size
```

`dist/` is the entire contents of raw's `/.theme/` folder:

```
dist/nginx-before.html   -> /.theme/nginx-before.html   (fancyindex_header)
dist/nginx-after.html    -> /.theme/nginx-after.html    (fancyindex_footer)
dist/r/*                 -> /.theme/r/*  (search.<hash>.js, worker.<hash>.js, <asset>.<hash>.<ext>)
```

The header and footer inline `src/boot/no-flash.ts`, `styles/` and `main.ts`. Everything they
load comes from `/.theme/r/` by absolute URL. The build fails if either page keeps a
`/src/` or `/assets/` URL, a placeholder, or a file it references that the build lacks.

A push to `master` deploys it, together with explore (see the [root README](../../README.md#deploy)).
CI builds `dist/` from a clean checkout, and [`deploy/install-theme.sh`](../../deploy/install-theme.sh)
`raw` installs it into `/srv/storage/raw/.theme` after backing that folder up. The install adds the
new files under `r/` and never deletes any, then swaps the two pages. The nginx config doesn't
change.

Every file under `r/` has its content hash in its name, so it is safe to cache forever
(nginx currently sends `max-age=14400`), and a deploy only adds files. A listing page that
a browser or Cloudflare still holds from an earlier deploy keeps loading the files it
names, as long as they are still there. That includes the unhashed files from the pre-Vite
theme (`r/search.js`, `r/worker.js`, `r/*.webp` and so on), which pages cached before the
switch request with `?v=`. Prune old files by hand, and only when no cached page can still
name them.

The listing pages themselves are not hashed: Cloudflare caches them for up to an hour, so a
deploy reaches every listing within the hour. Never purge raw.communitydragon.org by
hostname: that also drops every game file Cloudflare caches for it. To show a deploy at once
on a few pages, purge just those URLs.
