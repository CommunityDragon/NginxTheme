# Raw theme

The theme for [raw.communitydragon.org](https://raw.communitydragon.org): nginx
fancyindex header and footer files, plus a lazy-loaded search. There is no framework
and no CSS toolchain: one template (`index.html`, with one partial per part of the page), one
stylesheet (plain CSS, one file per part), one page script, and a search that loads once the page
is idle.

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

- `npm run dev` serves `index.html` and `src/` through Vite: saving a file that
  `src/styles/page.css` imports swaps the styles in place, and any other edit (a partial in
  `src/html/` too) reloads the page.
- `npm run preview` builds `dist/` first and wraps the listings in `nginx-before.html`
  and `nginx-after.html`, the exact bytes production serves.

Set `RAW=https://…` to use a different host. Before a commit, run `npm run typecheck` and
`npm run lint`; [CONTRIBUTING.md](CONTRIBUTING.md) has the rules for where new code goes.

## Where things live

`src/` holds three trees and nothing else: `html/` (the markup), `styles/` (the CSS) and
`scripts/` (the TypeScript). Each part of the page has a file or folder of the same name in each:

| Part                                                  | Markup (`src/html/`)     | Styles (`src/styles/`)                                                                                    | Scripts (`src/scripts/`)                                                                               |
| ----------------------------------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| The `<head>`                                          | `head.html`              |                                                                                                           | `head/head.ts` (inlined, runs before first paint), `page/seo.ts`                                       |
| The nav bar and its menus                             | `nav.html`               | `parts/nav.css`, `parts/nav-search.css`, `parts/nav-menus.css`, `parts/nav-phone-menu.css`                | `page/nav/` (`nav.ts`: `initNav`)                                                                      |
| The hero and its search fields                        | `hero.html`              | `parts/hero.css`, `parts/hero-search.css`                                                                 | `page/search-fields/` (`search-fields.ts`: `initSearchFields`; `load-search.ts`: `loadSearchWhenIdle`) |
| The listing's card: its bar, the crumbs and the table | `listing.html`           | `parts/listing-card.css`, `parts/listing-crumbs.css`, `parts/listing-table.css`, `parts/listing-grid.css` | `page/listing/` (`listing.ts`: `initListing`): `toolbar.ts`, `crumbs/`, `table/`                       |
| The home page (the listing at `/`)                    |                          | `pages/home.css`                                                                                          | `page/listing/home/`                                                                                   |
| The search results (in `listing.html`)                |                          | `search.css` (the search adds it)                                                                         | `search/` (a chunk of its own) and `worker/` (its worker)                                              |
| The footer                                            | `footer.html`            | `parts/footer.css`                                                                                        |                                                                                                        |
| The whole page                                        | `index.html` (the frame) | `page.css` (imports only), `base/`, `components/`, `states/reveal.css`                                    | `page/page.ts`, `page/startup/`, `page/ads.ts`, `shared/`                                              |

`index.html` is the frame: the `<html>`, `<head>` and `<body>` tags, the entries (the boot
script, the stylesheet and the page code) and one `<!-- include: src/html/<part>.html -->` per
part. The build puts each partial where its include is (`tooling/vite/html-includes.ts`), before
anything else reads the HTML, so a partial is handled as if it were written in `index.html`.
fancyindex writes the path and the table where `<h1>{{index}}</h1>` is, in `listing.html`; the
build cuts the page there into `nginx-before.html` and `nginx-after.html`. The HTML is laid out by
hand, one element per line with a comment over each part; the build drops the comments and the
line breaks between tags.

### Styles

`styles/page.css` imports every other file in cascade order, a folder at a time, and holds no
rules of its own. Its comment says what each folder is for:

| Folder        | What it holds                                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `base/`       | The colours, sizes and fonts (`tokens.css`); the page-wide rules, the `.container` column and the shared keyframes (`base.css`).     |
| `components/` | What more than one part uses: the buttons (`buttons.css`), the dropdown panel (`dropdown.css`) and the game icons (`game-icon.css`). |
| `parts/`      | One file per part of the page, top to bottom, named after the part (`nav-*`, `hero-*`, `listing-*`, `footer`).                       |
| `pages/`      | What one kind of page changes: the home page (`home.css`).                                                                           |
| `states/`     | What a state of the whole page changes: the raw parts stay hidden until the page code has made them (`reveal.css`).                  |
| `search.css`  | The search's own styles, which the search chunk adds when it loads (imported with `?inline`).                                        |

Every file holds its rules in this order: the base rules, then light mode, phones (up to 860px
wide), short landscape screens and touch screens. The stylesheet styles the raw fancyindex table,
so the page looks right before the code runs. There are no cascade layers (`@layer`), which Safari
15.0 to 15.3 lack.

### Scripts

`scripts/` has one folder per program, each built on its own, and `shared/`:

| Folder    | The program                                                                                                                                                                                                                                                                                                                                                                                                                        | Imports from outside its folder                                                                                       |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `head/`   | The boot script, inlined into the `<head>`: theme, page kind and the iPhone Safari layout as `<html>` classes, so nothing flashes.                                                                                                                                                                                                                                                                                                 | `shared/`                                                                                                             |
| `page/`   | The page code, inlined at the end of the page. `page.ts` calls one init function per part (`initNav`, `initListing`, `initSearchFields`), in the order its comment lists. `startup/` is the fallback and the reveal, `seo.ts` each folder's title, description and canonical URL, `ads.ts` the ad script.                                                                                                                          | `shared/`; from `search/`, only `search.ts` (the `import()`) and `search-context.ts` (what the page hands the search) |
| `search/` | The search, `r/search.<hash>.js`, `import()`ed by `page/search-fields/load-search.ts`. `search.ts` is the chunk's entry and lists its modules.                                                                                                                                                                                                                                                                                     | `shared/`; from `worker/`, only `worker.ts?worker` and `protocol.ts` (the messages' types)                            |
| `worker/` | The search's web worker, `r/worker.<hash>.js`: it downloads `/<patch>/cdragon/files.exported.txt` once, keeps the index in IndexedDB (`store.ts`, ETag-revalidated) and answers queries off the main thread. `search-index/` builds, stores and queries the index.                                                                                                                                                                 | `shared/`                                                                                                             |
| `shared/` | Helpers every program can use: finding elements (`dom.ts`), text (`text.ts`), the localStorage cache (`cache.ts`), `/json/` requests (`net.ts`), where the page is (`page.ts`), sizes and dates (`format.ts`), the patch order (`patches.ts`), what latest and pbe point at (`versions.ts`), the row icons (`icons.ts`), and the globals the DOM types lack (`globals.d.ts`). The search bundles its own copy of the ones it uses. | nothing                                                                                                               |

