# Explore theme: how it works

Everything is client-side. nginx and the server need no changes. The extension system has a guide
of its own: [src/extensions/README.md](src/extensions/README.md).

## 1. How a page is built

nginx (fancyindex) writes every directory page in three parts:

```
/.theme/nginx-before.html   <head>, nav, hero, notice, sidebar, pathbar, toolbar ... ends with <h1 id=path>
fancyindex output           /lol/latest/foo/</h1><table id="list"> ... </table>
/.theme/nginx-after.html    <script>CD.enhanceListing()</script>, empty state, footer, toast, AdSense
```

The sources are in `src/pages/`, in the convention both themes share (`shared/tooling/pages.ts`,
[root README](../../README.md#pages)): `_layout.html` is the frame every page shares,
`_listing.html` the listing (cut where its `<!-- listing -->` marker is into the two files above),
`index.html` home, and `_404.html` and `_500.html` the status pages. What they include (the SVG
sprite, the status pages' cards and their style) is in `src/parts/`. `tooling/plugin/pages.ts`
builds them. It:

- puts each page in the layout and each part where its include is;
- inlines the minified boot script;
- writes in the hashed CSS and JS URLs and the image URLs (`%img:name%`);
- expands each `%games%…%/games%` block once per game;
- removes the whitespace between tags.

Home is written as `pages/index.html` (and as `home.html`, which the vhost serves for now), the
status pages as `404.html` and `500.html`, and `pages.json` lists every page file for the deploy.
nginx sends a status page at the address that failed (its `error_page`, see the
[root README](../../README.md#status-pages)). The page sets `window.CDS` to its status before boot
runs, so the page type is `nf` on both and `CD.status` says which; the 404 runs the `nf` extension (the
closest folder that exists), the 500 offers a retry of the same address and home.

**What runs, in order**

1. **The boot script** (`src/boot/`, inlined in `<head>`, 4.7 KB brotli) runs before `<body>`
   exists. It is bundled from small modules, run in import order (`boot.ts` lists them):
   - `prefs`, `route`: the theme, the saved display prefs, the path, the game root, the page type
     and view, and the extensions that are off;
   - `classes`: the `<html>` classes (`js`, `dark`, `pt-home|pt-game|pt-dir|pt-nf`, `g-<game>`,
     `vw vw-<view>`, `p-compact`, `p-noart`, `nn`, `x-<id>` for each extension that is off), `--g`
     (the game colour) and the hero art preload;
   - `locale`: the language, and on non-English pages the blocking dictionary (§4);
   - `cd`: `window.CD`, whose helpers the shell's small inline `<script>CD.fillHero()</script>` calls use.
     `h` fills the hero, `s` the search labels, `v` the version pills, `c` the breadcrumbs, `e`
     the listing.
2. **`CD.enhanceListing()`** is the first thing in nginx-after.html. It runs once on the finished table. It marks rows
   (`up`, `d`), splits extensions into `span.x`, formats dates, counts rows, and sets `big` above
   3000 rows.
3. **Core** (`src/core/main.ts`, the only module script, deferred) adds behaviour only. Each concern
   is a module, run in import order:
   - `edge`, `nav`, `scroll`: the nav's state on scroll and the phone's edge-to-edge strip;
   - `theme`: the theme toggle;
   - `popover`: menu placement;
   - `filter`: the toolbar filter;
   - copy URL, the notice, recent folders;
   - `ext/host`: the extension host, which loads everything else.

**JS off.** The page is a plain, light folder view. Nav menus work through the native `[popover]`
attribute, and the hero art comes from `<noscript>`. Everything marked `.jo` is hidden, and nginx's
own `<h1>` path and dates show.

**CSS.** `src/styles/main.css` is the core stylesheet. It `@import`s the tokens both themes use
(`shared/styles/tokens.css`), then its partials in cascade order: base (explore's own tokens), nav, hero, home, layout, notice, crumbs, listing, footer, responsive, theme, mobile and
toggles. Its header maps the design mock's `:has()` checks to the `<html>` classes boot sets.
Extensions import their own CSS. Biome's CSS formatter is off on purpose, to keep the
one-rule-per-line style.

The listing CSS styles nginx's own `<table id=list>`:

- rows are CSS grid;
- icons are masks chosen by the `href` extension;
- a row overlay link is drawn through `td a::after`;
- the parent row label is `content: var(--t-up)`;
- the column headers are translated through `--t-name`, `--t-size` and `--t-date`.

## 2. Source layout

| Path                   | What it holds                                                                                                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/pages/`           | the pages: the layout, the listing, home and the status pages (§1)                                                                                                                   |
| `src/parts/`           | what the pages include: the SVG sprite, the status pages' cards                                                                                                                      |
| `src/boot/`            | the inline boot script; `i18n.ts` is the body of each language's dictionary script                                                                                                   |
| `src/core/`            | core's modules; `route.ts` (views), `i18n.ts` (`t` and `tn` for the extensions), `store.ts` (IndexedDB), `seo.ts` (per-page titles and metadata, a lazy chunk; `seo-*.ts` its parts) |
| `src/core/ext/`        | the extension host (`host.ts`, in core, with `lazy-dict.ts`), the runtime chunk (`runtime.ts`: `registry.ts`, `hooks.ts`, `context.ts`), the conditions and the API types            |
| `src/extensions/<id>/` | one folder per extension ([guide](src/extensions/README.md)); a game is a folder of `../../shared/games/`                                                                            |
| `src/styles/`          | the core stylesheet and its partials                                                                                                                                                 |
| `src/lib/`             | helpers with no UI state several extensions share: `rows.ts` (the listing as data), `fit.ts` (sticky cards), `html.ts`, `lists.ts`, `search/` (the search engine)                    |
| `src/components/`      | components two or more extensions use, a folder each (`icon`, `json-block`, `view-frame`, ...)                                                                                       |
| `src/workers/`         | the workers, a folder each (`search`, `tftplan`), with the messages they take and send in `protocol.ts`                                                                              |
| `src/i18n/`            | `locales/<tag>.json` and the per-language typography (`lang.css`)                                                                                                                    |
| `tooling/plugin/`      | the Vite plugin: `index.ts` composes `shell`, `boot`, `i18n`, `assets`, `virtual`, `css` and `common`                                                                                |
| `tooling/extensions/`  | the extension tables (`manifests.ts`, checked by `manifest-check.ts`) and the game tables (`games.ts`; `game-css`, `game-boot`, `game-modules`)                                      |
| `tooling/`             | besides those: `dev.ts` (dev server), `size.ts` (size report), `i18n-check.ts` (translation check, its passes in `i18n/`), `imports.ts` (the layer rules), `tiles.sh` (home tiles)   |

### Layers

Each layer imports only the ones after it; `npm run lint` checks it (`tooling/imports.ts`).

- `src/extensions/<id>/` may import components, lib, core, styles, workers and i18n; never another
  extension.
- `src/components/<name>/` may import lib, core and other components; never an extension.
- `src/core/` never imports components or extensions.
- `src/lib/` imports only lib and packages, `src/workers/` only workers, lib and packages; both may
  `import type` from anywhere (core imports lib, so a value import from core would be a cycle).
- An `index.ts` is an extension's entry or a component folder's exports; no folder re-exports a
  namespace.

A component is a kebab-case folder: `component.tsx` holds the one component, a
`FunctionComponent<Props>` with a documented local `Props`, and `index.ts` exports it
(`export { Name }`, `export type { Props as NameProps }`). Dev builds name it for Preact DevTools
with `if (import.meta.env.MODE === "development") Name.displayName = "Name";` (`npm run dev` builds
with NODE_ENV=production, so `import.meta.env.DEV` is false there; a production build drops the
line). An extension's own components go in `<id>/components/<name>/` and its logic (state,
parsing, fetching, signals) in `<id>/state/<name>.ts`; a component moves to `src/components/` once
a second extension uses it.

CSS stays one sheet per extension, imported by its `index.tsx`; the sheets several extensions share
are in `src/styles/` (`tool-views.css`, `game-views.css`) and come first. An extension's own classes
are BEM: `block__element`, `block--modifier`, and `is-<state>` for a state set at run time. The
shell's classes, every class on `<html>` and the shared utilities (`btn`, `iconbtn`, `tabs`, ...)
keep their names.

## 3. localStorage and IndexedDB

| key                | value                                                                                                |
| ------------------ | ---------------------------------------------------------------------------------------------------- |
| `cd.theme`         | `"dark"` or `"light"`; absent means follow the system                                                |
| `cd.lang`          | language tag (`de`, `pt-BR`, `zh-TW`); absent means `navigator.languages`, then `en` (§4)            |
| `cd.prefs`         | `{compact, noart, view, nodet}`: `view` is `auto`, `list` or `grid`; `nodet` hides the details panel |
| `cd.ext`           | the extension switches, `{"<id>": 0 \| 1}`, only where they differ from the default                  |
| `cd.x.<id>.<key>`  | an extension's own storage (`ctx.storage`, `ctx.settings`)                                           |
| `cd.pins`          | pinned paths (folders end in `/`), in pin order; written by the details panel                        |
| `cd.notice`        | a timestamp; the notice stays hidden for 14 days after it                                            |
| `cd.ver`           | the latest version numbers and when they were read; the `ver` extension refreshes them after 6 h     |
| `cd.recent`        | the last folders visited                                                                             |
| `cd.search.recent` | owned by search                                                                                      |

IndexedDB helpers are in `src/core/store.ts` (`idbGet`, `idbSet`, `idbDel`; db `cd`, store `kv`).
Calls never reject. Use them for heavy caches such as file indexes and bin JSON. The details panel
keeps text and JSON previews under `pv:<url>`, keyed on the listing date so a changed file
refetches. An LRU index in `pv:idx` caps them at 2 MB / 200 entries.

**Browse events** (details, grid, pins):

- **Classes on `<html>`:**
  - `dp`: the details column is shown (boot sets it unless `cd.prefs.nodet`);
  - `gv`: grid mode (boot sets it from `?view=grid` or `cd.prefs.view`; `CD.enhanceListing()` sets it for
    all-image and skin folders);
  - `sel`: a file is selected (on a phone it opens the sheet).
- **Selection** lives in the hash, `#f=<name>`, with one history entry per open panel, so Back
  closes it. A click on a file link in `#list` or `#grid` selects it; modifier and middle clicks
  keep normal link behaviour. Arrows move the selection, Enter opens the file, Esc closes.
- **Events:** `cd:sel` on `document`, with `detail {name, href, url, kb}` or `null`. `cd:pins` after
  the pin list changes, including from another tab. The runtime passes both on as the hooks
  `file:select` and `pins:change`.
- **`#dw`** at the top of the details body is an empty slot, hidden while empty, for a widget.

## 4. i18n and theme without a flash

- **English costs zero bytes.** The English strings are the markup itself.
- **Other locales.** The boot script runs
  `document.write("<script src=/.theme/v5/i18n/<lang>.<hash>.js>")` from `<head>`. That is a
  parser-blocking script, so it runs before any `<body>` byte is parsed.
  - It sets `CD.dictionary` and the `--t-*` CSS variables.
  - It starts a MutationObserver that rewrites `[data-i]` text and `[data-ia]` attributes as the
    parser inserts them. MutationObserver callbacks are microtasks, and a microtask checkpoint
    always runs before the next rendering opportunity, so no English node can be painted.
  - The observer stops at `<h1 id=path>`, so it never walks the listing. `CD.enhanceListing()` turns it back on
    for nginx-after.html, and `DOMContentLoaded` does a final sweep.
- **Notice and status page strings** (`notice.*`, `nf.*`, `err.*`) ship in a second blocking file,
  `<lang>.n.<hash>.js`. Boot writes it in the same `document.write`, but only where they can show:
  the status pages, and game and listing pages while the notice is not dismissed. That keeps the
  main dictionary small.
- **Lazy strings.** A namespace named after an extension folder goes into `<lang>.x.<hash>.js`
  instead (rules in `tooling/plugin/i18n.ts`). The exceptions are keys the shell or boot sources
  reference, and `<id>.label` / `<id>.loadFail`, which core shows itself. The blocking script sets
  `CD.lazyDictionaryUrl` to that file. Core fetches it as soon as it runs and merges it into `CD.dictionary` before any
  extension activates (`src/core/ext/host.ts`).
  - `SHELL_LAZY` moves the menu descriptions, which are only seen once a menu is open, into the lazy
    file too. The dictionary script adds `.xl` to `<html>`, which hides them, and core removes it
    once the lazy file is merged.
  - The game-data views (champion, runes, emblem, tftplan) import `<locale>.json?words`, trimmed to
    their own namespaces (`WORDS`).
  - Extensions with a lot of text (bin, cdn, docs) keep their own `i18n/<tag>.json`, loaded with an
    `import.meta.glob`. `loadStrings()` (`lib/dict.ts`) returns `tr(key, vars, count?)`, which
    handles plurals the same way.
- **A link inside a sentence** is one key with a `{name}` placeholder and a child marked
  `data-p=name`: `<p data-i=footer.legal>… <a data-p=link data-i=footer.legalLink>…</a> …</p>`,
  with `"legal": "… {link} …"`. `boot/i18n.ts` splits the translated sentence on its placeholders
  and puts the existing child back in place, so its `href` and listeners survive. Never split such
  a sentence into separate keys.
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
  `zh-TW`, otherwise the bare language). Optionally add `src/extensions/{bin,cdn,docs}/i18n/<tag>.json`.
  The build emits its dictionaries, boot accepts it and Settings lists it. Add its endonym to
  `NAMES` in `src/extensions/settings/state/languages.ts` (otherwise `Intl.DisplayNames` names
  it), and its typography to `src/i18n/lang.css` if its script needs any.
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
  that drifted from en.json. `--strict` exits 1 when anything is listed; `npm run build` runs it
  as a one-line summary.
- **Hashes.** Every blocking dictionary shares one hash, so the `__I18N__` map inlined in
  `nginx-before.html` costs little per language. Lazy files keep their own hashes. Chunks use
  8-character hashes, since Rollup can only give 64 chunks 6-character ones.

## 5. Dev and build

Run these in `themes/explore/`, or from the repo root with `-w explore` (`npm install` once, at the
root).

```sh
npm run dev                                   # vite build --watch + a server on :5173 (/lol/latest/)
PORT=5193 npm run dev
UPSTREAM=http://127.0.0.1:8080 npm run dev    # a local nginx/fancyindex in place of the live site
npm run build                                 # vite build + i18n summary + size report
npm run i18n:check                            # every missing/extra/drifted string (--strict: exit 1 if any)
npm run typecheck && npm run lint
```

`tooling/dev.ts` serves `/.theme/*` from `dist/` and proxies everything else from UPSTREAM. Listing
pages get their `<h1>…</table>` cut out and wrapped in `dist/nginx-before.html` and
`dist/nginx-after.html`, as nginx does. There is no HMR, because production has none; reload after a
rebuild.

A push to `master` deploys: see the [root README](../../README.md#deploy).

## 6. Sizes (brotli 11)

`npm run build` ends with a report of every file's size (`tooling/size.ts`, with
`shared/tooling/size.ts`). Nothing in it fails the build. To see what a change costs, save a report
before it and compare after:

```sh
node tooling/size.ts dist --json /tmp/before.json   # before the change
npm run build && node tooling/size.ts dist --compare /tmp/before.json
```

What the report showed at the end of November 2026:

| What                                                                                    |                         Size |
| --------------------------------------------------------------------------------------- | ---------------------------: |
| **critical path** (the listing page with boot and sprite, the core CSS and the core JS) |                      25.0 KB |
| core JS (`core.*.js`)                                                                   |                       5251 B |
| core CSS (`core.*.css`)                                                                 |                       9.8 KB |
| blocking dictionary, per language                                                       |                  2065–2672 B |
| notice and status page strings (`.n.`)                                                  |                    465–692 B |
| lazy dictionary (`.x.`)                                                                 |                  3656–4934 B |
| largest chunks                                                                          | worker 10.6 KB, land 10.5 KB |

The critical path is on every page, so it is where bytes matter most. Core JS carries the host and
one row per manifest condition, command and key (`virtual:cd-ext`), plus Vite's list of chunk files
to preload, so adding a chunk moves it by a few bytes. The images (webp, hashed) load only where
they show.

## 7. Known gaps

- **Game data still in code.** The details, grid, cdn, docs and kit code still name game folders and
  paths. The landing's League-only parts are gated on the main game (`main`), not on a manifest
  field.
- **Settings** lists every extension and game with a switch, but not the settings an extension
  declares (`contributes.settings`). The extensions' names and descriptions are not translated yet
  (`ext.<id>.*`), so they show in English.
- **Run-time extensions** (`window.CDE`) are honoured, but nothing on the site adds any. They run
  with the page's full rights; a sandbox would come first before third-party code.
- **Search** still finds files only. Other sources (a hook that lets extensions add results) are
  not wired.
- **Sort and the virtual list** are plain DOM code, not Preact.
- **Deploy** never deletes old hashed assets (the install adds `v5/` first, then swaps the pages),
  so `/srv/theme/client/v5` grows with each deploy's changed files.
- **AdSense:** only the auto-ads script; a slot needs an ad unit id.
- **JS off is light only.** A `prefers-color-scheme` copy of the dark tokens would cost about
  0.3 KB brotli.
