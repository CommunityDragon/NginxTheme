# Explore theme: how it works

Where things live, where new code goes, what may import what, how classes are named, and what runs
when. How to run, build and deploy it is in the [README](README.md). The extension system has a
guide of its own: [src/extensions/README.md](src/extensions/README.md).

Everything is client-side. nginx and the server need no changes.

## Start here

**Follow the code from the page.** Every step below is a path you can open, then Ctrl-click on:

1. `src/pages/_layout.html` names the two scripts: `src/boot/boot.ts` (inlined in `<head>`, runs
   before the first paint) and `src/core/main.ts` (the one module script).
2. `src/core/main.ts` wires core's small concerns, then calls `start()` in `src/core/ext/host.ts`.
3. The host knows every extension from `virtual:cd-extensions`, which the build compiles from each
   folder's `src/extensions/<id>/manifest.ts`, and loads an extension's `index.tsx` when it starts.
4. An extension's `index.tsx` default-exports `defineExtension((ext) => ...)`, its setup: it gets
   `ext` and returns what it puts in the page. What it shows at an address of its own is
   `export const page = definePage((ext) => ...)`, which `src/core/router.ts` opens.

**Eleven words to know.** Everything else is ordinary TypeScript and Preact.

| Word                    | What it is                                                                                                           | Where                                                          |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| boot script             | the code that runs before the first paint: classes on `<html>`, `window.CD`, the listing's rows                      | `src/boot/boot.ts`                                             |
| `window.CD`             | what the boot script found out (page type, game, language) and its helpers (`CD.t`, ...)                             | `src/boot/cd.ts`, typed in `types.d.ts`                        |
| core                    | the one module script on every page: the boot wiring, the host and every compiled manifest; no extension code        | `src/core/main.ts`                                             |
| extension               | a feature in a folder of its own, loaded only when needed and switchable off in Settings                             | `src/extensions/<id>/`                                         |
| manifest                | an extension's data: what it contributes (pages, places, triggers, commands) and, if that doesn't say, its start     | `src/extensions/<id>/manifest.ts`, typed in `src/api/types.ts` |
| `ext`                   | what an extension's setup gets: `CD`, `route`, `t`, `toast`, `on`, `use`, `run`, `page`, `signal`, ...               | `src/api/types.ts`; built in `src/core/ext/ext.ts`             |
| place                   | a named spot core's markup keeps for extensions (`side`, `view`, `overlay`, ...); a setup returns what goes there    | `src/core/ext/tables.ts`, `src/core/ext/places.ts`             |
| page of an extension    | what it shows in a sheet over the page one is on, with an address of its own: `/lol/#/champions/ahri`                | `contributes.routes`; `src/core/router.ts`, `src/core/tear.ts` |
| view                    | the same page by its name in the address that the extension reads, `?view=numbers&champion=ahri`                     | `src/lib/page-address.ts`, `src/lib/route-address.ts`          |
| trigger                 | a named element of core's markup (`search.button`, `list.sort`, ...) whose press, hover or focus starts an extension | `src/core/ext/tables.ts`                                       |
| events, hooks, services | the names that join extensions which never import each other (`cd:sel`, `nav:open`, `LIST_ROWS`, ...)                | `src/lib/events.ts`                                            |