Inside `page/`, the parts `nav/`, `search-fields/` and `listing/` never import from each other:
what two of them need goes to `shared/`, or is passed through `page.ts`. `npm run lint` enforces
these rules (`noRestrictedImports` in `biome.json`), and fails on barrel files (a module that only
re-exports others; the search's entry is the one exception).

Each init function's module starts with a comment that lists, in order, what it sets up and in
which file. Modules only declare things at their top level, so that order is the order things
happen in.

### The rest

| File             | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `assets/`        | Images: the logo, touch icon and link preview (`brand/`), the game icons (`games/`) and the hero and home-card art (`art/`). In the HTML and the CSS, refer to one as `/assets/<folder>/<name>`. The build swaps in the hashed URL it is deployed under, `/.theme/r/<name>.<hash>.<ext>` (without the folder, so every file name must be unique). Only referenced files are emitted.                                                             |
| `vite.config.ts` | The build. Vite builds `index.html` (the page code, the search chunk, the worker and the assets) and minifies the code with terser and the CSS with esbuild (which, unlike Lightning CSS, keeps declarations in their order).                                                                                                                                                                                                                    |
| `tooling/`       | The build's own code. The Vite plugins in `tooling/vite/` put the partials in (`html-includes.ts`), inline the boot script, the CSS and the page code (`inline-script.ts`, `nginx-pages.ts`), cut the page at the listing slot and check the result, and make `npm run dev` serve listings (`fancyindex-dev.ts`, `fancyindex.ts`). `size.ts` prints the size report after `npm run build`.                                                       |
| `tsconfig.json`  | Type checking (`npm run typecheck`), which the build skips: Vite only strips the types. Each `tsconfig.json` checks the folder it is in, and the nearest one wins, so an editor picks the right one too. This one holds the shared options and checks the Vite config and `tooling/` under Node; `src/scripts/tsconfig.json` checks the page code against the DOM, and `src/scripts/worker/tsconfig.json` the worker against a worker's globals. |
| `biome.json`     | Formatting and lint rules (`npm run lint`; `npm run lint:fix` formats), with the import rules above. The TypeScript and the CSS are formatted at 100 columns; import sorting is off. `dist/`, `assets/` and the HTML are left alone.                                                                                                                                                                                                             |

What gets stored in the browser:

- **localStorage:** theme (`t`), patch list, `latest`/`pbe` versions (1 h), the games menu's LoL line (`gv`), search display options (`sv` path view, `sn` result cap).
- **sessionStorage:** list/grid choice per folder (`v:<path>`), whether the hero has been seen this session (`hi`), and the iPhone keyboard gap per window width (`navg<width>`, `page/nav/iphone-keyboard-fix.ts`).
- **IndexedDB `raw-search`:** search indexes.

## Class names

Classes follow [BEM](https://getbem.com/naming/): a block (`result-list`), its elements
(`result-list__row`) and its modifiers (`result-list--error`), always next to the base class
(`class="file-icon file-icon--folder"`).

- **States** the scripts switch on and off are `is-*` / `has-*` (`is-ready`, `is-dark-theme`,
  `is-phone-menu-open`, `has-mini-search`). The ones on `<html>` are set before first paint by
  `scripts/head/head.ts`.
- **Blocks without a class of their own:** the nav bar (`#nav`, elements `site-nav__*`), the
  crumbs (`#listing-card h1`, `crumbs__*`) and the phone menu (`#phone-menu`, `phone-menu__*`).
- **Fixed by others, never renamed:** the table fancyindex writes (`#list`, its `link`, `size`
  and `date` cells, the `?C=&O=` sort links). Ids are what the scripts look elements up by.

## How it runs

Paths below are under `src/scripts/` unless they start with `styles/`.

### A page load, in order

1. **nginx sends `nginx-before.html`**, the page up to the listing's `<h1>`. Its `<head>` holds
   the whole stylesheet (`styles/page.css` and every file it imports) and `head/head.ts`, which
   runs before first paint and sets the `<html>` classes `is-dark-theme` (from `localStorage.t`),
   `is-mac`, `is-home-page`, `is-hero-seen` (from `sessionStorage.hi`) and `is-iphone-safari`,
   so nothing flashes. Then come the nav, the hero and the search fields.
2. **fancyindex writes the folder's table** (`#list`), styled at once by
   `styles/parts/listing-table.css`; `styles/states/reveal.css` keeps the raw parts hidden until
   step 3 is done.
3. **nginx sends `nginx-after.html`**: the footer and the page code, `page/page.ts`, which calls,
   in this order:
   - `page/startup/ready-fallback.ts`: a timer that shows the listing even if the code below
     fails;
   - `initNav` (`page/nav/nav.ts`): the looks as the page scrolls, the iPhone Safari fix, the
     phone menu, the dropdowns, the theme button and the games menu's LoL versions;
   - `initListing` (`page/listing/listing.ts`): the bar, the crumbs with the version pill and the
     patch switcher, then, on a page with a table, the headers, the rows, the home page, the
     order, the names, the icons and dates, the view, the rows near the screen, the filter and
     the sort;
   - `initSearchFields` (`page/search-fields/search-fields.ts`): what the search will be handed
     (`search/search-context.ts`) and its scope in the fields and pills (`show-scope.ts`);
   - `page/startup/reveal.ts`, which adds `is-ready`: the listing shows;
   - `loadSearchWhenIdle` (`page/search-fields/load-search.ts`), `page/seo.ts`, `page/ads.ts`.
4. **The search**: once the browser is idle, or on the first hover or focus of a search field,
   `load-search.ts` imports `search/search.ts` (`r/search.<hash>.js`). `search/init.ts` adds
   `styles/search.css`, finds the elements, copies the option pills into the nav's panel, wires
   the fields and keys, and restores a search from the history entry when you come back to the
   page.
5. **The worker**: on the first focus of a search field (or a restored search),
   `search/worker-client.ts` starts `r/worker.<hash>.js` and sends `{type: 'load', patch}`, so
   the index is ready before you type.

### Typing a search, to results on screen

1. **Input** (`search/init.ts`): a key in `#hero-search-input` or `#nav-search-input` copies the
   text to the other field and calls `scheduleSearch()` in `search/worker-client.ts`.
2. **Wait** (`worker-client.ts`): it keeps the query in the history entry (`q`, `p`, `s`, `rx`).
   An empty field clears the search (`search/status.ts`, `clearSearch()`); the same query as last
   time does nothing; anything else is sent after 120 ms (300 ms for a regular expression).
3. **Send**: the query gets the next `state.queryId` (`search/search-state.ts`) and goes to the
   worker as `{type: 'query', id, patch, query, scope, regex, limit}` (`worker/protocol.ts`);
   `status.ts` (`updateStatus()`) starts the progress bar.
4. **The worker** (`worker/worker.ts`) keeps only the newest query and runs it on the next tick,
   so a burst of keys costs one search. A patch's index comes from memory, else IndexedDB
   (`worker/store.ts`), else a download of `/<patch>/cdragon/files.exported.txt`, built while it
   streams in (`worker/search-index/build.ts`). Meanwhile it sends `progress` (`receivedBytes`,
   `totalBytes`) and `status` (`build`, `ready` or `error`), which `worker-client.ts` shows as the
   bar and its "12 / 40 MB" or "Indexing…" text.
5. **The answer**: `worker/search-index/path-query.ts` matches the paths, and the worker replies
   with `{type: 'result', id, total, paths, pathCount, durationMs, capped?, error?}`, every path
   in one `\n`-joined string.
6. **On the page**: `worker-client.ts` drops any answer that is not for the newest `id`; then
   `search/results.ts` (`showAnswer()`) has `search/results-head.ts` slide the results card in
   over the listing with the count and the Display menu (or "nothing found", or the error), and
   `search/draw.ts` writes the rows as plain links, 12 ms of work at a time, in blocks of 100 rows
   grouped in sets of 20, so typing never freezes.
7. **Dressing the rows**: `search/observe.ts` watches the sets, then the blocks, then the rows; a
   row that stays on screen for 150 ms gets its icon, thumbnail and match highlights (the first
   screenful at once).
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

The header and footer inline `scripts/head/head.ts`, `styles/page.css` and `scripts/page/page.ts`.
Everything they load comes from `/.theme/r/` by absolute URL. The build fails if either page keeps
a `/src/` or `/assets/` URL, a placeholder, or a file it references that the build lacks.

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
