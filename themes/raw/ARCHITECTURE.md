# Raw theme: how it works

The parts of the page and their files, where new code goes, and what runs when. How to run, build
and deploy it is in the [README](README.md).

## 1. Where things live

`src/` holds six trees and nothing else: `pages/` (the pages), `parts/` (their markup), `styles/`
(the CSS), `scripts/` (the TypeScript), `assets/` (the images) and `i18n/` (the Chinese words). Each part of the page has a file
or folder of the same name in `parts/`, `styles/` and `scripts/`:

| Part                                                  | Markup (`src/`)                      | Styles (`src/styles/`)                                                                                    | Scripts (`src/scripts/`)                                                                               |
| ----------------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| The `<head>`                                          | `parts/head.html`                    |                                                                                                           | `head/head.ts` (inlined, runs before first paint), `page/seo.ts`                                       |
| The nav bar and its menus                             | `parts/nav.html`                     | `parts/nav.css`, `parts/nav-search.css`, `parts/nav-menus.css`, `parts/nav-phone-menu.css`                | `page/nav/` (`nav.ts`: `initNav`)                                                                      |
| The hero and its search fields                        | `parts/hero.html`                    | `parts/hero.css`, `parts/hero-search.css`                                                                 | `page/search-fields/` (`search-fields.ts`: `initSearchFields`; `load-search.ts`: `loadSearchWhenIdle`) |
| The listing's card: its bar, the crumbs and the table | `pages/_listing.html`                | `parts/listing-card.css`, `parts/listing-crumbs.css`, `parts/listing-table.css`, `parts/listing-grid.css` | `page/listing/` (`listing.ts`: `initListing`): `toolbar.ts`, `crumbs/`, `table/`                       |
| The home page (the listing at `/`)                    |                                      | `pages/home.css`                                                                                          | `page/listing/home/`                                                                                   |
| The search results (in `_listing.html`)               |                                      | `search.css` (the search adds it)                                                                         | `search/` (a chunk of its own) and `worker/` (its worker)                                              |
| The footer                                            | `parts/footer.html`                  | `parts/footer.css`                                                                                        |                                                                                                        |
| The status pages (404, 500)                           | `pages/_404.html`, `pages/_500.html` | `pages/status.css`                                                                                        | `page/status/` (`status.ts`: `initStatus`)                                                             |
| The whole page                                        | `pages/_layout.html`                 | `page.css` (imports only), `base/`, `components/`, `states/reveal.css`                                    | `page/page.ts`, `page/startup/`, `shared/`                                                             |

`src/pages/` follows the convention both themes share (`shared/tooling/pages.ts`): `_layout.html` is
the frame, with the `<html>`, `<head>` and `<body>` tags, the entries (the boot script, the
stylesheet and the page code), one `<!-- include: ../parts/<part>.html -->` per part and a
`<slot></slot>` where a page goes. `_listing.html` is the listing's card, `_404.html` and
`_500.html` the status pages (below). The build's one HTML entry is the layout with each part
written in where its include is (`tooling/vite/pages.ts`, before anything else reads the HTML); once
Vite has built it, `tooling/vite/nginx-pages.ts` puts each page into it. fancyindex writes the path
and the table where `<h1><!-- listing --></h1>` is; the build cuts the page there into
`nginx-before.html` and `nginx-after.html`. The HTML is laid out by hand, one element per line with
a comment over each part; the build drops the comments and the line breaks between tags.

### Status pages