**How an extension starts.** The build compiles each manifest into the conditions that start it
(`src/core/ext/compile.ts`): its triggers, then its own `start`, or else the places
it fills. The host checks them: a page state at once, a trigger's press, hover or focus when
it happens, idle when the browser is idle. When one holds, the host fetches the extension's chunk
and the runtime chunk together, and the runtime calls the setup with its `ext`. A hook in `start.on`
is the runtime's (`src/core/ext/hooks.ts`): the first `emit` of it starts the extension, and
`ext.use` of a service starts its providers. `prefetch` conditions only fetch. A page of an extension is apart
from this: the router runs its code each time it opens. Details:
[A page load, in order](#a-page-load-in-order) and the [extension guide](src/extensions/README.md).

**Rules that keep it navigable.** Each file is named after what it exports. Imports go one way
([Imports](#3-imports)) and the build fails on a circle. A module's `let` is written only in that
file; other files call its functions. Extensions talk through `src/lib/events.ts`, never by
importing each other. How to write a function and space it:
[Reading and writing a file](#6-reading-and-writing-a-file).

## 1. Where things live

`src/` and `tooling/` hold everything. Paths below are under `themes/explore/`.

### `src/`

| Folder                 | What it holds                                                                                                                                                                                                                                                                                                                |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/pages/`           | the pages: `_layout.html` (the frame), `_listing.html`, `index.html` (home), `_404.html`, `_500.html`                                                                                                                                                                                                                        |
| `src/parts/`           | what the pages include: `sprite.svg`, `err.html` and `nf.html` (the status pages' cards), `status-style.html`                                                                                                                                                                                                                |
| `src/boot/`            | the boot script, inlined in `<head>`. `boot.ts` lists its modules; `i18n.ts` is the body of each language's dictionary script, not a boot module                                                                                                                                                                             |
| `src/core/`            | the one module script every page loads (`main.ts`) and its concerns: `nav`, `edge`, `theme`, `popover`, `filter`, `toast`, `route`, `i18n`, the pages of extensions (`router`, `tear`) and the title and metadata (`seo`)                                                                                                    |
| `src/core/ext/`        | the extension host and runtime ([Extensions](#extensions-and-the-build))                                                                                                                                                                                                                                                     |
| `src/extensions/<id>/` | one folder per extension. The build finds them by folder                                                                                                                                                                                                                                                                     |
| `src/embed/`           | the page in a frame on somebody else's page (`?view=model&embed=1`), a bundle of its own without core ([Embedded views](#embedded-views-srcembed))                                                                                                                                                                           |
| `src/components/`      | components two or more extensions use, one `<Name>.tsx` each: `EmbedChip`, `Icon`, `JsonBlock`, `SkinStrip`, `ThingChanges`, `ToggleSwitch`, `ViewError`, `ViewFrame`, `ViewLoading`                                                                                                                                         |
| `src/lib/`             | pure helpers with no UI state: `rows`, `fit`, `html`, `lists`, `dict`, `localized`, `game-data`, `fragment`, `clipboard`, `idle`, `scroll`, `store`, ... `lib/scene/`, `lib/character/`, `lib/viewer/`, `lib/effects/` and `lib/snapshot/` (what the 3D viewers share), `lib/search/` (the search engine) and `lib/changes/` |
| `src/workers/<name>/`  | the workers, a folder each: `search`, `compare`, `tftplan`, `tiles` (3D maps), `things`, `light-model` (3D models), `lists` and `definitions` (League's models). `protocol.ts` holds the messages each takes and sends. `workers/tsconfig.json` checks them                                                                  |
| `src/styles/`          | the core stylesheet: `main.css` imports the partials (base, nav, hero, home, layout, notice, crumbs, listing, footer, responsive, theme, mobile, toggles) and the sheets several extensions share (`tool-views.css`, `game-views.css`, `model-views.css`, `toggle-switch.css`)                                               |
| `src/i18n/`            | `locales/<tag>.json` and `lang.css` (per-language typography)                                                                                                                                                                                                                                                                |
| `src/assets/img/`      | the images; the build hashes them                                                                                                                                                                                                                                                                                            |
| `src/types.d.ts`       | the `window.CD` type (`CDGlobal`) and the virtual modules' types                                                                                                                                                                                                                                                             |

Two that the names don't give away: the home's next-patch block is part of `land` (class `np`,
styles in `extensions/land/home.css`), and `patch` is the crumb's patch picker.

The files in `src/core/ext/`:

| File            | What it does                                                                                                                                          |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `compile.ts`    | compiles a manifest into an `Entry`: its start and prefetch conditions, its places' order. The build and the runtime both use it                      |
| `tables.ts`     | the places and the triggers: the parts of core's markup an extension may use, by name                                                                 |
| `conditions.ts` | a compiled condition's fields, and `match()`: whether the page state it asks for holds                                                                |
| `host.ts`       | the host, in core: watches the triggers, binds the keys, loads an extension's chunk                                                                   |
| `lazy-dict.ts`  | fetches the lazy dictionary before an extension starts                                                                                                |
| `runtime.ts`    | the runtime chunk, loaded with the first extension: calls each setup and puts its contributions in the page; takes run-time extensions (`window.CDE`) |
| `ext.ts`        | builds an extension's `ext`                                                                                                                           |
| `places.ts`     | `ext.page`: renders into places, and undoes it all when the extension turns off                                                                       |
| `hooks.ts`      | `ext.emit`, `ext.on`, `ext.provide`, `ext.use`                                                                                                        |
| `registry.ts`   | the runtime's state: the running extensions, who owns each command, the on/off switches                                                               |
| `words.ts`      | loads the game-data views' strings before their first render                                                                                          |

The API itself is `src/api/`: `types.ts` (every type an extension sees) and `index.ts` (what an
extension imports: `defineExtension`, `t`, `tn`, the shared services and hooks).

### An extension's folder

```
src/extensions/<id>/
  manifest.ts         data: what it contributes and, when that doesn't say, when it starts
  index.tsx           the code, a lazy chunk (index.ts without JSX); default-exports its setup,
                      defineExtension((ext) => ...)
  <id>.css            optional; imported by index, so it ships with the chunk
  components/<Name>.tsx  optional; one component per file, named after it
  state/<name>.ts     optional; state, parsing, fetching, signals
  i18n/<tag>.json     optional; for extensions with a lot of text
```

A game is not a folder here but one of `shared/games/` (at the repo root). The build lists it as an
extension with no code ([guide](src/extensions/README.md#games)).

### `tooling/`

| Path                       | What it holds                                                                                                                                                           |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tooling/plugin/`          | the Vite plugin: `index.ts` composes `pages`, `boot`, `i18n`, `assets`, `virtual`, `css` and `common`                                                                   |
| `tooling/extensions/`      | the extension tables (`manifests.ts`, checked by `manifest-check.ts`) and the game tables (`games.ts`, `game-css.ts`, `game-boot.ts`, `game-modules.ts`, `literals.ts`) |
| `tooling/i18n/`            | the passes of `i18n-check.ts`: `compare-locales.ts`, `scan-shell.ts`, `scan-source.ts`, `source-text.ts`                                                                |
| `tooling/imports.ts`       | the layer rules ([Imports](#3-imports))                                                                                                                                 |
| `tooling/check-names.ts`   | fails on a cryptic name (the rule is in [section 2](#2-where-new-code-goes))                                                                                            |
| `tooling/dev.ts`           | the dev server                                                                                                                                                          |
| `tooling/size.ts`          | the size report                                                                                                                                                         |
| `tooling/i18n-check.ts`    | the translation check                                                                                                                                                   |
| `tooling/model/`           | the 3D viewer's tests, and the check against Riot's own files ([The 3D viewer](#the-3d-viewer-model))                                                                   |
| `tooling/snapshot/`        | the tests of the pictures one can take along                                                                                                                            |
| `tooling/models/`          | the tests of the games' models: reading a `.glb`, names, colours, addresses ([The 3D models of the other games](#the-3d-models-of-the-other-games-models))              |
| `tooling/map/`             | the map viewer's tests ([The map viewer](#the-map-viewer-map))                                                                                                          |
| `tooling/embed/`           | the tests of the addresses and the line of HTML of an embedded view ([Embedded views](#embedded-views-srcembed))                                                        |
| `tooling/store/`           | the tests of what the page accepts from an added extension                                                                                                              |
| `tooling/loading/`         | the tests of `fetchWatched`                                                                                                                                             |
| `tooling/local-tiles.ts`   | tiles of maps and light models from a folder, for the dev server ([Map tiles](#map-tiles))                                                                              |
| `tooling/toaster/`         | measures a map page on the weakest machine: `npm run toaster` ([Map tiles](#map-tiles))                                                                                 |
| `tooling/toaster/model.ts` | the same for a page with a model ([Light models](#light-models), [On a weak machine](#on-a-weak-machine))                                                               |
| `tooling/drill/`           | opens every page with things in it that no game has yet: `npm run drill` ([The fire drill](#the-fire-drill))                                                            |
| `tooling/tiles.sh`         | makes the home tiles' images                                                                                                                                            |

### The pages

nginx (fancyindex) writes every directory page in three parts:

```
/.theme/nginx-before.html   <head>, nav, hero, notice, sidebar, pathbar, toolbar ... ends with <h1 id=path>
fancyindex output           /lol/latest/foo/</h1><table id="list"> ... </table>
/.theme/nginx-after.html    the empty state, footer, toast
```

The sources follow the convention both themes share (`shared/tooling/pages.ts`, [root
README](../../README.md#pages)). `_layout.html` is the frame every page shares. `_listing.html` is
the listing, cut where its `<!-- listing -->` marker is into the two files above. `tooling/plugin/pages.ts`
builds them. It:

- puts each page in the layout and each part where its include is;
- inlines the minified boot script;
- writes in the hashed CSS and JS URLs and the image URLs (`%img:name%`);
- expands each `%games%...%/games%` block once per game;
- removes the whitespace between tags.

Home is written as `pages/index.html`, the
status pages as `404.html` and `500.html`, and `pages.json` lists every page file for the deploy.
nginx sends a status page at the address that failed (its `error_page`, see the [root
README](../../README.md#status-pages)). The page sets `window.CDS` to its status before boot runs,
so the page type is `nf` on both and `CD.status` says which. The 404 runs the `nf` extension (it
finds the closest folder that exists); the 500 offers a retry of the same address and home.

## 2. Where new code goes

| I want to...                                      | Put it in...                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| add a feature                                     | a new extension: `src/extensions/<id>/` with a `manifest.ts` and an `index.tsx`; the build finds the folder ([guide](src/extensions/README.md))                                                                                                                                                                             |
| add a game                                        | a folder `shared/games/<id>/` ([guide](src/extensions/README.md#games))                                                                                                                                                                                                                                                     |
| add a component only one extension uses           | `src/extensions/<id>/components/<Name>.tsx`                                                                                                                                                                                                                                                                                 |
| share a component                                 | `src/components/<Name>.tsx`, once a second extension needs it                                                                                                                                                                                                                                                               |
| add logic with state (signals, fetching, parsing) | `src/extensions/<id>/state/<name>.ts`                                                                                                                                                                                                                                                                                       |
| add a pure helper                                 | `src/lib/<name>.ts` when two or more extensions use it; otherwise in the extension's `state/`. A helper imports only other lib files and packages                                                                                                                                                                           |
| add work to a worker                              | the worker's folder, `src/workers/<name>/`; add its messages to that folder's `protocol.ts`. A new worker is a new folder with `worker.ts` and `protocol.ts`                                                                                                                                                                |
| style something                                   | the extension's own sheet, imported by its `index.tsx`. A rule several extensions share goes in `src/styles/` (`tool-views.css`, `game-views.css`). Core's look is `src/styles/main.css` and its partials                                                                                                                   |
| add a user-visible string                         | the English text in `src/i18n/locales/en.json`, under the extension's id, and `t(key)` from `src/api` in code. Strings only the extension uses can go in its own `i18n/en.json`, read with `ext.t(key)`. Other languages may lag; `npm run i18n:check` lists what is missing. ([i18n](#i18n-and-the-theme-without-a-flash)) |
| translate a string                                | the same key in `src/i18n/locales/<tag>.json`. Renaming a key moves every locale's string with it, in the same change                                                                                                                                                                                                       |
| add a status page                                 | `src/pages/_<status>.html` and its card in `src/parts/`; `shared/tooling/pages.ts` writes it and lists it in `pages.json`; the vhost's `error_page` sends it ([root README](../../README.md#status-pages))                                                                                                                  |
| add a key binding or command                      | `contributes.commands` in the extension's manifest (`{"<id>": {keys, input?}}`), and the handler in what its setup returns (`commands: {"<id>": fn}`)                                                                                                                                                                       |
| change what loads on a page                       | the extension's manifest: its contributions, or `start` and `prefetch`                                                                                                                                                                                                                                                      |
| add a language                                    | [i18n](#i18n-and-the-theme-without-a-flash)                                                                                                                                                                                                                                                                                 |

Three rules hold everywhere:

- Anything bigger than a few lines is an extension, not core. Core is on every page, and each
  byte of it counts.
- A name says what the thing is. `npm run lint` runs `tooling/check-names.ts`, which fails on a name
  of one or two characters, or one with no vowel, except the short list it allows (loop indexes,
  `x`/`y` geometry, `id`, `ctx`, the translators `t` and `tn`, whole words such as `ok` and `go`, and
  fields of a stored or wire format that must not change). The list and its reasons are at the top of
  that file.
- Nothing that a game can get more of is written by name: no list of roles, rarities, kinds of items
  or languages that has to be longer after a patch. What is new has its name, its place and its
  picture from the files, or else the makers' own word, written properly, after everything the page
  knows (`src/lib/words.ts`). A page may know today's ids to translate or to order them, as long as
  one it does not know is as complete. `npm run drill` shows whether it is ([The fire drill](#the-fire-drill)).

## 3. Imports

`npm run lint` runs `tooling/imports.ts`, which fails on an import that breaks these rules. Rows
are the importing layer; a cell says what it may import by value.

| Importer               | may import                                                                         | never imports              |
| ---------------------- | ---------------------------------------------------------------------------------- | -------------------------- |
| `src/extensions/<id>/` | its own folder, `components`, `lib`, `core`, `styles`, `workers`, `i18n`, packages | another extension          |
| `src/components/`      | `lib`, `core`, other components, packages                                          | an extension               |
| `src/core/`            | `lib`, core, packages                                                              | `components`, an extension |
| `src/lib/`             | `lib` and packages                                                                 | everything else            |
| `src/workers/<name>/`  | `workers`, `lib` and packages                                                      | everything else            |
| `src/embed/`           | `lib`, `core/route`, an extension's `embed.tsx`, packages                          | everything else            |

- **No circles.** `npm run build` fails when modules import each other in a circle
  (`vite.config.ts`; `tooling/plugin/boot.ts` for the boot script). Imports go one way.
- **`import type` is allowed from anywhere.** It is gone after compiling, so it makes no cycle.
  `lib` and `workers` use it to reach the shapes that core and extensions own.
- **No barrels.** No file re-exports others. An `index.ts` is only an extension's entry
  (`extensions/<id>/index.ts`) or the extension API (`src/api/index.ts`, the one barrel: what an
  extension may import of core). Import from the file that declares the thing.
- **An extension is reached only with `import()`**, from its entry in `virtual:cd-extensions`.
  Nothing imports an extension's `index` by value, so it stays a chunk of its own.
- **Outside `src/`.** An import of the repo's `shared/` is not layered.
- **Components.** A component is one file named after it, `<Name>.tsx`, holding that one
  component: a `FunctionComponent<NameProps>` with documented props, both exported by name. Dev builds name it for Preact DevTools
  with `if (import.meta.env.MODE === "development") Name.displayName = "Name";` (`npm run dev` builds
  with NODE_ENV=production, so `import.meta.env.DEV` is false there; a production build drops the
  line).

## 4. Class names

Classes are [BEM](https://getbem.com/naming/): a block (`search-bar`), its elements
(`search-bar__field`) and its modifiers (`search-bar--busy`), always next to the base class.

- **States** set at run time are `is-*` and `has-*` (`is-open`, `has-results`).
- **Fixed names, never renamed:**
  - the short names that scripts outside this repo select ([below](#short-names-kept-on-purpose));
  - the table fancyindex writes (`#list`, its `link`, `size` and `date` cells, the `?C=&O=` sort
    links).
- **Shared utilities** (`btn`, `iconbtn`, `tabs`, ...) are plain names, without a block.
- **Ids** are what the scripts look elements up by.
- **CSS** is one sheet per extension, imported by its `index.tsx`. The sheets several extensions
  share are in `src/styles/` and come first. Biome's CSS formatter is off on purpose, to keep the
  one-rule-per-line style.

### The classes on `<html>`

Most are set by the boot script (`src/boot/classes.ts`) before the first paint, so CSS can lay the
page out from them without a flash. The rest are toggled later by the file named.

| Class                                                 | Means                                                                              | Set by                                     |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------ |
| `js`                                                  | scripts run                                                                        | boot                                       |
| `pt-<type>`                                           | the page type: `home`, `game`, `dir` or `nf` (not found)                           | boot                                       |
| `g-<game>`                                            | the game the path is under (`--g` holds its colour)                                | boot                                       |
| `has-route`                                           | an address with a page of an extension: its sheet stands there until core opens it | boot                                       |
| `is-grid-view`                                        | the listing shows as a grid                                                        | boot, `grid`                               |
| `lroot`                                               | a game's root: the landing block replaces the listing                              | boot, `land`                               |
| `dp`                                                  | the details panel column is open                                                   | boot, `details`                            |
| `has-shared-file`                                     | a `#f=` link: room for the phone sheet from the first paint                        | boot, `details`                            |
| `dark`                                                | the dark theme                                                                     | boot, `settings`                           |
| `p-compact`, `p-noart`                                | the compact and no-art display prefs                                               | boot, `settings`                           |
| `is-notice-hidden`                                    | the notice was dismissed less than 14 days ago                                     | boot, `core/main.ts`                       |
| `is-extension-off-<id>`                               | an extension is off; CSS hides what would open it                                  | boot, `core/ext/registry.ts`               |
| `embed`                                               | the page is only a 3D view, in a frame on another page                             | boot (`src/boot/embed.ts`)                 |
| `edge`                                                | iPhone Safari 26+: the nav reaches behind the status bar                           | boot                                       |
| `big`, `has-only-folders`                             | the listing is long; it holds only folders                                         | boot (`src/boot/listing.ts`)               |
| `is-dictionary-loading`                               | the lazy dictionary is not merged yet (hides the menu descriptions)                | dictionary script, `core/ext/lazy-dict.ts` |
| `has-selection`                                       | a file in the listing is selected                                                  | `details`                                  |
| `is-toolbar-stuck`, `is-toolbar-shown`                | the path bar's toolbar is stuck to the top, and shown                              | `details`                                  |
| `is-phone-menu-open`, `is-phone-menu-closing-quickly` | the phone menu is open; it closes without its animation                            | `navmenu`                                  |
| `is-switching-theme`                                  | transitions are off while the theme switches                                       | `core/theme.ts`, `settings`                |

### Short names kept on purpose

Some short class names stay because scripts outside this repo select them. Renaming one breaks
those scripts without an error here, so leave them as they are:

- the game switcher in the nav: `gico`, `tip`, `tx`, and `gsel` with `.t` and `.a`;
- the menus: `nm`, `mgm`, `on`;
- the home tiles: `gamerow` and the classes inside its links (`ga`, `gi`, `fn`, `sn`, `fd`, `ok`,
  `ld`, `vs`, `lv`, `lc`, `pb`, `vw`, `vf`);
- the footer's `fgames`; the hero's `hero`, `gart`, `home`, and `ok` on `#heroImg`;
- `#side .v` and `#crumbs .seg`;
- the next-patch block: `np` and the classes inside it (`sk`, `how`, `one`, `late`, `none`, `pt`,
  `cd`, `lt`, `v`, `track`, `ends`, `lv`);
- on `<html>`: `g-*`, `pt-*`, `p-*`, `dp`, `lroot`.

The same goes for the ids those scripts read (`#side`, `#crumbs`, `#heroImg`, `#land`, `#gpop`...),
the CSS variables `--g`, `--gc`, `--ap` and `--landh`, and `CD.L` (the dictionary's old name).

Other short names are words or common shorthand (`on`, `cur`, `num`, `lg`, `sm`), or `i`, the icon
base class.

## 5. How it runs

### A page load, in order

1. **nginx sends `nginx-before.html`**, the page up to the listing's `<h1>`. Its `<head>` holds the
   core stylesheet and the boot script (`src/boot/`, inlined, about 4.7 KB brotli). The boot script
   runs before `<body>` exists, so everything it decides is in place for the first paint. Its
   modules run in the order `boot.ts` imports them:
   - `dom`: `document`, `<html>`, storage and escape helpers;
   - `prefs`: the theme and the saved display prefs;
   - `route`: the path, the game root, the page type, whether the address has a page of an
     extension, and the extensions that are off;
   - `classes`: the `<html>` classes, `--g` (the game colour) and the hero art preload;
   - `locale`: the language. On a non-English page `boot.ts` then writes the blocking dictionary
     script ([i18n](#i18n-and-the-theme-without-a-flash));
   - `cd`: `window.CD`, built from `text` (strings), `shell` (the hero, the search labels, the
     version pills), `crumbs`, `rows` (the rows nginx streams) and `listing` (the finished table).
     Small inline calls in the page (`<script>CD.fillHero()</script>`) use it.
2. **fancyindex writes the folder's table** (`#list`). `boot/rows.ts` writes the names, sizes and
   dates of the first 100 rows as they arrive.
3. **`CD.enhanceListing()`**, an inline call in `_layout.html` right after the table, runs once on
   the finished table. It counts the rows, settles grid or list, and sets `isBigListing` above 3000
   rows. The rows after the first 100 follow in the browser's idle time, or when the reader scrolls
   near them; each lot is told with `cd:rows`. Above 3000 the vlist extension writes them itself.
4. **Core**, `src/core/main.ts`, the only module script, deferred. It adds behaviour only. Its
   concerns run in import order:
   - `edge`, `nav`: the phone's edge-to-edge strip, and the nav's state on scroll;
   - `theme`: the theme toggle;
   - `popover`: menu placement;
   - `filter`: the toolbar filter;
   - `trackNav`, the copy-URL button, the donation notice's close button, and the recent folders;
   - `start` (`core/ext/host.ts`): the extension host, which loads everything else. It starts the router
     (`router.ts`);
   - `seo.ts`, a chunk of its own: the title and metadata of what shows.
5. **The host** (`core/ext/host.ts`) reads `virtual:cd-extensions`: each extension's compiled
   manifest (when to start or prefetch it, its commands and keys, its places' order) and its
   `import()`. It runs the conditions that hold from the page alone, and waits on the rest (a
   trigger's press, hover or focus, a hook, idle).
6. **An extension starts.** The host fetches three things together: the extension's chunk, the
   runtime chunk (`core/ext/runtime.ts`) and, on a non-English page, the lazy dictionary
   (`lazy-dict.ts`). The runtime builds the extension's `ext`, calls its setup and puts what the
   setup returns in the page. A chunk that fails to load reloads the page once; if it fails again,
   a toast says so.
7. **A page of an extension opens**, with the address or with a press on a link. The router (`core/router.ts`)
   finds the route in `virtual:cd-routes`, and turns an address from before there were routes
   (`?view=…`, `?bin=…`) into its route first. `core/tear.ts`, a chunk of its own, raises the sheet (`#tear` in
   `_layout.html`) and runs the extension's `page` in it. Closing it, or going to another page, undoes what that did.
   With the address, boot's `has-route` has the sheet there from the first paint.

**JS off.** The page is a plain, light folder view. Nav menus work through the native `[popover]`
attribute, and the hero art comes from `<noscript>`. Everything marked `.js-only` is hidden, and nginx's
own `<h1>` path and dates show.

### Typing a search, to results on screen

Paths are under `src/`.

1. **Open.** The search extension's manifest (`extensions/search/manifest.ts`) starts it on a
   press on its trigger, the `[data-search]` button (which runs `search.open`), on focus, on
   `nav:open`, or on the keys `/` and Ctrl or Cmd+K. On a folder page `/` goes to the folder filter instead
   (`core/filter.ts` takes it first, and the bin view's own filter takes it in `extensions/bin/`). For a key or press, the host focuses a stand-in field first, so a
   phone raises its keyboard and nothing typed is lost. A hover only prefetches the chunk.
2. **Start.** The setup, `extensions/search/index.ts`, calls `warmSearch(ext.route)`, which starts
   the worker, `workers/search/worker.ts`, with `new Worker(new URL(...), {type: "module"})` and
   sends `{type: "open", patch, base, peek}`. It returns the `search.open` command, which calls
   `mountSearch` (`extensions/search/state/mount.tsx`) to render the palette in `#searchRoot`, the
   extension's `overlay` box, made on the first open.
3. **Load the index, in the worker.** `workers/search/cache.ts` reads the saved index from
   IndexedDB. Otherwise `source.ts` and `load.ts` download the patch's file list
   and index it while it streams. The engine itself is `lib/search/`.
4. **Input.** Each change of the field text reaches `use-results.ts`
   (`extensions/search/state/`, the hook behind `use-palette.ts`). It sends
   `{type: "query", id, text, scope, limit}` with the next `id`.
5. **The worker.** `worker.ts` keeps only the newest query and calls `runQuery` (`queries.ts`). A
   query runs in slices of about 8 ms, handed on through a `MessageChannel`, so a newer query can
   replace the current one between slices. The worker posts
   `{type: "result", id, result, ms, scope}` about every 100 ms and once more when the query is done.
6. **Back on the page.** A message whose `id` is not the newest is dropped. Otherwise
   `extensions/search/state/results.ts` (`nextShownResults`) merges it with the rows already shown,
   so the list does not jump, and stores them in the session (`session.results`). The palette's
   components (`components/Results.tsx`, `result-list`, `result-row`) render them.

## 6. Reading and writing a file

These rules are about finding your way: a reader should get from a name to what it does in as few
files and jumps as possible. Each rule notes where it comes from: **[T]** a controlled study,
**[M]** a measurement study, **[O]** a style guide or book, **[J]** our own judgement. "Checked"
means `npm run lint` fails on it: `tooling/check-structure.ts` at the repo root (shared with raw)
also fails on an import cycle.

### Names and parameters

| #   | Rule                                                                                                                                        | From                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| R1  | A name that lies about the type or role is a bug. Fix wrong names before short ones.                                                        | [T] Avidan & Feitelson 2017 |
| R2  | Name length follows scope: `i` or `e` in a few lines, full words for anything module-level or exported. `tooling/check-names.ts` checks it. | [O] Google TS guide         |
| R3  | At most three positional parameters. More become one object with named fields.                                                              | [T] Avidan & Feitelson 2017 |

### Functions

| #   | Rule                                                                                                                                                                              | From                                  |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| R4  | A long function reads like a table of contents: it calls named steps, and the steps sit below it **in the same file**. No tiny files for them.                                    | [O] Google, Ousterhout                |
| R5  | No `a && doThing()` or `a \|\| doThing()` as a statement. Write `if`. Checked.                                                                                                    | [T] Langhout & Aniche 2021            |
| R6  | Braces on every `if`, `for` and `while` (Biome `useBlockStatements`).                                                                                                             | [T] Langhout & Aniche 2021            |
| R7  | No `++` or `--` inside another expression. Checked.                                                                                                                               | [T] Langhout & Aniche 2021            |
| R8  | No implicit coercion (`!!x`, `x == y`, `x \|\| 1` across types). Write the comparison.                                                                                            | [T] Langhout & Aniche 2021            |
| R9  | Outside hot code, `for…of`, array methods and named predicates instead of index loops. Hot code (`src/lib/search/`, the workers' loops) keeps index loops, with a comment on why. | [T] Ajami et al. 2019                 |
| R10 | A complex condition gets a name (`const isPrefetchOnly = …`). Avoid double negatives.                                                                                             | [T] Ajami et al. 2019                 |
| R11 | No nested ternaries: `if`/`else`, or a lookup table (Biome `noNestedTernary`).                                                                                                    | [O] Biome, Google                     |
| R12 | Numbers get a name (`SLICE_MS = 8`). Hash and bit-mixing constants stay literal.                                                                                                  | [T] Langhout & Aniche 2021 (indirect) |
| R13 | Each mutable variable has one owner: a module `let` is written only in its own file, other files call its functions. No `export let`. Checked.                                    | [O] Google                            |
| R14 | Flags are named fields, not bits. Hot code may keep bits behind named helpers and a layout comment.                                                                               | [J]                                   |
| R15 | A comment says why. A comment that says what the code does becomes a function name.                                                                                               | [O] Google eng-practices              |
| R16 | Cognitive complexity is a list to work down, not a gate: Biome warns above 25.                                                                                                    | [M] Muñoz Barón et al. 2020           |
| R17 | Line counts and nesting depth are not goals in themselves.                                                                                                                        | [T] Ajami et al. 2019                 |
| R18 | A formatter-only change is not readability work.                                                                                                                                  | [M] Oliveira et al. 2020              |

### Spacing and order

Biome removes blank lines at the start and end of a block and collapses runs of them. It never adds
one; the structure check covers R19 and R22, the rest is review.

| #   | Rule                                                                                                                                                                                                                                                 | From                                   |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| R19 | Inside a function, one blank line where the step changes; never two in a row. Checked: a body of 20 lines or more with no blank line fails.                                                                                                          | [O] Google TS; [M] Buse 2010           |
| R20 | A function that needs three or more paragraphs, or a heading comment over each, becomes a table of contents (R4).                                                                                                                                    | [O] Google TS                          |
| R21 | Keep together what belongs together: related `let`s as one group, a value declared just before its first use, a guard and its `return` with no blank line between.                                                                                   | [O] Clean Code                         |
| R22 | One blank line between top-level declarations when either spans more than one line. Related one-line constants stay together. Checked; `--fix` adds them.                                                                                            | [O] Google TS                          |
| R23 | Stepdown order: the exported entry first, its helpers below it in the order it calls them, as `function` declarations. A `const` arrow cannot run before its own line, so a helper called while the module is still setting up must be a `function`. | [O] Clean Code; [T] Peitek 2020 (gaze) |
| R24 | Order by meaning, never by date added: a new helper goes under its first caller, not at the bottom.                                                                                                                                                  | [O] Google Java                        |
| R25 | Before wrapping a long condition or chain, pull out named consts; otherwise accept Biome's wrapping.                                                                                                                                                 | [O] Google Java; [M] Buse 2010         |

### The fire drill

A new champion, a new set or a new kind of round must work on the day it comes, with nobody here
changing anything. `npm run drill` tries it: it stands in front of a dev server (`PORT=5173`, or an address
as its argument), gives each game a version that does not exist, and opens every page about it 1280 and
390 wide. For each page it says whether the new things are there with a name and a picture, and whether
there is a raw key, a broken picture, an error in the console or something wider than the page.

- What is new is in `tooling/drill/games/`, a file for each game. It is a copy of something real with
  another id, so the rest of the page is the real one.
- `--game=val` and `--page=show=passes` open only some of the pages, `--shots=<folder>` keeps pictures of those
  that fail, and `--keep` leaves the server open to look at them by hand.
- It needs the live files and takes two to three minutes, so it is not a part of the tests. Run it after a change to
  how a game's files are read or shown, and add a page to it with every new one.
- What it copies can be gone one day. Then it says which one, and another has to take its place.

### Before you send a change

- Could someone new find the code for this change from its name alone?
- Do the names say what the things are, and do they still after this change?
- Is each long function a table of contents, with its steps below it in call order?
- Is any new complexity needed?
- `npm run typecheck`, `npm run lint`, `npm run i18n:check` and `npm run test` pass.

## Appendix

### Extensions and the build

The build finds every extension by its folder. `tooling/extensions/manifests.ts` evaluates each
`manifest.ts`, `manifest-check.ts` stops the build on an unknown field, an unknown place or
trigger, or a broken rule, and `compile.ts` turns the manifests into what core reads. The build
writes:

| Module                  | Used by           | Holds                                                                      |
| ----------------------- | ----------------- | -------------------------------------------------------------------------- |
| `virtual:cd-extensions` | host, runtime     | every extension's compiled manifest and its `import()`                     |
| `virtual:cd-routes`     | the router        | the address of every page of an extension (`tooling/extensions/routes.ts`) |
| `virtual:cd-library`    | land, library     | what there is to see of each game (`contributes.library`)                  |
| `virtual:cd-en`         | the build         | the English strings                                                        |
| `virtual:cd-games-*`    | boot, shell, land | the per-game tables (`tooling/extensions/games.ts`)                        |
| `__EXT__`               | the boot script   | `offByDefault`, `required`, `classOwners`, `folderActions`                 |

`window.CD` (`CDGlobal`, in `src/types.d.ts`) holds `pageType`, `status`, `game`, `otherGameRoot`,
`gameRoot`, `view` (only in a frame, [Embedded views](#embedded-views-srcembed)),
`disabledExtensions`, `lang`, `segments`, `rowCount`, `isBigListing`,
`dictionary` and the helpers (`t`, `tn`, `format`, `getStored`, `setStored`, `splitFileName`,
`formatDate`, `formatSize`, `fillHero`, `fillSearchLabels`, `fillVersions`, `fillCrumbs`,
`setHeroClasses`, `enhanceListing`).

### localStorage and IndexedDB

The keys and the shapes of what they hold never change: a saved value from an older build must
still read. Add a key; do not reshape one.

| key                | value                                                                                                |
| ------------------ | ---------------------------------------------------------------------------------------------------- |
| `cd.theme`         | `"dark"` or `"light"`; absent means follow the system                                                |
| `cd.lang`          | language tag (`de`, `pt-BR`, `zh-TW`); absent means `navigator.languages`, then `en`                 |
| `cd.prefs`         | `{compact, noart, view, nodet}`: `view` is `auto`, `list` or `grid`; `nodet` hides the details panel |
| `cd.ext`           | the extension switches, `{"<id>": 0 \| 1}`, only where they differ from the default                  |
| `cd.x.<id>.<key>`  | an extension's own storage (`ext.storage`)                                                           |
| `cd.xs.<id>`       | an extension's settings (`ext.settings`)                                                             |
| `cd.added`         | the extensions the visitor added, `{extensions: {"<id>": {entry, isOn, stopped?}}, dev?}`            |
| `cd.xh.<place>`    | the room the added extensions took last time (`src/lib/added-room.ts`)                               |
| `cd.pins`          | pinned paths (folders end in `/`), in pin order; written by the details panel                        |
| `cd.notice`        | a timestamp; the notice stays hidden for 14 days after it                                            |
| `cd.ver`           | the latest version numbers and when they were read; the `ver` extension refreshes them after 6 h     |
| `cd.recent`        | the last folders visited                                                                             |
| `cd.texts.<game>`  | a language that a game got later (`it_it`), or that and the day it was not there yet                 |
| `cd.gv`            | folders (one path per line) the user showed as a grid                                                |
| `cd.feed.<game>`   | another game's landing data, cached by `land`                                                        |
| `cd.rl`            | set by the host when it reloads the page once for a chunk that failed to load                        |
| `cd.search.recent` | owned by search                                                                                      |

IndexedDB helpers are in `src/lib/store.ts` (`idbGet`, `idbSet`, `idbDel`; db `cd`, store `kv`).
Calls never reject. Use them for heavy caches such as file indexes and bin JSON. The details panel
keeps text and JSON previews under `pv:<url>`, keyed on the listing date so a changed file refetches.
An LRU index in `pv:idx` caps them at 2 MB and 200 entries.

**Browse events** (details, grid, pins):

- **Selection** lives in the hash, `#f=<name>`, with one history entry per open panel, so Back
  closes it. A click on a file link in `#list` or `#grid` selects it; modifier and middle clicks
  keep normal link behaviour. Arrows move the selection, Enter opens the file, Esc closes.
- **Events:** `cd:sel` on `document`, with `detail {name, href, url, kb}` or `null`. `cd:pins` after
  the pin list changes. Every event, hook and service name is declared once in `src/lib/events.ts`:
  send an event with `sendEvent`, listen with `onEvent`, which returns the removal (an extension
  calls it when it turns off: `ext.signal.addEventListener("abort", onEvent(...))`), and use
  "find all references" on a name to see who sends and who hears it.
- **`#dw`** at the top of the details body is the `details.top` place, hidden while empty, for a
  widget. It exists only while the details extension is on.
- **Reacting to the selected file** (a preview, a widget): `onEvent` the `cd:sel` event and
  render into `details.top` (return a component for it, or `ext.page.render("details.top", …)`).
  `contributes.fileActions` only adds a link button to the panel (`folder: true`: to the panel of
  the folder the file is in too), and `contributes.folderActions` one to the bar above the list, for
  who closed the panel: `cd.prefs` keeps it closed on every page. They run no code. One with `preview` also shows in
  the panel what its button leads to, in small
  ([Previews](src/extensions/README.md#a-page-in-small-previews)).
- **A big listing's rows** (`CD.isBigListing`) are not all in `#list`: the vlist extension keeps
  them as arrays and draws the visible ones. `ext.use(LIST_ROWS)` starts vlist if it has not
  started and resolves to one value per provider, so `const [rows] = await …` gets them
  (`ListRows`, `src/lib/rows.ts`; sort uses it). `readyRows(ext)`, in the same file, gives every
  row of any listing, from those arrays or from the table.

### i18n and the theme without a flash

- **English costs zero bytes.** The English strings are the markup itself.
- **Other locales.** `boot.ts` runs `document.write("<script src=/.theme/v5/i18n/<lang>.<hash>.js>")`
  from `<head>`. That is a parser-blocking script, so it runs before any `<body>` byte is parsed.
  Its body is `boot/i18n.ts`.
  - It sets `CD.dictionary` and the `--t-*` CSS variables.
  - It starts a MutationObserver that rewrites `[data-i]` text and `[data-ia]` attributes as the
    parser inserts them. MutationObserver callbacks are microtasks, and a microtask checkpoint
    always runs before the next rendering opportunity, so no English node can be painted.
  - The observer stops at `<h1 id=path>`, so it never walks the listing. `CD.enhanceListing()` turns
    it back on, and `DOMContentLoaded` does a final sweep.
- **Notice and status page strings** (`notice.*`, `nf.*`, `err.*`) ship in a second blocking file,
  `<lang>.n.<hash>.js`. Boot writes it in the same `document.write`, but only where they can show:
  the status pages, and game and listing pages while the notice is not dismissed.
- **Lazy strings.** A namespace named after an extension folder goes into `<lang>.x.<hash>.js`
  instead (rules in `tooling/plugin/i18n.ts`). The exceptions are keys the shell or boot sources
  reference, and `<id>.label` and `<id>.loadFail`, which core shows itself. The blocking script sets
  `CD.lazyDictionaryUrl` to that file. The host fetches it as soon as it runs and merges it into
  `CD.dictionary` before any extension starts (`core/ext/lazy-dict.ts`).
  - `SHELL_LAZY` moves the menu descriptions, which are only seen once a menu is open, into the lazy
    file too. The dictionary script adds `is-dictionary-loading` to `<html>`, which hides them, and core removes it
    once the lazy file is merged.
  - The game-data views (champion, runes, emblem, tftplan) import `<locale>.json?words`, trimmed to
    their own namespaces (`WORDS`).
  - Extensions with a lot of text (bin, cdn, docs, inside, sounds) keep their own `i18n/<tag>.json`, loaded with an
    `import.meta.glob`. `loadStrings()` (`lib/dict.ts`) returns `tr(key, vars, count?)`, which
    handles plurals the same way.
- **A link inside a sentence** is one key with a `{name}` placeholder and a child marked
  `data-p=name`: `<p data-i=footer.legal>... <a data-p=link data-i=footer.legalLink>...</a> ...</p>`,
  with `"legal": "... {link} ..."`. `boot/i18n.ts` splits the translated sentence on its placeholders
  and puts the existing child back in place, so its `href` and listeners survive. Never split such a
  sentence into separate keys.
- **Theme.** The `dark` class is set synchronously in `<head>`, from `cd.theme` or the system
  setting, before the render-blocking stylesheet applies.
- **Translations.** `src/i18n/locales/en.json` is the source of truth. Add a key there only (and,
  for inline English, with the same text as `CD.t(key, "English")`). Other languages may lag: a
  missing key falls back to English. Keys en.json no longer has are dropped from the shipped
  dictionaries.
  - **Renaming a key, or turning it into a plural,** loses every translation unless the other
    locales move with it. In the same change, move each locale's existing string to the new key,
    keep the key order, then delete the old key. `npm run i18n:check` must then show `0 extra`.
- **Adding a language.** Drop `src/i18n/locales/<tag>.json` in (a BCP 47 tag: `pt-BR`, `zh-CN`,
  `zh-TW`, otherwise the bare language). Optionally add `src/extensions/{bin,cdn,docs}/i18n/<tag>.json`
  and `shared/games/*/i18n/<tag>.json`.
  The build emits its dictionaries, boot accepts it and Settings lists it. Add its endonym to
  `OWN_NAMES` in `src/extensions/settings/state/languages.ts` (otherwise `Intl.DisplayNames` names it),
  and its typography to `src/i18n/lang.css` if its script needs any.
- **The Chinese edition** (`/cn/`, [root README](../../README.md#editions)) is always zh-CN: boot skips
  the choice below, Settings has no language picker, and its pages leave the build translated.
  `boot/edition.ts` decides the edition. Read `CD.pathname`, never `location.pathname`, to know which
  folder the page shows. A link in JSX gets `/cn` on its own (`core/ext/runtime.ts`); one set by hand
  goes through `pageUrl()` (`lib/page-url.ts`).
- **Which language.** `cd.lang` (Settings) wins. Otherwise boot takes the first of
  `navigator.languages` that matches:
  - the full tag;
  - Chinese by script or region (`zh-Hant`, `-TW`, `-HK`, `-MO` give zh-TW; any other zh gives
    zh-CN), and `pt-*` gives pt-BR;
  - else the base language (`fr-CA` gives fr).

  No match gives en. `<html lang>` is the full tag.

- **Plurals.** A plural is an object in en.json, `"nFiles": {"one": "{n} file", "other": "{n} files"}`,
  with every category `Intl.PluralRules` has for the language in the other locales (ru:
  one/few/many/other). Call it with `CD.tn("list.nFiles", n, "{n} file", "{n} files")` in boot and
  core code, or `tn("list.nFiles", n)` in extensions.
  - Never build a sentence from pieces, and never switch on `n === 1`.
  - A form may leave `{n}` out only when its category matches exactly one number: English `one` is
    1 only, but French `one` is 0 and 1.
- **Per-language typography** (`src/i18n/lang.css`): fonts for ja, zh-CN, zh-TW, ko and th, no
  tracking for CJK and Thai, roomier display headings for th and vi. The build copies into each
  language's blocking dictionary only the rules whose `:lang()` matches it, so English carries none
  of it. Plain rules only (no `@media` or nesting).
- **Checking.** `npm run i18n:check` lists, per language and per extension dictionary: missing keys,
  missing plural categories, extra keys, placeholders that differ from English, and inline English
  that drifted from en.json. `--strict` exits 1 when anything is listed; `npm run build` runs it as
  a one-line summary.
- **Hashes.** Every blocking dictionary shares one hash, so the `__I18N__` map inlined in
  `nginx-before.html` costs little per language. Lazy files keep their own hashes. Chunks use
  8-character hashes, since Rollup can only give 64 chunks 6-character ones.

### The addresses in this guide

The sections below name a page by the address that its extension reads, `?view=skins&skin=103015`. What a visitor sees is
the route of it, `#/skins/103015`. Both are in the manifest (`contributes.routes`), and the
[extension guide](src/extensions/README.md#addresses) says how one becomes the other.

### The 3D viewer (`model`)

`?view=model` on a character's folder (`game/data/characters/<name>/`) shows its model. Everything
happens in the visitor's browser, from the files Riot ships. `Download` saves pictures of it
([Pictures to take along](#pictures-to-take-along-libsnapshot)) and a standard glTF file (`.glb`) for Blender and
others. Under `src/extensions/model/state/`:

| Files                    | What they do                                                           |
| ------------------------ | ---------------------------------------------------------------------- |
| `address`                | the shareable address: skin, form and animation in the hash            |
| `model`                  | `loadModel`: the body of one skin, with everything the page says of it |
| `pictures`, `lists`      | small pictures first, shorter lists of triangles, see below            |
| `effects.ts`, `effects/` | which of the game's effects are on the model, see below                |
| `glb`, `save`            | write the `.glb`, loaded when somebody wants one                       |
| `viewer`                 | the state the components read, and the one place that changes it       |

What is on the screen is the same for every game: the stage with its camera, the player under it, the
animations, the parts and the `Download` menu. The state of that is in `src/lib/viewer/`, its components are
`ModelStage`, `PlayerBar`, `PlayRows`, `PartList` and `TakeMenu` in `src/components/`, and its styles are
`model-views.css`:

| Files              | What they do                                                              |
| ------------------ | ------------------------------------------------------------------------- |
| `player`           | `createModelPlayer`: the model on the stage, the clip it plays, its parts |
| `renderer`         | draws the model, its floor and what a game adds to it (League's effects)  |
| `bounds`, `camera` | the space an animation takes, and where to look from                      |
| `pace`, `governor` | fewer pixels while something moves on a machine that cannot keep up       |
| `guard`            | remembers over a crash that what was on the stage was too much            |

Reading a character and drawing its body is in `src/lib/character/`, because the map viewer has
characters too:

| Files                                   | What they do                                                                        |
| --------------------------------------- | ----------------------------------------------------------------------------------- |
| `skn`, `skl`, `anm` (with `joint-hash`) | read Riot's mesh, skeleton and animation files, one function each                   |
| `skin`, `clips`                         | which files a skin uses (from its `.bin.json`), and the animations' names           |
| `clip-names`, `clip-words`, `words/`    | the names of animations and parts in the visitor's language, see below              |
| `figure`                                | `loadFigure` and `loadMotion`: all of the above for one skin, ready to draw         |
| `motion`, `rig`                         | the pose at a moment                                                                |
| `moment`                                | what the figure does right now: the parts that show, the state its materials read   |
| `body`                                  | draws figures with WebGL 2, each in its place in the world                          |
| `clearness`                             | which triangles can be seen through: only those are drawn more than once            |
| `glb-part`                              | writes one part of a mesh, and what it looks like, into a `.glb`                    |
| `material`, `materials/`                | how the parts that are more than a texture look, see below                          |
| `drivers`, `states`                     | what a skin shows only while something is so: effects, parts and colours, see below |
| `fields`                                | finds things in a `.bin.json`, where Riot writes a field's name in any case         |
| `definitions`, `entries`                | read those files as they arrive and keep what a skin names, its effects as text     |
| `folding`, `shorter`                    | a mesh with fewer triangles, or only shorter lists of them over the same vertices   |

- **No 3D library.** Drawing one skinned model takes a shader and about 300 lines. The whole
  extension is a few dozen KB gzipped, loaded only by its view; three.js alone is several times that.
- **Left and right.** Riot's files are left-handed. The readers mirror x while reading, so
  everything after them, the `.glb` too, is right-handed.
- **Animations** (`.skl`, `.anm`) are online for the newest live patch and PBE only. Any other patch
  shows the model standing still and says so.
- **Names of animations and parts.** The makers' names ("AS_PetPenguDanceLoop") become English words, "Dance
  loop", by which the lists are ordered. `clip-words` puts those into the visitor's language, word by word:
  `words/<tag>.json` has `names`, which stand on their own, and `ways`, which go in brackets behind one, so that no
  language needs a grammar: "Tanz (Schleife)", "Laufen → Ruhe". A word that is not in the file stays as it is,
  so an animation of a later patch needs nothing; a word that is often seen in English is a line in each of the
  files. `clip-names` loads the file of the page's language with the first model, and nothing on an English page. Links,
  tooltips and downloads have the makers' names, and the filter finds all three.
- **Materials.** Fire, gold, glass, patterns that run over a cloak: most new skins have parts that the
  game draws with a shader of its own and up to twenty textures. `material` reads what a skin says about
  such a part, `looks` has a shader of ours for each of the game's most used ones, `shader` puts the
  part's numbers and switches into it, and `painter` draws. The game's shaders are not public: a look does
  what the names of its settings say, and leaves out glow around bright spots and moving vertices. A
  shader without a look is drawn with its main texture. Some numbers and textures change with what the
  champion does (a sword that lights up while it is drawn): `material` keeps them as functions of the
  moment, from `drivers`, and `painter` asks them for every picture. `node tooling/model/looks.ts` lists what the
  newest skins use and what has no look yet, and with `--page` writes a page that compiles them all.
- **Solid and see-through.** Riot's files say "may be see-through" about every material, so what a texture's
  alpha means depends on the shader. Without a shader, and with most, it is how solid the skin is: below
  0.3 nothing is drawn, as in the game. For the ones in `SOLID_SHADERS` (`looks`) it is a mask for something
  else and the part is whole. `body` draws everything solid first and what one can look through after it.
- **The floor.** An animation keeps what it does not need yet below the ground (Lissandra's second ring of
  ice). A floor nobody sees hides it, as the map does in the game; seen from below there is none.
- **Effects.** The orb in Ahri's hand and everything her spells send out are effects: a definition in
  a `.bin.json` lists _emitters_, each of which sends out particles. The viewer plays them as the
  game does: the ones a skin always has, the ones an animation starts at one of its frames, and any
  the visitor picks from the list. They need files that are online for the newest live patch and PBE
  only (`_multi.bin.json`, `.scb`). What each field means comes from the
  [LoL Meta Wiki](https://meta-wiki.leaguetoolkit.dev). `effects.ts` is the state the components
  read. The rest is loaded once a model is on screen: `effects/player` and `effects/stage` say which
  effects are on the model now and where, tied to the viewer's clock. What plays them is in
  `src/lib/effects/`, because the map viewer has effects too:

  | Files                       | What they do                                                                        |
  | --------------------------- | ----------------------------------------------------------------------------------- |
  | `definition`, `values`      | an effect as the game's files describe it, and the curves its numbers are           |
  | `library`, `names`          | find a champion's effects, name them, and fetch what they are made of               |
  | `scb`                       | reads the plain meshes that particles can be                                        |
  | `simulation`                | the particles: born, moved, turned, gone. The same seed gives the same picture      |
  | `geometry`, `uv`, `painter` | what a particle looks like, and drawing them all in the game's order                |
  | `reach`                     | how much room an effect takes                                                       |
  | `space`                     | turns and places. **This folder stays left-handed**; the painter mirrors at the end |

  An effect can put a number on the pixels it covers, and another can ask for that number (`stencilMode`
  and `StencilReferenceId` or `stencilRef`): a mask, kept in WebGL's stencil buffer.

  Many effects and parts belong to a state: the glow of a blade that is drawn, wings that open when the
  champion walks. The game writes each state as a tree of conditions. `drivers` turns it into a function
  of the viewer's moment: which animation plays, how far it is, which parts are on. The champion there
  stands on their own, has learned every spell and casts nothing; a condition nobody knows does not hold.
  `states` is the list of them for one skin.

  Not drawn: effects that bend what is behind them, ones with a material of their own, and shadows and
  lights they throw on the model.

- **The portrait.** The game also draws a champion's face live beside their health bar, from the same mesh with
  other parts of it. What is only for that picture (`ApplyOnlyToAvatarMeshes`) is left out.
- **Tests.** `tooling/model/*.test.ts` build small files in each format themselves: Riot's files
  don't go in this repo. The real ones are checked with
  `node tooling/model/check-champions.ts [name ...]`, which reads every file of about 45 champions
  from raw.communitydragon.org at 5 requests a second. Run it when a patch changes a format;
  `--glb <folder>` also saves a `.glb` of each.

#### Pictures to take along (`lib/snapshot`)

The `Download` menu of both viewers (`components/TakeMenu`) makes a picture of what is on the stage with nothing behind
it, the animation as one file that moves, and the same as single pictures in a zip, for programs that cut videos. Its
rows (`TakeRows`) are loaded when the pointer comes near the button, and `snapshot` when the first picture is wanted.

| Files          | What they do                                                           |
| -------------- | ---------------------------------------------------------------------- |
| `snapshot`     | what is made, how large, and in which steps                            |
| `studio`       | draws the stage on something nobody sees, in pieces, and reads it back |
| `cutout`       | which part of what the camera sees is in the picture                   |
| `pixels`       | the colours as a file has them, and where there is something to see    |
| `timing`       | which moments of the animation, and how long each stays                |
| `paper`        | the canvas that the browser makes a still file of                      |
| `webp`, `apng` | put still files together to one that moves                             |
| `moving-type`  | which of the two the browser can do: Safari writes no WebP             |

- **The player lends its stage** (`lend` in `lib/viewer/player`). Its clock stands still until it is given back, and
  whoever has it moves the animation on. What is drawn is what the page draws: the camera, the parts that are on, the
  colour, the effects. The backdrop is a style of the page and the spot on the ground is left out.
- **First measured, then drawn.** A small picture says where the figure is, for a moving one all the way round, so its
  frame never changes. It has to be drawn from as many triangles as the large one (`asLargeAs`): from fewer the figure
  is thinner, and an arm was cut off. A camera that went closer keeps the edges of the stage.
- **In pieces.** Each piece of up to 512 pixels, 256 on a phone, is drawn twice as fine and made smaller, which smooths
  the edges, and is read when the card says it is done. So the page answers all the time, and only one picture is in
  memory at once. What is finished is a `Blob`, which the browser may keep on the disk.
- **Light.** What only adds light has colours and no strength, and no file can say that. It gets the strength of its
  brightest colour: on black it looks as in the game, and on white it is a tint.
- **Round and round.** Fire does not begin again with the animation. The effects go round once while it is measured, and
  the first pictures are mixed with those that would come after the last one.
- **No GIF.** It has 255 colours and no half clear pixels: every edge is a staircase, and a glow is a disc.
- **Changes in between.** Another skin, animation or part stops what is being made, as its button does.
- **Tests** are in `tooling/snapshot/`: the colours, the frame, the moments, and every chunk of the two files.

#### On a weak machine

A phone without a graphics card shows the same model. All of this is made in the page from the game's own files, so a
champion that comes tomorrow needs nothing. Only a model that moves on such a machine is drawn with less: at rest, and
with a card always, everything is there.

- **Pictures** (`pictures`) come as the server's small copies of 512 pixels first. A phone with a card then gets those of
  1024 and a computer the files themselves. The page closes each one once it is on the card, and asks for it again
  when the card has lost it.
- **Definitions.** The effects of all skins of a champion are in files with up to 18 MB of text. The worker
  `workers/definitions` goes through them as they arrive and hands on only what the skin names. `lib/ask-worker` asks
  a worker one question and ends it after the answer, so that its memory is free again.
- **Shorter lists.** Without a card the worker `workers/lists` folds edges until 12,000, 7500, 4500 or 3000 triangles are
  left (`folding`). They use the vertices that are there, so the card gets only the lists. The governor
  (`lib/viewer/pace`) picks one while something moves; at rest all triangles are drawn.
- **Never wait for the card.** Whatever asks it a question first waits for all it was given before, for seconds
  sometimes. `renderer` puts a mark behind each picture, and `player` draws the next one when the card has come to it.
- **What shows nothing** is left out while something moves: many layers are clear all over. `unseen` asks the card
  whether a call changed any pixel, and tries what did not again every few pictures.
- **Effects in a hurry.** While the model moves, a ribbon has no pieces shorter than three pixels, and only one emitter
  that was never drawn joins each picture, because the first time takes longest. An effect somebody picked is
  always whole.
- **Short turns.** Long work on the page stops every 8 ms for whatever else waits (`lib/turns`).

`node tooling/toaster/model.ts '/lol/latest/game/data/characters/ahri/?view=model'` measures it.

What this viewer and the next one share is in `src/lib/scene/`: reading bytes (`bytes`), sums with places
and turns (`matrix`), the numbers Riot has for names (`name-hash`), fetching with progress (`downloads`), a few at a time (`in-line`),
WebGL (`graphics`, `srgb`, `card`: whether a graphics card draws or the processor, `corner`: fewer pixels on the same canvas, and `unseen`: leaving out what shows nothing), the camera's projection (`view`) and what is in its sight (`sight`), putting a
`.glb` together (`glb-file`), and reading one (`glb-reader`) with what its materials say (`surface`).

### The lists of a game's things (`lib/file-library`)

A program on the server puts together what each game says about its things, `cdragon/<kind>/<language>.json` below a
version. The pages with lists read those files through `src/lib/file-library.ts`: each once, when a page needs it.

- **Light lists.** The largest files have a small one beside them, `cdragon/light-lists/<kind>/<language>.json`, with
  the fields that a list shows, filters by and searches in, and `"light": true`. A library reads it for the kinds in
  its option `light`. The types of the pages say what is in it (`ListedSkin`), and everything about a thing is another
  type (`Skin`, in `Whole`). A list that needs one more field has to get it on the server first.
- **Everything about one thing** comes from the short links when its page opens (`src/lib/one-thing.ts`).
  `restOf(kind, id)` is what such a page has to want besides, and `whole(kind, id)` what came. League's items and
  augments have links in another form, so their kinds have no `word` in `light` and a page of one reads the whole list.
- **The page stands before that.** While `isOutlined` (`src/lib/list-state.ts`) is true, a page shows what the list
  knows, the name and the picture, and has `.page-rest` below it, which is as high as the window. What comes later may
  only stand below what is there already.
- **Without them** nobody notices anything: where a version has no light list, and where the short links do not answer,
  the whole list is read. Try both with every page that is new.
- **Mistyped names.** Filters compare texts as `src/lib/fold.ts` writes them: without capitals, accents and apostrophes.
  When nothing is left, a list offers the name that was probably meant, "Did you mean Teemo?"
  (`src/lib/nearest-name.ts`). A list state has it in `nearest`; give it to `SideColumn` and to `NoMatch`.
- **A server that stays silent.** What a page waits for is asked with `fetchWatched` (`src/lib/fetch-watched.ts`) instead
  of `fetch`. After half a minute without a byte it fails like a lost connection, and the page can offer to try again.
- **Words.** A file can say what the ids in it are called, `"words"` (`src/lib/words.ts`): its order and its names come
  before those that a page knows. Only the order of League's rarities says nothing, as the game has none for them.

### What patches changed (`lib/changes`)

A program on the server compares every patch with the one before it, in all games: `/changes/<game>/<patch>.json` has
what a patch did, and `/changes/<game>/history/<kind>/<key>.json` what all of them did to one thing. The page
`?view=changes` (the extension `changes`) shows both, and the page of a thing ends with its own history.

- **One way to draw a change.** `components/ChangedParts` draws the parts of a thing that changed, `ChangeRow` one
  number or text and `ChangedSentence` its words. What they say is in `src/lib/changes/`: the shape of the files
  (`files`), names, values and signs. Their words are a dictionary of their own (`lib/changes/i18n/`,
  `loadChangeWords()`), the styles are in `styles/change-rows.css`. The extension has only what its own page needs.
- **On the page of a thing** `<ThingChanges game folder place />` is the last part. `place` is where the history is,
  `placeOf(kind, thing)`, and `state/history-place.ts` says it for games whose files name things in another way. A
  new kind of thing needs this one line on its page. The sheet has to be imported in the extension's `index.tsx`.
- **Nothing waits for it.** The history is asked for 700 px before the end of the page comes into the window. Most
  things have none, so a 404 is normal and the page says nothing. What draws a history, `ChangeHistory` with the words
  and the names, only loads for a thing that has one.
- **How much of it** is in `lib/changes/moments`: the patches up to the version of the page, on `pbe` those of the test
  server too, and at first the newest ones with ten changes together. A button shows the rest.
- What a version changed about the numbers of a weapon or an agent of VALORANT is another history
  ([The numbers of a VALORANT match](#the-numbers-of-a-valorant-match-agents)). An agent's page has both: its
  "Changed descriptions" are the texts.

Its tests are in `tooling/changes/`.

### The 3D models of the other games (`models`)

`?view=models` on a version of Teamfight Tactics, VALORANT, 2XKO or Legends of Runeterra lists its 3D
models, `&show=` picks another of the game's lists, and `&model=elise19` shows one. A program on the server
makes a `.glb` of each, with a list of all in `cdragon/models/models.json` and its light one in
`cdragon/light-lists/models.json`; the page reads them and plays the models in the viewer above. The lists, the filter and the addresses are the ones of the other pages with lists
(`src/lib/list-state.ts`). Under `src/extensions/models/state/`:

| Files                            | What they do                                                                           |
| -------------------------------- | -------------------------------------------------------------------------------------- |
| `games`                          | what a game says about its models (`Game`), and which games there are                  |
| `tft`, `valorant`, `two-xko`     | a game each: its lists, headings, names, links, animations, and the side to start from |
| `runeterra`                      | the same for its guardians and boards                                                  |
| `units`, `names`                 | TFT: which models are one unit, and what it is called                                  |
| `address`                        | the lists and the shareable address                                                    |
| `files`                          | what the lists of the models hold, and what the page makes of it                       |
| `library`, `lists`               | loads a version's models with the files that have their names; the lists of the page   |
| `details`                        | what the light list leaves out about the model on the stage: its animations            |
| `models`                         | the state the components read                                                          |
| `figure`, `motion`, `clips`      | a `.glb` as the player wants it: mesh and joints, an animation, the clips' names       |
| `light`                          | a model from its light files, as the player wants it ([Light models](#light-models))   |
| `arena`                          | where an arena is seen from, and which of its parts are off at the start               |
| `outfit`                         | the colour that is on, with its pictures                                               |
| `painter`, `surface-shaders`     | draws surfaces: metal, relief and glow, or painted colours                             |
| `light-painter`, `light-shaders` | the same two looks and League's, for a light model                                     |
| `painters`                       | which of the painters draws a model                                                    |
| `contours`                       | the line around a painted model: the way each vertex goes when the model grows         |
| `paints`                         | the swatch of a colour that the game has no picture of, from the model's own pictures  |
| `textures`                       | the folder of the version with the pictures that the model wears                       |

- **Another game** is a file like `valorant` and a line in `games`, its versions in `lib/models-url.ts` and
  the manifest, and texts for its lists and headings. The components ask the game and never which it is.
- **One unit, many models.** Elise is also a spider, a gun looks different at each level, and a fighter
  throws things. These are the tabs on the stage.
- **Two painters.** TFT's models are drawn as League's champions are (`lib/character/body`). A game with
  `hasSurfaces` has materials: `painter` lights them with a studio that turns with the camera, so that they
  look like the game's own pictures. What the file marks as unlit (2XKO) keeps its painted colours and gets
  a contour, which is the back of the same model, a little larger and in a dark shade of its colours. A game
  whose painted models have none says `hasNoContours` (Runeterra).
- **Flat things.** Runeterra's boards have a front and nothing behind it. A pose with `isFlat`
  (`lib/viewer/camera`) looks at them from far away, so that there is hardly any perspective, lets them fill the
  stage, and tilts them without turning them round.
- **The model does not wait for its animations' names.** The light list has what tells the models apart, `look` for the
  one that a model looks like, and `idle` for the animation that it starts with. What its animations are called and
  played for comes from the short links while the model loads (`details`), or from the whole list where they do not
  answer. Until then the model plays by the names in its own file (`clipsByName`), and the box beside it is empty: a
  list of those names would change under the pointer.
- **Colours.** All colours of a model are in its one `.glb` (`KHR_materials_variants`), so another one is
  there at once. `outfit` unpacks the pictures of a colour when the pointer comes near it, and keeps those of
  the last three. The address has it as `&colour=`.
- **Names.** For TFT, the set's file (`cdragon/tft/`) names the champions, and the lists of what players
  collect name the little legends and arenas, by the key of the model (`lib/tft-owned.ts`). VALORANT's, 2XKO's
  and Runeterra's come from the files of the same version by the id that the model has. Without these files the
  page still works, and shows the makers' name as words (`names`).
- **Monsters.** No file lists TFT's monsters. Their pictures are found in the folder that the model names.
- **Links to a model.** `components/ModelLink.tsx` asks whether the file is there before it shows, as the
  list of all models is too large for one link. Runeterra's files are named after the makers' names and not
  after the things: with `isListed` the link looks into its list, which is short.
- **Textures.** The makers' names of the folders are not the game's: Jett is "Wushu". A model says where its pictures
  are in the game, and `textures` makes the address of that folder out of it. The page links it once the site says
  that it is there, so a new thing needs nothing. A game only gives its makers' name for itself (`project`).
- **What is missing.** What could not be made has no `file` in the list: for TFT the page says so on the
  stage, and the others leave it out.

### League's skins (`skins`)

`?view=skins` on a patch of League has all skins, skin lines, icons, emotes, wards and prizes: a list each
(`&show=icons`), and a page for each thing (`&skin=103015&chroma=103016`). The server writes a file for each list and
language, `cdragon/<list>/<language>.json`. Its tests are in `tooling/skins/`.

- **What a skin has of its own**, its voice lines, its sounds, its recall and other animations, its effects, comes from
  the game's files. The field `own` of a skin in the list has it in short, for the chips over the list:
  `?view=skins&own=recall` is every skin with a recall of its own. `cdragon/skin-assets/<champion>.json` has all of it,
  with the skin that something is taken from, and the page of a skin waits for it (`state/skin-assets`).
- **Animations are not listed by name.** Those that begin with the same word are one link into the 3D viewer, and a new
  word is one more. Files that nobody knows a name for are only counted.
- **Older patches** say less: nothing before 8.2, and only the voice and the sounds before 9.7. What a patch does not say
  is not on the page. Links to sounds and models lead to `latest` where the patch has no such page.

### What players of TFT collect (`collection`)

`?view=collection` on a version of Teamfight Tactics since 18.7 has the little legends, arenas, booms, portals,
emotes and icons of TFT's own client: a list each (`&show=arenas`), and a page for each thing
(`&legend=chibiahri_base_classic&stars=2`) with its levels, its files, and the ways to its 3D model, its sounds
and its short links. The server writes a file for each list and language, `cdragon/<list>/<language>.json`, and
the page reads one, or its light list, when its tab is opened. Its tests are in `tooling/collection/`.

| Files                                 | What they do                                                                                       |
| ------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `lib/tft-collection.ts`               | which lists there are and since when, and what a key says: its look, its level, what kind it is of |
| `lib/tft-owned.ts`                    | names and pictures from the lists for other pages: the models, the sounds                          |
| `extensions/collection/state/address` | the tabs, the filters and the shareable address                                                    |
| `extensions/collection/state/files`   | what a list holds                                                                                  |
| `extensions/collection/state/library` | loads a list, and puts the levels of a legend or a boom together                                   |
| `extensions/collection/state/lists`   | the headings, the filters that have something to choose from, and what fits them                   |
| `extensions/collection/state/english` | the English names, loaded when somebody types on a page in another language                        |
| `extensions/collection/state/sounds`  | where the sounds of a thing are                                                                    |

- **Nothing is listed by name.** Species, groups, features and names are the files' own. A rarity has a word in
  `i18n/` (`rarity_<its key>`), and without one shows the makers' word. A filter is there when a list has
  something to choose from.
- **One thing has several levels.** Their keys differ only in the end (`_tier2`), and the page of a thing is at the
  key without it. It has the name of the first level that has one: some have none yet.
- **Before 18.7** there are no lists. The page says so and leads to the newest version, and `tft-owned` takes the names
  from League's client files for the pages about models and sounds.
- **Links to it** are `collectionPageUrl()`, on versions with `hasCollection()`.

### The interface of the game (`interface`)

`?view=interface` on a version of League or Teamfight Tactics has every small picture of the game's interface and, with
`&show=screens`, its screens. `&picture=<id>` is a page about one picture and `&screen=<id>` one about a screen, which
is drawn live from the game's own layout. `&part=<id>` marks a part of it. The server writes the files below a patch of
League, `cdragon/interface/`: `pictures.json`, `screens.json`, the words of each language, and one file for each
screen. Its tests are in `tooling/interface/`.

| Files                                 | What they do                                                                           |
| ------------------------------------- | -------------------------------------------------------------------------------------- |
| `lib/interface-url.ts`                | which versions have files, and where they lie                                          |
| `lib/mode-names`                      | what players call a game mode that the page has no word for                            |
| `extensions/interface/state/library`  | loads the two lists, each when a page needs it                                         |
| `extensions/interface/state/lists`    | the headings, the filters, and what fits them                                          |
| `extensions/interface/state/plan`     | where the parts of a screen stand on a wide monitor, and in which order they are drawn |
| `extensions/interface/state/opening`  | which parts show: as the game opens the screen, everything, or what the visitor picked |
| `extensions/interface/state/painter`  | draws the parts on a canvas                                                            |
| `extensions/interface/state/pictures` | the pictures of the open screen, and smaller copies of them                            |
| `extensions/interface/state/stage`    | the canvas on the page: when it is drawn again, and what moves in between              |
| `extensions/interface/state/pan-zoom` | fingers, mouse, wheel and keys                                                         |
| `extensions/interface/state/hit`      | which part is under a point                                                            |

- **Nothing is listed by name.** Screens, pictures and game modes are the files' own. A mode has a word in `i18n/`
  (`mode_<the makers' folder>`), and without one shows the makers' word. The same goes for the kinds of parts and the
  states of buttons.
- **Teamfight Tactics** has no files of its own: `tft/latest` reads those of `lol/latest`, and `tft/pbe` those of
  `lol/pbe`. Nothing in the files says which patch of League an older version belongs to, so those pages say that they
  have none.
- **As the game opens it.** Most screens are hidden in the files until the game needs them. `openedIn()` opens the
  largest scene of such a screen, and those of its closed scenes that have room beside each other. A screen of which
  nothing shows even then starts with everything.
- **One canvas.** The largest screen has a thousand parts. A canvas draws them in 4 to 17 ms on a slow machine, and
  needs no element for each. While a finger moves, only `transform` changes. The canvas is a quarter larger than the
  stage on each side, so there is something at the edges, and it is drawn again when the finger rests.
- **Large pictures cost time.** The browser needs five times as long for a picture that it makes much smaller each time.
  `pictures.ts` keeps copies of half the size, a quarter and so on, and the painter takes the one that fits.
- **What is not drawn** are particles, animations and the values of a match. A text without words in the files stays
  empty. The page says so below the screen.
- **Links to it** stand in the menu of tools and in the search box, on versions with `hasInterface()`.

### Finding a picture (`find`)

`?view=find` finds which file a picture is. Somebody gives a picture or describes one, and `/find` on the same site
answers with the pictures of ours that are most like it, of the newest version of each game. It opens in
a game, and on the home page for all of them. `&q=<words>`, `&like=<game>/<version>/<path>` and `&game=<id>` (or `all`)
are what is asked. A given picture is in no address, no storage and no log: only in the tab's memory. Its tests are in
`tooling/find/`, and the fire drill has an invented `/find` (`tooling/drill/find.ts`).

| Files                                | What they do                                                                               |
| ------------------------------------ | ------------------------------------------------------------------------------------------ |
| `lib/find-url.ts`                    | the page's address, for the pages that lead to it                                          |
| `lib/given-file.ts`                  | the picture in a paste or a drop                                                           |
| `extensions/find/state/finder`       | what is asked, the answer, and the browser's history of both                               |
| `extensions/find/state/address`      | reads and writes the address                                                               |
| `extensions/find/state/service`      | asks `/find`, and says why there is no answer. `SAME_FILE` is from where on it is the file |
| `extensions/find/state/answers`      | one question at a time: a late answer is dropped, a busy service is asked again            |
| `extensions/find/state/library`      | the last answers, so that Back asks nothing                                                |
| `extensions/find/state/given`        | the given pictures of this tab, each with its frame                                        |
| `extensions/find/state/open-picture` | opens a file upright and not larger than the page needs                                    |
| `extensions/find/state/frame`        | where the frame is, and how it is moved                                                    |
| `extensions/find/state/gestures`     | mouse, fingers and keys on the picture                                                     |
| `extensions/find/state/shrink`       | cuts out what is in the frame and makes it small enough to send                            |
| `extensions/find/state/over-page`    | the page over another one                                                                  |

- **Little is sent.** What is in the frame goes out with its longest side at most 512 pixels, never larger than it was:
  a small one as PNG with what is see-through, others as WebP or JPEG. It is asked again when the frame rests.
- **Only a given picture can be "the file".** Words and pictures of ours only find what is like them, so no answer to
  those stands first.
- **From the search over all pages** a picture goes to this page by a service (`FIND_PICTURE` in `lib/events.ts`), so
  that no extension that a visitor added hears of it. A new page could not be given the picture. So this one opens over
  the page that is there, which stays as it is and comes back with Back. An entry of the history made that way says in
  which load it was made (`pageOver`); after another load, `core/main.ts` loads the address instead.
- **Links to it** are "Similar pictures" next to a file (`fileActions`), on `ArtPage` and on a picture of the interface,
  and one row below the results of the search.
- **When nobody answers** the page says so, and nothing else on the site needs it.

### The map viewer (`map`)

`#/map/map11` flies over the League maps, from the files in `game/data/maps/mapgeometry/<map>/`:
Summoner's Rift with what each dragon makes of it, the Howling Abyss, every TFT arena. `&file=` names the
map, and the hash what was picked since: another map, its version, where the camera is. Under
`src/extensions/map/state/`:

| Files                            | What they do                                                                                 |
| -------------------------------- | -------------------------------------------------------------------------------------------- |
| `address`                        | the shareable address                                                                        |
| `mapgeo`, `vertices`             | read a `.mapgeo`: the meshes of a map, and single values of their vertices                   |
| `materials`, `grass`, `settings` | read from `.materials.bin.json` which picture a mesh wears, the bushes' colour and the light |
| `layers`, `arena`, `board`       | which meshes show: the dragons' versions and the baron's pit; the versions of a TFT arena    |
| `files`, `pictures`              | `loadMap`: all of the above for one map; then the pictures its meshes wear                   |
| `ground`, `flight`               | where the game is played, and the camera over it: drag, wheel, two fingers, keys             |
| `places`, `pin`                  | the towers, camps and starts one can fly to; the mark over one of them, or over a position   |
| `placements`                     | who stands on the map and where: turrets, monsters, animals, props                           |
| `things`                         | asks the worker `workers/things` for the list of what is on a map                            |
| `figures`, `group`               | `loadFigures`: loads them, each skin once; what such a group is                              |
| `stills`                         | the same for a weak machine: those near the camera, one after the other, standing still      |
| `crowd`                          | draws them: the largest in view first, until the machine has enough of them                  |
| `placed-effects`, `effects`      | the fires, waterfalls and lights of the map: where they are, and playing the ones in view    |
| `extras`                         | all of these together, within what the machine allows (`Allowance` in `lib/tiles/machines`)  |
| `clock`                          | when the next picture is due: all of them while the camera moves, 30 a second otherwise      |
| `way`                            | what a way of drawing a map can do. There are two:                                           |
| `tiled`                          | from its tiles ([Map tiles](#map-tiles))                                                     |
| `whole`, `renderer`              | from the game's own files, all of it at once, for a map that has no tiles                    |
| `instead`                        | what there is for a map that is too much for the machine                                     |
| `glb`, `colors`, `save`          | write what shows as a `.glb`, with the light in the vertices                                 |
| `glb-looks`, `glb-figures`       | its materials and pictures; the figures in it, in the pose they have                         |
| `names`                          | the maps of the patch and what they are called                                               |
| `weight`                         | how much of a map a device gets, and less of it after a crash                                |
| `viewer`                         | the state the components read                                                                |

- **Two ways.** A map is drawn from its tiles. Where there are none (404), it is drawn from the game's files, as all
  of them were before. That way holds a whole map in the memory, so a large one is not opened by itself on a phone
  or without a graphics card: the page says so, shows the minimap, and offers the `.glb` and a try. What is said
  below about files, light, bushes and pictures is about that way; for the tiles the server has done it all.
- **The file stays as it is.** Summoner's Rift is 92 MB of vertices (35 on their way here, nginx packs them).
  They go to the graphics card byte for byte; only the view mirrors them, as the game is left-handed.
- **Light.** The game paints the light on a map once, in pictures: their colours are the light from all
  around, their alpha is where the sun gets through. The shader adds the two up. The Rift has none: its
  light is in its textures.
- **Bushes** are grey in their own picture. Their colour comes from a small picture of the whole map, one for
  each dragon, which the data of the game mode names (`data/maps/shipping/map11/map11.bin.json`).
- **Versions.** A mesh is in one or more layers. On the Rift each dragon has one, and a mesh of the first
  layer also says whether it stays, leaves or appears when the map changes. Arenas have a base and four
  stages, and many hold both of their versions in one place, with a mask each (`StencilReferenceId`): a
  material without a picture writes a number, and others show only before or after it. A version is
  offered only when it looks different and has a board: the game brings some levelled-up boards itself.
- **Skies** of arenas are a picture with a colour laid over it, the way Photoshop's "overlay" does it.
- **Pictures** come through `/thumb/512/`, light through `/thumb/1024/` when a map has few of them: it wears
  up to 300 pictures. What shows now comes first, the largest before the rest. A mesh is grey until its
  picture is there. When raw does not have it a wall stays grey, and what the picture gives its shape
  (leaves, shadows) is left out.
- **Figures.** The `.materials.bin.json` also lists what stands on the map, each with a character, a skin and a
  place. They come after the map itself and in small pictures (512), and play the animation they have at rest.
  Every place of the same skin shows the same moment of it, so a pose is worked out once per picture. The dragon
  pit has one dragon, that of the version on screen; Baron has the other pit to himself. The switch
  `Characters` takes them all away.
  - _On a computer_ the nearest 48 groups move and the others stand still. One that is far away has a quarter of its
    triangles; the worker makes that shorter list (`lib/character/shorter`, `folding`).
  - _On a phone or without a graphics card_ all of them stand still, and only those are fetched that are large enough
    in the picture, one at a time and while the camera rests. The worker does the work and hands over what the card
    needs: the pose in the mesh, 1,500 or 4,000 triangles close by and 300 far away, pictures of 128 or 256 pixels.
    When their pictures take more than their share, those go that nobody has seen for longest.
  - Figures nobody can see are left out: boxes to click on, and skins that wear the game's blank picture.
  - The map comes first: the worker starts once the map stands, and goes a second after its last answer. When a map
    was too much for a machine, there are neither figures nor effects.
- **Effects.** The same file places the map's own effects (`MapParticle`): 340 on the Rift, up to 700 in an
  arena. Many arenas get their floor or their sky from them. `src/lib/effects/` plays them.
  - _Which ones._ Those that are there from the start. An effect that waits for something to happen
    (`startDisabled`, `Transitional`), hangs on the player's camera or belongs to a timer is left out.
  - _Which version._ Effects have layers like meshes. In an arena with a mask they also ask for the number
    of their version, so the renderer hands over the number that the version on screen would have written.
  - _How many._ Only effects in view that are larger than a dot, the ones that fill most of the picture
    first, 240 at most, and fewer on a weak machine. The room each takes is measured once, by playing it for a second out of sight.
    Every effect starts one and a half seconds in, so a fire burns when it appears. That is a lot of sums,
    so starting is spread over the pictures.
  - _When it is too much._ A slow computer plays half as many, and half of that again. When that does not
    help either, everything stands still, as it does for who asked for less motion.
  - The switch `Effects` takes them all away. On a phone and without a graphics card they are off until somebody
    wants them; then they come with small pictures.
- **Places.** `cdragon/maps/places.json` lists them for every map of a patch, and `cdragon/maps/<language>.json` has the
  names of the monsters. They come after the map, which needs nothing of them; the tab `Places` stays off for a map
  without any. A camp of a kind that nobody has seen before shows the name in the list.
  The switch `Places` writes their names over the map (`places=1` in the address), as many as fit beside each other,
  the camps first; a press on one flies there.
- **A position in the address.** `#at=9866,4414`, the game's x and z as a match has them, looks at that spot from close
  by and puts a mark over it. When the camera moves on, the mark stays in the address as `mark=9866,4414`.
- **`Download .glb`** saves what shows, with every picture in its full size: 10 MB for a TFT arena,
  42 for the Howling Abyss, 246 for the Rift. glTF has no second picture for light, so the light and the
  bushes' colour go into the vertices, which is coarser than the shader. Glows, shadows laid over the ground
  and tinted skies are left out. The figures are under one node, `Characters`: a mesh for each skin, in the
  pose it has at that moment and without its skeleton, and an object for each place it stands at. A box that
  is only there to be clicked on is left out. So are the effects: glTF has no particles.
- **Phones** keep the map only on the graphics card (`isSlim`): the pictures and the vertices as they came are
  dropped once they are there, which halves what the Rift takes. Saving it, or a card that lost it, reads the
  file again. After a crash the map opens lighter, see below.
- **Not drawn:** water that flows, meshes that bend what is behind them.
- `.mapgeo` files are online for the newest live patch and PBE only. Versions 13 to 18 of the format are read.
- **Tests.** `tooling/map/*.test.ts`, on a map of a few square tiles that they make themselves; `things.test.ts` is about the
  budget of the figures, `places.test.ts` about the places.

#### VALORANT's maps and 2XKO's stages

`?view=map` on a version of VALORANT or 2XKO, with `&map=ascent` for one of them, shows maps that one flies over,
or walks through at the height of a player's eyes. They are drawn from tiles ([Map tiles](#map-tiles)); the
`.glb` in `cdragon/models/`, where `maps.json` lists them all, is only there to be saved. The frame, the list, the
bar and the clock are those of League's maps; `worlds.tsx` is loaded only for these two games. Under
`src/extensions/map/state/world/`:

| Files                       | What they do                                                                         |
| --------------------------- | ------------------------------------------------------------------------------------ |
| `games`                     | what a game says about its maps (`WorldGame`), and which games there are             |
| `valorant`, `two-xko`       | a game each: headings, names, how a map is looked at, where one may go               |
| `maps`                      | the maps of a version under their headings                                           |
| `address`                   | the shareable address: the map in the query, the camera in the hash                  |
| `overview`                  | the camera that shows the whole: `flight`, or the model viewer's in front of a stage |
| `walk`, `floors`, `landing` | walking; what one stands on; where one comes down and which way one looks            |
| `glide`                     | the way from one camera to the other                                                 |
| `callouts`                  | where the ground is at a callout, which may be on the roof over its place            |
| `labels`                    | puts the callouts where they are on the picture                                      |
| `viewer`                    | the state the components read                                                        |

- **Light** is in the vertices, times the picture. There are no lamps, shadows or reflections.
- **Scenery** round a map would lie over it from high above, and shows from 30 metres down.
- **Walking.** Nothing is in the way. The feet follow the highest floor that is no more than a step above
  them, and keep their height where there is none. One comes down at a callout, or beside it when that is a
  corner, and looks to where the most is to be seen.
- **History.** Coming down is a new page, so Back goes up again; from one callout to the next is not.
- **A map without tiles** (404) says the same as a version without maps. There is no second way of drawing.
- **Another game** is a file like `valorant` and a line in `games`, `WITH_WORLDS` in `index.tsx`, its versions in
  `lib/models-url.ts`, and texts.
- **A new map** needs nothing here. The list is `cdragon/models/maps.json`. A map's file lies among those of the
  models and has their button; the page of the models sends the visitor on when that list has the file (`isMap` in
  `lib/models-url.ts`).
- **Tests.** `tooling/map/worlds.test.ts`.

#### Map tiles

Ascent has over three million triangles and 200 MB of pictures; a phone that was given all of it closed the page.
So a map is cut into a tree of small pieces, and a picture gets as many of them as the machine can draw.
What a picture costs depends on the machine and never on the map. Nothing here knows which game a map is from.

**The files** are made ahead, on the server, and lie in `cdragon/tiles/<map>/`. `tree.bin` keeps its name; the
others have a hash in theirs and never change. All numbers are little-endian, everything packed is raw deflate.

| File              | What is in it                                                                                                        |
| ----------------- | -------------------------------------------------------------------------------------------------------------------- |
| `tree.bin`        | the table of all pieces (box, error, triangles, children, place in the file) and of all pictures                     |
| `pieces.bin`      | the pieces, those at the top first: the first 64 at most are the whole map                                           |
| `etc.bin, bc.bin` | the same pictures twice, as blocks that phones or computers read as they are; the small levels of all pictures first |
| `walk.bin`        | the floors, and which pieces somebody sees from which 2 metres of them                                               |

A piece has 2,048 triangles at most and stands for the two below it, more coarsely; its error says by how many
metres it is off. Corners that it shares with the piece beside it stay where they are, so pieces of different
levels meet without a gap. The scenery far behind a map is a tree of its own.
`tooling/map/tiles-file.ts` writes such files for the tests, which shows the format in short.

**On the page**, `src/lib/tiles/`:

| Files                 | What they do                                                                                               |
| --------------------- | ---------------------------------------------------------------------------------------------------------- |
| `tiles`               | a map from opening to closing: chooses, asks for what is missing, draws                                    |
| `choice`, `heap`      | the piece with the largest error on the screen gives way to the two below it, until the triangles are used |
| `sight`, `hidden`     | what is out of the picture, and what walls hide (`walk.bin`); both cost nothing                            |
| `shelf`               | the memory of the pieces, in pages of 256 vertices                                                         |
| `stacks`, `places`    | the memory of the pictures: texture arrays with a fixed number of places for each size                     |
| `plan`                | puts everything with the same look and texture array in one list, the nearest first                        |
| `renderer`, `shaders` | the card: one call for a list                                                                              |
| `card-pictures`       | the stacks and the small levels as textures, for maps and models                                           |
| `machines`            | how much memory there is, and between what the governor chooses                                            |
| `rest`                | whether the camera is on its way or rests, and how long the pictures take on its way                       |
| `reader`, `protocol`  | the messages to the worker and back; an extension starts the worker (`startWorker`)                        |

**In the worker**, `src/workers/tiles/`: `loads` fetches the most important thing first, and what lies close to it
in the file with it; `inflate`, `piece`, `pictures`, `blocks`, `tree-file` and `walk-file` unpack; `buffers` keeps
the memory for that, which goes to the page and comes back.

- **Memory** is asked for once, when a map opens, and never grows. What matters least from where the camera is
  makes room (`shelf`, `places`): not what was used the longest ago, because that is what one sees next when one
  turns round. Buffers go round between page and worker, and a picture leaves no garbage behind.
- **Never a hole, never twice.** A piece gives way only when both below it are there. Until then it stands in for
  them, and the first pieces and the small levels of all pictures stay for good.
- **Few calls.** The page writes the corners of all chosen triangles into one list for each look (solid, with holes,
  see-through) and texture array: 7 to 10 calls for all of Ascent.
- **The governor** (`src/lib/viewer/governor.ts`, the models have it too) watches how long pictures take that follow each other. It goes down as far as it has to at once
  and up in small steps, and does not try a step again soon that was too much. It starts low on a phone and
  without a graphics card. A phone that saves its battery never draws more than 30 pictures a second, so that pace is
  not taken for a slow one.
- **When nothing moves** the picture gets sharp in three steps, and then nothing is drawn. The camera rests (`rest`)
  when it has not moved for 100 ms **and** two pictures in a row showed the same. The time alone is not enough: a
  slow machine takes longer than that for one picture, so between two moves of a finger it would draw a sharp one,
  which takes longer still.
- **Fewer pixels** are drawn into a corner of the canvas, which is then shown larger. For a canvas of another size
  the page would have to wait until the card has drawn all that it was given before.
- **Requests.** A browser lets only one request at a time through its cache to the same file, and all parts of a map
  are in a few files. So while one is on its way there the others go round the cache.
- **Without a graphics card** Chrome draws with the processor. There every pixel is what costs, so there are fewer
  of them while something moves, no smooth edges and no blending between levels.
- **After a crash** the map opens with the least there is (`guard`): a phone that closes a page does it without a
  word, so while a map is in sight the tab remembers it.
- **`npm run toaster`** measures all this on a machine as weak as can be: two processor cores, no graphics card, the
  screen of a phone. It takes about a minute and says for each callout how many pictures a second there are, how
  long the longest task was, what was fetched and how much memory the page takes more than the same page without a
  map. Run it when the computer has nothing else to do; it says how much others used of the two cores.
- **Trying it** needs the files: `TILES=<folder> npm run dev` takes them from `<folder>/<game>/<map>/`.
- **Tests.** `tooling/map/tiles.test.ts` (choosing, memory, governor), `rest.test.ts` (when the camera rests) and
  `tiles-worker.test.ts` (files, unpacking, fetching).

#### Light models

Yuumi's arena has 470,000 triangles, and drawn from its `.glb` it took 190 MB in the page and 200 where it is drawn.
So beside its `.glb`, which is what one saves, a model has light files, and the page draws those. The first 0.3 MB
are enough for it to stand and move; everything finer comes when it shows. A model without light files (404), or with
some that the page cannot read, is opened from its `.glb` as before.

**The files** are made ahead, on the server, and lie in `cdragon/light-models/<key>/`. `model.bin` keeps its name; the
others have a hash in theirs and never change. All numbers are little-endian, everything packed is raw deflate.

| File              | What is in it                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------ |
| `model.bin`       | the table (`LightModel` in `lib/light-model/protocol.ts`), the joints at rest, and the shortest list         |
| `shape.bin`       | the longer lists, each with the vertices that no shorter one has                                             |
| `clips.bin`       | the animations, each packed by itself                                                                        |
| `etc.bin, bc.bin` | the pictures as blocks for phones (to 512 pixels) and computers (to 256), as those of the [maps](#map-tiles) |

- **`model.bin`** starts with four numbers of 32 bits: `LITE`, how long the table is, how long it is packed, and how
  long the first list is packed. The table has the length of its JSON, the JSON, and 26 numbers for each joint.
- **A list** has triangles for the whole model. The last one has all of them, the others about a third, a tenth and a
  thirtieth, and for a place a ninetieth. What a pose moves counts in that as much as what one sees at rest, so
  elbows keep their corners. Each part says for each list how far it is off (`errors`).
- **A vertex** has 16 bytes, or 28 with joints (`VERTEX_OFFSETS`). In the file each byte lies beside the same one of
  the next vertex, as the difference to it. An index says how far it is behind the first vertex not named yet.
- **An animation** has two bits for how each joint is moved, turned and scaled: as at rest, the same in every frame,
  or changing. What changes has 16 bits a frame, as the difference to the frame before.
- **The finest pictures** are not in there a second time. A computer reads them from the `.glb` by their place in it
  (`finest`), as long as the `.glb` has the size that the table says; a phone does without.

`tooling/models/light-file.ts` writes such files for the tests, which shows the format in short.

**On the page**, `src/lib/light-model/`:

| Files       | What they do                                                                                        |
| ----------- | --------------------------------------------------------------------------------------------------- |
| `protocol`  | what stands in the files, and the messages to the worker and back                                   |
| `reader`    | opens a model, and hands on what the worker sends                                                   |
| `detail`    | which list each part is drawn from: the one that is off by most gets a longer one, until none shows |
| `triangles` | the vertices and the lists on the card                                                              |
| `pictures`  | the pictures on the card, in the stacks and places of the map tiles                                 |

The worker `src/workers/light-model/` unpacks (`model-file`) and fetches with the queue of `workers/tiles`.

- **The effort** of a picture (`lib/viewer/pace.ts`) is a number of triangles and of pixels. The governor changes both
  while something moves. Once all stands still for a moment the picture gets sharp, and then nothing is drawn.
- **Memory** for the pictures is asked for once: 24 MB on a phone, 10 without a graphics card, 192 on a computer.
- **A card that loses everything** gets the model again: the page keeps no copy of it, so the worker reads it anew.
- **After a crash** a model opens with the least there is, as a map does (`lib/viewer/guard.ts`). That holds for
  League's champions too: `player` keeps the note in the tab.
- **`node tooling/toaster/model.ts`** measures a model's page as `npm run toaster` does a map's.
- **Trying it** needs the files: `TILES=<folder> npm run dev` takes them from `<folder>/<game>/light-models/<key>/`.
- **Tests.** `tooling/models/light.test.ts`.

### Embedded views (`src/embed`)

`embed=1` in the address of a 3D view (`?view=model`, `?view=models` or `?view=map`) shows only its
stage, for an `<iframe>` on somebody else's page. The words of the address are in
`lib/embed-address.ts`, which reads them, writes them, and writes the line of HTML.

**How it starts.** nginx sends a folder with `embed=1` in its address between `embed/nginx-before.html`,
the usual page up to the end of the boot script, and an empty `embed/nginx-after.html`. (With the usual
page, as the dev server sends it, the frame works too, but the browser has begun to load the site's
files before the script runs.) The boot script (`src/boot/embed.ts`) sees the word and writes a `<body>` with a hidden `<plaintext>`, so that the browser takes the rest of the page as
one text: no list, no core, no tag script. It sets the background, `robots: noindex` and the canonical address of the full page, and
waits for the frame to come on the screen (an `IntersectionObserver`, which knows about the page
around the frame). Then it loads `embed.*.css` and `embed.*.js`. The `<body>` has to come from the
parser (`document.write`), because a browser draws nothing before it has read one. `window.stop()` would
end the page sooner, but a frame that was stopped never tells the page around it that it has loaded, and
a page that shows a spinner until then would show it for ever.

**A bundle of its own.** `tooling/plugin/embed.ts` builds `src/embed/main.tsx` before the site, one
after the other, since both at once need more than 4 GB. The build fails when a file of core gets in.
What the views need of the site is passed to them (`lib/embed-view.ts`: `ViewHost`, `StageOptions`), so
the same viewer code runs in both.

**Another view.** An extension with a file `embed.tsx` can be embedded; its view has the extension's
name. It exports `open(host)`, which returns an `EmbedView`: a name, a status, the stage, and what the
controls can do. Nothing else lists it.

**What a frame does by itself** (`src/embed/state/`):

- `sight.ts`: off the screen or in a hidden tab nothing is drawn (`lib/viewer/frames.ts`). After 20
  seconds the canvas goes too, because a browser has only some 16 WebGL contexts for all frames. It
  comes back with the camera, the animation and the picks it had.
- `lib/gestures.ts`: the wheel belongs to the page around it until somebody presses into the frame. One
  finger scrolls that page; it turns a model only sideways (`touch-action: pan-y`), and a map takes two.
  The small maps in the details panel of a phone do the same.
- `address.ts`: what is picked goes into the address of the link to the full page, not into the
  history of the page around the frame.
- `lib/viewer/device.ts`: a frame narrower than 640 px gets the budget of a phone.
- `sandbox.ts`: in `<iframe sandbox="allow-scripts">` the page has no origin. Storage throws, which
  `lib/store.ts` and `lib/viewer/guard.ts` live with, and no worker starts from a file of the site, so
  a small script of the page's own imports it. There the browser asks for our own scripts across
  origins: `/.theme/` has to answer with `access-control-allow-origin: *`.

**The sheet** that hands out the line is the extension `embed`. A button with `data-embed`
(`components/EmbedChip.tsx`) opens it. While it is open, the stage behind it rests, and its preview is
the real embedded page. It writes the address of the edition that the visitor is on.

The drill opens an embedded page of every kind with invented things.

### Voice lines (`sounds`)

`?view=sounds` plays what the characters of a game say, its effects and its music, and offers them for
download. It is two pages with one player (`state/player.ts`) and one look of the rows
(`components/SoundGroups.tsx`), because the sounds come in two ways. Its tests are in `tooling/sounds/`.

**League**: `?view=sounds&champion=ahri&skin=14`. The recordings come from a service of ours, on this site
under `/sounds/`, which reads them from the game's archives. Only the newest patches and PBE have them.

- The state is `state/sounds.ts`, the components are `Sounds*.tsx`.
- `state/moments.ts` turns the game's name of an event into a group and a title: `Kill3DYasuo` is
  "Yasuo" under takedowns.
- The strip of skins (`src/components/SkinStrip.tsx`) and the skins' names
  (`src/lib/champion-skins.ts`) are shared with the 3D viewer. The call to the service
  (`src/lib/service.ts`) is shared with the search inside files.
- Other pages link here with `soundsUrl()` (`src/lib/sounds-url.ts`).

**VALORANT, 2XKO, Teamfight Tactics and Runeterra**: `?view=sounds&list=wushu&lang=ja_jp`. Each version has
lists of its sounds beside its files, `cdragon/sounds/index.json` and one for each agent, fighter, champion,
card, arena and so on. A line of a list has its recordings by language.

- The state is `state/catalog.ts`, the components are `Catalog*.tsx`, and all of it is a chunk of its own
  (`catalog.tsx`), so that League's page does not load it.
- What is different in each game is in `state/games.ts` (the groups of the side column, the order of the
  moments) and in `state/valorant.ts`, `two-xko.ts`, `tft.ts` and `runeterra.ts`, which name the lists and say what a line
  is: at which moment, about whom, for which skin. A new game with such lists needs one more of these.
- `state/recordings.ts` plays and saves a recording. Most are files. Some are a place in a zip file, of
  which it asks the server for only those bytes.
- A conversation is one entry with two parts, the second from the other one's list.
- The levels of a Runeterra champion, its other forms with a voice of their own and its skins are the strip that
  a fighter has for its skins. The index names them, so the strip has its place before the list is there.
- A name in another language is found too where the version has `cdragon/sounds/names.json` (Runeterra). It is
  loaded only when nothing has the typed name in the reader's language.
- "Download all" (`state/saving.ts`, `state/zip-file.ts`) makes the zip in the browser, of what the filters
  leave.
- Other pages link here with `soundListUrl()` when `hasSoundLists()` (`src/lib/sounds-url.ts`). A little
  legend or an arena is found by its number too, a champion by the code of each of its cards.
- Where only the index says whether a thing has sounds, `components/SoundsLink.tsx` with `lib/sound-lists.ts` is the
  link: on the pages of little legends, arenas, cards, guardians and boards.

### The numbers of a VALORANT match (`agents`)

`?view=agents` has three pages about numbers beside its lists: `&show=numbers` (all weapons in a table, or a few
side by side), `&show=rules`, and `&show=patches` with `&patch=13.06` for what one version changed. The pages of
a weapon and of an agent have their own numbers and history. Its tests are in `tooling/agents/`. A fourth page of
this kind, `&show=missions`, has the weekly missions of today's act (`state/missions.ts`), and the page of an act
those of its weeks.

- The numbers of a version are in its own `cdragon/weapons`, `agents` and `rules.json`. The history is only in
  `val/latest/cdragon/history/`: `lib/match-numbers.ts` reads it, for the page of changes (`changes`) too. On
  another version the pages say so. What a file does not have is left out: no zero stands for it.
- `state/kills.ts` works out the shots to kill. A hit first uses up the shield, which takes a percent of it.
- **A new number** of the files shows by itself, with the name that the files give it. To give it a word in every
  language, add `n_<its key>` to `i18n/`. To say whether more of it is good for the player, add its key to
  `MORE` or `LESS` in `state/worth.ts`; leave it out when that is not certain.
- **A new rule** needs its unit in `state/facts.ts` when most of its group have another one.
- **A new column** of the table is an entry of `WEAPON_NUMBERS` in `state/weapon-table.ts`. The comparison has
  it too ([Tables of numbers](#tables-of-numbers)).

### Tables of numbers

League's champions and items (`?view=numbers`), the champions of a TFT set (`?view=tftset`) and VALORANT's weapons
(`?view=agents&show=numbers`) show as a table to sort, or a few of them side by side. All of them have the same parts:

- `src/lib/number-pages.ts` is the address: `&as=table&sort=-health` and `&as=side&compare=ahri,syndra`.
- `src/lib/number-table.ts` sorts, and finds the best value of a row. A `NumberColumn` reads one number of a thing
  and writes it. It says too when less is better, and when some numbers cannot be compared.
- `NumberForms` (`src/components/`) is both forms with what narrows the list down: a view gives it its things and
  columns. `NumberTable`, `NumberSides` and `NumberPicks` are its parts, the styles are in `styles/number-table.css`.
- Only the rows in sight move while a table is sorted (`src/lib/moving-rows.ts`).
- **A long table on a slow phone.** A press changes the rows in sight first and the others after them
  (`src/lib/rows-in-turn.ts`). Only the rows near the window are laid out in full (`src/lib/near-rows.ts`). In them the
  names and the buttons at the right are pinned to the table itself, outside of the box that scrolls sideways: sticky
  ones would be a layer each. Their pictures come in groups (`src/lib/pictures-together.ts`), because each arrival paints
  the whole table again. Measure with real touches and look whether the page moved: a table that stands still looks
  smooth too.
- A style rule must not end in a bare `td`, `tr` or `th` after a `:has()`. The browser would look at every cell of these
  tables again with each change on the page.
- **A new list** needs a function that makes the rows and one that makes the columns: `champion-table.ts` and
  `item-table.ts` in `numbers/state/`, `champion-table.ts` in `tftset/state/`.
- **A new stat** of the files is a column by itself when at least three things differ in it (`telling`). In fewer, only
  a comparison of those things has it. Its place in the table is in `ORDER` or `STATS`; without one it comes last.
- **Without pages and comparison** `NumberTable` stands alone: the frame data of 2XKO's fighters is on the page of each
  (`fighters/state/frame-table.ts`), in the order of the game until somebody sorts it. Its file comes with the page, and
  what is below the table waits for it.
- What an item's stats are worth is worked out from the same patch's shop: the cheapest item with this stat and
  nothing else is its price. There is no list of such items.

Its tests are in `tooling/number-table/`, `tooling/numbers/tables.test.ts` and `tooling/tftset/champion-table.test.ts`.

### Added extensions (`store`)

`?view=extensions` is the page where a visitor finds small extensions other people wrote and adds them
with a click. Their code is in a repo of its own and is served from `ext.communitydragon.org`: a list
(`registry.json`) and, for each version, files that never change. Under `src/extensions/store/`:

| Folder        | What it holds                                                                                                                                             |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `page/`       | the Extensions page, a chunk of its own                                                                                                                   |
| `state/`      | what was added, the registry, updates, developer mode. `hosts.ts` has the two addresses to change                                                         |
| `sandbox/`    | runs the added ones: the line to each (`connection`), what a message may be (`check-message`, `check-kit`, `addresses`), what happens with it (`session`) |
| `kit/`        | draws what they send                                                                                                                                      |
| `components/` | the boxes around that, one for each place                                                                                                                 |

**Why the code of strangers can do no harm.** Nothing of it runs in the page.

1. It runs in a worker, inside a hidden `<iframe sandbox="allow-scripts">`. That gives it an origin of
   its own that is nobody's: no cookies, no storage, no way to this page or to another extension. The
   worker is there so that an endless loop blocks neither the page nor the frame.
2. The frame's policy lets in one script, its own, and only the sites its manifest names. Without any,
   it has no network at all. The server sends a second policy with the frame, so opened by itself it is
   a sandbox too.
3. It speaks to the page over one `MessagePort`, which the page hands to the frame once. The page never
   listens to window messages, so nobody else can speak for it.
4. A message is text. Its size and rate are limited, and each field is checked (`check-message.ts`).
   One that breaks the rules, floods or hangs ends the extension: its frame is gone and the visitor is
   told why.
5. What it draws is plain data (`protocol.ts`, "the kit"). `check-kit.ts` copies only the fields it
   knows, and preact writes them as text. There is no HTML, class or style to send, and a link or a
   picture can only be ours.
6. It never reads a file itself. The page does that for it, only from our own file hosts and without the
   visitor's sign-in. Copying, saving a file and opening a page work only as the answer to a click, one
   for each click.

`sandbox/protocol.ts` is the contract. It exists word for word in the extensions repo
(`sdk/protocol.ts`): change both. That repo also has the browser tests, with an extension that tries
all of the above. `tooling/store/*.test.ts` test the checks alone.

**What it costs a page.** Without any added extension: one look at `cd.added`, in core's table of
start conditions. With some: `store` starts when the page is idle, first asks the registry whether a
version was pulled, and then loads the frames. The room they take is remembered (`cd.xh.*`) and kept
free from the first paint (`#dw` in `details.css`, the path bar in `boot/crumbs.ts`), so nothing moves
when they arrive.

**Where they run.** On the home page and in the folders of the games the site lists (`mayRunHere` in
`sandbox/page-facts.ts`).

**Updates.** A new version that asks for nothing more replaces the old one by itself. One that wants
more waits for a yes. A version that was pulled is turned off (`state/updates.ts`).

**Trying one that is not published.** The Extensions page has a developer mode that loads one from
`http://localhost:<port>`. To use another list than the live one:
`VITE_EXTENSIONS_HOST=http://127.0.0.1:<port> npx vite build`.

### Dev and build

Run these in `themes/explore/`, or from the repo root with `-w explore` (`npm install` once, at the
root). The README lists them.

`tooling/dev.ts` serves `/.theme/*` from `dist/` and proxies everything else from UPSTREAM. Listing
pages get their `<h1>...</table>` cut out and wrapped in `dist/nginx-before.html` and
`dist/nginx-after.html`, as nginx does. There is no HMR, because production has none; reload after a
rebuild.

### Sizes (brotli 11)

`npm run build` ends with a report of every file's size (`tooling/size.ts`, with
`shared/tooling/size.ts`). Nothing in it fails the build. To see what a change costs, save a report
before it and compare after:

```sh
node tooling/size.ts dist --json before.json   # before the change
npm run build && node tooling/size.ts dist --compare before.json
```

What the report showed on 2026-11-30:

| What                                                                                    | Size                         |
| --------------------------------------------------------------------------------------- | ---------------------------- |
| **critical path** (the listing page with boot and sprite, the core CSS and the core JS) | 25.2 KB                      |
| core JS (`core.*.js`)                                                                   | 5.2 KB                       |
| core CSS (`core.*.css`)                                                                 | 9.8 KB                       |
| blocking dictionary, per language                                                       | 2.1-2.6 KB                   |
| notice and status page strings (`.n.`)                                                  | 0.5-0.7 KB                   |
| lazy dictionary (`.x.`)                                                                 | 3.6-4.8 KB                   |
| largest chunks                                                                          | worker 11.0 KB, land 10.6 KB |

The critical path is on every page, so it is where bytes matter most. Core JS carries the host and
every compiled manifest (`virtual:cd-extensions`), plus Vite's list of chunk files
to preload, so adding a chunk moves it by a few bytes. The images (webp, hashed) load only where
they show.

### Known gaps

- **Game data still in code.** The details, grid, cdn and docs code still name game folders,
  paths and fields. The landing's main-game-only parts are gated on the main game (`main`), not on a manifest
  field.
- **Settings** lists every extension and game with a switch, but not the settings an extension
  declares (`contributes.settings`). The extensions' names and descriptions are not translated yet
  (`ext.<id>.*`), so they show in English.
- **Run-time extensions** (`window.CDE`) come from the tag script nginx adds before `</head>` on
  every page (`https://s.communitydragon.org/l.js`, not in this repo; Support us is one). They run
  with the page's full rights, so only our own code comes this way. Other people's goes through
  `store` ([Added extensions](#added-extensions-store)).
- **Search** still finds files only. Other sources (a hook that lets extensions add results) are
  not wired.
- **Sort and the virtual list** are plain DOM code, not Preact.
- **Deploy** never deletes old hashed assets (the install adds `v5/` first, then swaps the pages),
  so `/srv/theme/client/v5` grows with each deploy's changed files.
- **JS off is light only.** A `prefers-color-scheme` copy of the dark tokens would cost about
  0.3 KB brotli.

### A folder as one zip (`details`)

"Download folder" in the details panel fetches `/zip/<folder>.zip`, which a service of ours makes
while it is sent. The button first asks for `/zip/<folder>.json` (how many files and bytes), so a
folder over the service's limits (10,000 files, 2 GB) gets a sentence instead of a failed download.
See `src/extensions/details/state/folder-zip.ts` and `src/lib/zip-url.ts`.

### The short link of a file (`details`)

"Short link" in the details panel is the file's link on cdn.communitydragon.org. The CDN says
which one that is: the panel asks `/links/<game>/<version>/<path>` there (cdn.communitydragon.cn on the
Chinese site) for the selected picture, sound, video or TFT model, and shows the first link of the
answer. No file names are matched here, so a new route of the CDN shows up by itself. The block is the
last one of the panel and keeps its room while there is no link, so nothing moves when the answer comes;
it stays empty when the file has none or the CDN does not answer. See
`src/extensions/details/state/cdn-link.ts`.

### All short links of a thing (`cdn`)

`?view=cdn` finds anything of the five games by its name and shows every link that cdn.communitydragon.org
has for it. Nothing on the page is a list of links written by hand:

- **The links** come from the service's own `/openapi.json` (`state/service-links.ts`): the ones for this
  game, with what they lead to, their parts and their languages. One that is new there shows here by itself,
  with the service's English words until `i18n/` has some for it (`components/words.ts`).
- **The things** come from the lists that the other pages use: `cdragon/names/`, `cdragon/collectibles/` and
  the files of League's client (`state/library.ts`), in the language of the page and in English.
- **Which of the links a thing has** (`state/thing-links.ts`) is read from its data, `…/<kind>/<id>/data`: the
  field that has the file must have a value. A link that no table knows is asked for with a HEAD request, and
  shows only when the service has it.

What is different per game is data in `state/games/<game>.ts`: the lists with the names, the field behind each
link, and the page of the thing on this site. A kind that is new in a game needs a line there and its name in
`i18n/`. `lib/short-links-url.ts` has the addresses for the pages that link here (`ShortLinksChip`).