nginx sends `404.html` for a missing address and `500.html` when raw fails to answer (502, 503
and 504 too), at the address that failed and with its status (the vhost's `error_page` lines:
[README.md](../../README.md#status-pages)). Each is a card in place of the listing, under the same
nav, hero and search, with no search metadata of its own beyond its `<head>`.
`page/status/status.ts` reads the address: the 404 names the path and points "Up one folder" at
the folder it was in, and both show the code the page came with, which the browser gives as the
navigation's `responseStatus` (Safari doesn't, so there the 500 always says 500). The search
covers the patch, as a missing path is not a folder. The dev server sends the status page for a
folder raw answers with a 404 or a 5xx (a missing file gets raw's own answer) and lists the pages'
own addresses when it starts.

### The Chinese edition

Every page is also built in Chinese, for the addresses under `/cn/`
([README.md](../../README.md#editions)). The pages and the scripts are written in English, once:

- **`src/i18n/zh-CN.json`** maps each English text to the Chinese one, for the markup and the scripts
  alike. A name that stays as it is maps to itself. The games' names come from `shared/games/`.
- **In the markup**, `tooling/vite/chinese.ts` swaps every text, tooltip and label for its Chinese one
  and puts the links under `/cn/`. A sentence with markup in it, or a link only one edition has,
  is written for each: `%global%…%/global%` and `%cn%…%/cn%`.
- **In the scripts**, a text for the reader goes through `t()`: `t("Search in {0}", folder)`
  (`shared/edition.ts`). The Chinese pages carry the words it needs; the global ones carry none.
- **A link to a page of raw** set by a script starts with `base` (`/cn` or nothing). `pagePath` and
  `pathSegments` (`shared/page.ts`) never have it. Files, `/json/` and `/t/` are the same for both.

`npm run build` lists every text without a Chinese one; the page then shows it in English.

### Styles

`styles/page.css` imports every other file in cascade order, a folder at a time, and holds no
rules of its own. Its comment says what each folder is for:

| Folder        | What it holds                                                                                                                                                                                                                                |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `base/`       | Raw's own tokens (`tokens.css`; the colours, shadows and fonts both themes use are in `../../shared/styles/tokens.css`, which `page.css` imports first); the page-wide rules, the `.container` column and the shared keyframes (`base.css`). |
| `components/` | What more than one part uses: the buttons (`buttons.css`), the dropdown panel (`dropdown.css`) and the game icons (`game-icon.css`).                                                                                                         |
| `parts/`      | One file per part of the page, top to bottom, named after the part (`nav-*`, `hero-*`, `listing-*`, `footer`).                                                                                                                               |
| `pages/`      | What one kind of page changes: the home page (`home.css`) and the status pages (`status.css`).                                                                                                                                               |
| `states/`     | What a state of the whole page changes: the raw parts stay hidden until the page code has made them (`reveal.css`).                                                                                                                          |
| `search.css`  | The search's own styles, which the search chunk adds when it loads (imported with `?inline`).                                                                                                                                                |

Every file holds its rules in this order: the base rules, then light mode, phones (up to 860px
wide), short landscape screens and touch screens. The stylesheet styles the raw fancyindex table,
so the page looks right before the code runs. There are no cascade layers (`@layer`), which Safari
15.0 to 15.3 lack.

### Scripts

`scripts/` has one folder per program, each built on its own, and `shared/`:

| Folder    | The program                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Imports from outside its folder                                                                                       |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `head/`   | The boot script, inlined into the `<head>`: theme, page kind and the iPhone Safari layout as `<html>` classes, so nothing flashes.                                                                                                                                                                                                                                                                                                                                           | `shared/`                                                                                                             |
| `page/`   | The page code, inlined at the end of the page. `page.ts` calls one init function per part (`initNav`, `initListing`, `initSearchFields`), in the order its comment lists. `startup/` is the fallback and the reveal, `seo.ts` each folder's title, description and canonical URL.                                                                                                                                                                                            | `shared/`; from `search/`, only `search.ts` (the `import()`) and `search-context.ts` (what the page hands the search) |
| `search/` | The search, `r/search.<hash>.js`, `import()`ed by `page/search-fields/load-search.ts`. `search.ts` is the chunk's entry and lists its modules.                                                                                                                                                                                                                                                                                                                               | `shared/`; from `worker/`, only `worker.ts?worker` and `protocol.ts` (the messages' types)                            |
| `worker/` | The search's web worker, `r/worker.<hash>.js`: it downloads `/<patch>/cdragon/files.exported.txt` once, keeps the index in IndexedDB (`store.ts`, ETag-revalidated) and answers queries off the main thread. `search-index/` builds, stores and queries the index.                                                                                                                                                                                                           | `shared/`                                                                                                             |
| `shared/` | Helpers every program can use: finding elements (`dom.ts`), text (`text.ts`), the localStorage cache (`cache.ts`), `/json/` requests (`net.ts`), where the page is (`page.ts`), sizes and dates (`format.ts`), the edition and its texts (`edition.ts`), the patch order (`patches.ts`), what latest and pbe point at (`versions.ts`), the row icons (`icons.ts`), and the globals the DOM types lack (`globals.d.ts`). The search bundles its own copy of the ones it uses. | nothing                                                                                                               |

Inside `page/`, the parts `nav/`, `search-fields/` and `listing/` never import from each other:
what two of them need goes to `shared/`, or is passed through `page.ts`. `npm run lint` enforces
these rules (`noRestrictedImports` in `biome.json`), and fails on barrel files (a module that only
re-exports others; the search's entry is the one exception).

Each init function's module starts with a comment that lists, in order, what it sets up and in
which file. Modules only declare things at their top level, so that order is the order things
happen in.

### The rest

| File             | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/assets/`    | Images: the logo mask and link preview (`brand/`) and the hero and home-card art (`art/`); the game badges are in `../../shared/games/` and the logos and touch icon in `../../shared/brand/`, which the HTML names as `/shared/<path>` (`tooling/vite/shared-files.ts`). In the HTML and the CSS, refer to one here as `/src/assets/<folder>/<name>`. The build swaps in the hashed URL it is deployed under, `/.theme/r/<name>.<hash>.<ext>` (without the folder, so every file name must be unique). Only referenced files are emitted.                                                                                                          |
| `vite.config.ts` | The build. Vite builds `src/pages/_listing.html` (the page code, the search chunk, the worker and the assets) and minifies the code with terser and the CSS with esbuild (which, unlike Lightning CSS, keeps declarations in their order).                                                                                                                                                                                                                                                                                                                                                                                                          |
| `tooling/`       | The build's own code. The Vite plugins in `tooling/vite/` put the page in its layout and the partials in (`pages.ts`, with `shared/tooling/pages.ts`), write in the lists of games (`games.ts`, from `shared/games/`), resolve the `/shared/` URLs (`shared-files.ts`), inline the boot script, the CSS and the page code (`inline-script.ts`, `nginx-pages.ts`), cut the page at the listing slot and check the result, and make `npm run dev` serve listings (`fancyindex-dev.ts`, `fancyindex.ts`), and make each page's Chinese edition (`chinese.ts`). `size.ts` prints the size report after `npm run build` (with `shared/tooling/size.ts`). |
| `tsconfig.json`  | Type checking (`npm run typecheck`), which the build skips: Vite only strips the types. Each `tsconfig.json` checks the folder it is in, and the nearest one wins, so an editor picks the right one too. This one holds the shared options and checks the Vite config and `tooling/` under Node; `src/scripts/tsconfig.json` checks the page code against the DOM, and `src/scripts/worker/tsconfig.json` the worker against a worker's globals.                                                                                                                                                                                                    |
| `biome.json`     | Formatting and lint rules (`npm run lint`; `npm run lint:fix` formats), with the import rules above. The TypeScript and the CSS are formatted at 100 columns; import sorting is off. `dist/` and the HTML are left alone.                                                                                                                                                                                                                                                                                                                                                                                                                           |

What gets stored in the browser:

- **localStorage:** theme (`t`), patch list, `latest`/`pbe` versions (1 h), search display options (`sv` path view, `sn` result cap).
- **sessionStorage:** list/grid choice per folder (`v:<path>`), whether the hero has been seen this session (`hi`), and the iPhone keyboard gap per window width (`navg<width>`, `page/nav/iphone-keyboard-fix.ts`).
- **IndexedDB `raw-search`:** search indexes.

## 2. Where new code goes

- **`src/` holds `pages/`, `parts/`, `styles/`, `scripts/`, `assets/` and `i18n/` and nothing else.**
  No file goes in the root of `src/`, and none of the six trees mixes in another kind of file.
- **A part of the page has the same name in all three trees.** The nav is `parts/nav.html`,
  `styles/parts/nav*.css` and `scripts/page/nav/`. A new part gets a partial in `parts/` (with an
  include in `pages/_layout.html` or `pages/_listing.html`), a file in `styles/parts/` (imported from `styles/page.css`, in page
  order) and, if it has code, a folder in `scripts/page/` with one init function that
  `page/page.ts` calls.
- **A rule goes in the file of the part it styles.** A style more than one part uses goes in
  `styles/components/`; what one kind of page changes in `styles/pages/`; what a state of the
  whole page changes in `styles/states/`. `styles/page.css` only imports.
- **The order within a CSS file:** the base rules, then light mode, phones (up to 860px wide),
  short landscape screens and touch screens.
- **Don't add cascade layers (`@layer`).** Safari 15.0 to 15.3 lack them, and the order of the
  imports in `page.css` is the cascade.

## 3. Imports between scripts

`scripts/` has one folder per program: `head/`, `page/`, `search/` and `worker/`, plus
`shared/`. `npm run lint` fails on an import that breaks these rules:

- **A program imports from its own folder and from `shared/`, and nowhere else.** `shared/`
  imports from nothing outside itself.
- **The only crossings:** `page/` imports `search/search.ts` (with `import()`, so the search stays
  a chunk of its own) and `search/search-context.ts` (what the page hands the search); `search/`
  imports `worker/worker.ts?worker` and `worker/protocol.ts` (the messages' types).
- **The parts in `page/` (`nav/`, `search-fields/`, `listing/`) don't import from each other.**
  What two of them need goes in `shared/`, or `page/page.ts` passes it from one init function to
  the next.
- **No barrel files**, modules that only re-export others: import from the file that declares the
  thing. The search's entry, `search/search.ts`, is the one exception.
- **No `util`, `utils`, `constants` or `state` file without a prefix** that says whose it
  is (`listing-state.ts`). A constant lives next to the code that uses it.
- **Each module owns its variables.** A module-level `let` is never exported. Other files read it
  through a function (`currentPatch()`, `folderRows()`) and change it by calling one
  (`setPatch()`, `keepOnlyRows()`), so only the file that declares a variable writes it. There
  is no shared bag of state that several files write to.

## 4. Class names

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

## 5. How it runs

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
   - `loadSearchWhenIdle` (`page/search-fields/load-search.ts`), `page/theme-color.ts` (the
     `theme-color` tags), then on a listing `page/seo.ts`.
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
   An empty field clears the search (`clearSearch()`, in the same file); the same query as last
   time does nothing; anything else is sent after 120 ms (300 ms for a regular expression).
3. **Send**: the query gets the next query id (`worker-client.ts`) and goes to the
   worker as `{type: 'query', id, patch, query, scope, regex, limit}` (`worker/protocol.ts`);
   `status.ts` (`updateStatus()`) starts the progress bar.
4. **The worker** (`worker/worker.ts`) keeps only the newest query and runs it on the next tick,
   so a burst of keys costs one search. A patch's index comes from memory, else IndexedDB
   (`worker/store.ts`), else a download of `/<patch>/cdragon/files.exported.txt`, built while it
   streams in (`worker/search-index/build.ts`). Meanwhile it sends `progress` (`receivedBytes`,
   `totalBytes`) and `status` (`build`, `ready` or `error`), which `worker-client.ts` hands to
   `status.ts` for the bar and its "12 / 40 MB" or "Indexing…" text.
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

## 6. Reading and writing a file

The same rules as explore, with the same numbers; the studies and guides behind each are listed in
[explore's ARCHITECTURE.md](../explore/ARCHITECTURE.md#6-reading-and-writing-a-file). "Checked"
means `npm run lint` fails on it (`tooling/check-structure.ts` at the repo root, shared with
explore; it also fails on an import cycle).

**Names and parameters**

- R1: a name that lies about the type or role is a bug. Fix wrong names before short ones.
- R2: name length follows scope: `i` or `e` in a few lines, full words for anything module-level
  or exported.
- R3: at most three positional parameters; more become one object with named fields.

**Functions**

- R4: a long function reads like a table of contents: it calls named steps, and the steps sit
  below it in the same file. No tiny files for them.
- R5: no `a && doThing()` or `a || doThing()` as a statement; write `if`. Checked.
- R6: braces on every `if`, `for` and `while` (Biome `useBlockStatements`).
- R7: no `++` or `--` inside another expression. Checked.
- R8: no implicit coercion (`!!x`, `x == y`); write the comparison.
- R9: outside hot code, `for…of`, array methods and named predicates instead of index loops. Hot
  code (`src/scripts/worker/search-index/`, the drawing loops in `search/draw.ts`) keeps index
  loops and may reuse its locals, with a comment on why.
- R10: a complex condition gets a name (`const isPlainSlash = …`). Avoid double negatives.
- R11: no nested ternaries: `if`/`else`, or a lookup table (Biome `noNestedTernary`).
- R12: numbers get a name. Hash and bit-mixing constants stay literal.
- R13: each mutable variable has one owner: a module `let` is written only in its own file, other
  files call its functions. No `export let`. Checked.
- R14: flags are named fields, not bits; hot code may keep bits behind named helpers and a layout
  comment.
- R15: a comment says why. A comment that says what the code does becomes a function name.
- R16–R18: cognitive complexity is a list to work down (Biome warns above 25), line counts and
  nesting depth are not goals, and a formatter-only change is not readability work.

**Spacing and order**

- R19: inside a function, one blank line where the step changes; never two in a row. Checked: a
  body of 20 lines or more with no blank line fails.
- R20: a function that needs three or more paragraphs, or a heading comment over each, becomes a
  table of contents (R4).
- R21: keep together what belongs together: related `let`s as one group, a value declared just
  before its first use, a guard and its `return` with no blank line between.
- R22: one blank line between top-level declarations when either spans more than one line.
  Checked.
- R23: stepdown order: the exported entry first, its helpers below it in the order it calls them,
  as `function` declarations.
- R24: order by meaning, never by date added: a new helper goes under its first caller.
- R25: before wrapping a long condition or chain, pull out named consts; otherwise accept Biome's
  wrapping.

**Before you send a change**: could someone new find the code for this change from its name
alone; is each long function a table of contents; do `npm run typecheck` and `npm run lint` pass?
