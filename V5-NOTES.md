# v5 theme: notes for whoever works on it next

The mock is `cdragon-raw-redesign/v5/template.html`. This branch (`v5-preact`) replaces the old
React Router app. Everything is client-side. Nothing changes in nginx config or on the server.

## 1. How a page is built

nginx (fancyindex) writes every directory page as three parts:

```
/.theme/nginx-before.html   <head>, nav, hero, notice, sidebar, pathbar, toolbar ... ends with <h1 id=path>
fancyindex output           /latest/foo/</h1><table id="list"> ... </table>
/.theme/nginx-after.html    <script>CD.e()</script>, empty state, footer, toast, AdSense
```

Sources are `src/shell/before.html` and `src/shell/after.html`. `scripts/theme-plugin.ts` builds them:

- inlines the minified boot script
- writes in the hashed CSS/JS URLs, the image URLs (`%img:name%`) and the SVG sprite
- removes whitespace between tags

**What runs, in order**

1. **`src/boot/boot.ts`** is inlined in `<head>` (about 2 KB). It runs before `<body>` exists.
   - It sets the `<html>` classes:
     - `js` and `dark`
     - `pt-home|pt-game|pt-soon|pt-dir`
     - `g-<game>`
     - `vw vw-<view>`
     - `p-compact` and `p-noart`
     - `nn` (notice hidden)
   - It sets `--g` (the game colour) and preloads the hero art.
   - It picks the locale.
   - It defines `window.CD`. Small inline `<script>CD.x()</script>` calls in the shell use it:
     - `h` fills the hero
     - `s` sets the search labels
     - `v` fills the version pills
     - `c` builds the breadcrumbs
     - `e` processes the listing
2. **`CD.e()`** is the first thing in after.html. It runs once on the finished table: it marks rows (`up`, `d`), splits extensions into `span.x`, formats dates (`CD.dt`), counts rows, and sets `big` above 3000 rows.
3. **`src/core/main.ts`** is the only module script (deferred, about 2.9 KB brotli). It adds behaviour only:
   - nav solid-on-scroll
   - theme toggle
   - popover placement
   - filter, copy URL, notice dismiss
   - recents
   - version cache refresh
   - lazy search
   - the island registry

**JS off.** The page is a plain light folder view. Nav popovers work through the native `[popover]` attribute. The hero art comes from `<noscript>`. Everything marked `.jo` is hidden, and nginx's own `<h1>` path and dates show. JS-off is light only.

**Selector mapping.** The mock's `:has()` checks became `<html>` classes. The full table is in the header of `src/styles/main.css`. The CSS keeps the mock's class names and one-rule-per-line style, so mock blocks port with few edits. Biome's CSS formatter is off on purpose so it doesn't expand that style.

The listing CSS styles nginx's own `<table id=list>`:

- rows are CSS grid
- icons are masks chosen by `href` extension
- a row overlay link is drawn through `td a::after`
- the parent row label is `content: var(--t-up)`
- column headers are translated through `--t-name`, `--t-size` and `--t-date`

## 2. localStorage and IndexedDB

| key                | value                                                                                    |
| ------------------ | ---------------------------------------------------------------------------------------- |
| `cd.theme`         | `"dark"` or `"light"`; absent means follow the system                                    |
| `cd.lang`          | locale code; absent means `navigator.languages`, then `en`                               |
| `cd.prefs`         | `{compact, noart}`                                                                       |
| `cd.notice`        | timestamp; the notice stays hidden for 14 days after it                                  |
| `cd.ver`           | `{latest, pbe, at}` from `/<channel>/content-metadata.json`, refreshed every 6 h on idle |
| `cd.recent`        | the last 8 folder paths visited                                                          |
| `cd.search.recent` | owned by the search module                                                               |

IndexedDB helpers are in `src/core/store.ts` (`idbGet`, `idbSet`, `idbDel`; db `cd`, store `kv`). Calls never reject. Use them for heavy caches such as file indexes and bin JSON.

## 3. Islands

Each folder under `src/islands/<name>/` registers itself; core needs no edit.

- **`meta.ts`** is bundled into core, so keep it to a few lines. It exports `default` as an `IslandMeta`:
  - `on: "<selector>"` loads on the first pointerdown, click or Enter on a matching element.
  - `view: "<name>"` loads when `route().view` matches.
  - `when(CD, route)` loads right after core when it returns true.
  - `idle(CD, route)` loads in `requestIdleCallback` when it returns true.
- **`index.tsx`** is a lazy chunk with `export default function mount(ctx: IslandCtx)`.
  - `ctx` is `{CD, route, el?, toast}`.
  - Use Preact, not compat. Import CSS here so it ships with the chunk.
  - **Make `mount` idempotent and handle later triggers yourself.** The `on` listener is removed once the island loads.
- **i18n inside islands:** `import { t } from "../../core/i18n"`. It returns `CD.L[k]`, falls back to English (`virtual:cd-en`), and `t(k, vars)` formats `{name}` placeholders.

**Current islands**

| island     | trigger                                | does                                                                                                                                            |
| ---------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `settings` | `[data-set]`                           | `<dialog>` sheet: theme, language, density, header art, reset (bottom sheet at 640px and below)                                                 |
| `side`     | idle, folder pages at 1241px and wider | Location tree and Recent list in `#sidex`                                                                                                       |
| `vlist`    | `CD.big`                               | windowed listing for more than 3000 rows (profile-icons has 5129). Plain DOM row pool; handles the toolbar filter through the `cd:filter` event |

**Route table** (`src/core/route.ts`). Views are always folder URLs, because nginx serves files raw.

| URL                                 | view       |
| ----------------------------------- | ---------- |
| `?bin=<file>`                       | `bin`      |
| `?view=grid`                        | `grid`     |
| `?view=cdn`                         | `cdn`      |
| `?view=docs`                        | `docs`     |
| `?view=runes`                       | `runes`    |
| `?view=tftplan`                     | `tftplan`  |
| `.../global/<locale>/v1/champions/` | `champion` |
| `.../loadouts/summoneremblems/`     | `emblem`   |

The boot script sets `vw-<view>` before paint, so CSS can hide the plain listing for a view without a flash.

**Search.**

- core lazy-loads `src/search/index.ts` on the first focus or pointerdown of `[data-search]`, or on `/` or Ctrl/Cmd+K
- it calls `mountSearch(div#searchRoot, {patch, prefix, t})`, where `t(k)` returns `""` for a missing key
- after that core removes its own key handler

## 4. i18n and theme without a flash

- **English costs zero bytes.** The English strings are the markup itself.
- **Other locales.** boot.ts runs `document.write("<script src=/.theme/v5/i18n/<lang>.<hash>.js>")` from `<head>`. That is a parser-blocking script, so it runs before any `<body>` byte is parsed.
  - It sets `CD.L` and the `--t-*` CSS variables.
  - It starts a MutationObserver that rewrites `[data-i]` text and `[data-ia]` attributes as the parser inserts them.
  - MutationObserver callbacks are microtasks, and a microtask checkpoint always runs before the next rendering opportunity, so no English node can be painted.
  - The observer stops at `<h1 id=path>`, so it never walks the listing. `CD.e()` turns it back on for after.html, and `DOMContentLoaded` does a final sweep.
- **Theme.** The `dark` class is set synchronously in `<head>` from `cd.theme` or the system setting, before the render-blocking stylesheet applies.
- **Proof.** `/tmp/claude-1002/-home-sandi-Projects-local-random/297519e8-ec0b-47e3-b1ec-a1c865cbf79e/scratchpad/noflash.cjs` (outside the repo; frames in `v5shots/noflash-frames.json` next to it) runs German + dark with CPU throttled 6x and the core JS held back 3 s. A `requestAnimationFrame` loop started at document start logs every rendered frame.
  - Result: 112 frames with a body.
  - 0 frames with an English `[data-i]` node.
  - 0 frames without `dark`; background `rgb(0,0,0)` in every frame.
  - A single class set the whole time.
  - First paint at 448 ms.
  - A screenshot taken while core was still blocked shows the full German dark page.
- **Translations.** The 7 locale files (en, de, es, fr, ko, nl, zh) all have every key. New namespaces are `hero`, `search`, `list`, `home`, `notice`, `games`, `side`, `theme`, `settings.*`, `footer` and `tools`. The build drops old React-app namespaces (`DEAD` in theme-plugin.ts) from the shipped dictionaries.

## 5. Dev and build

```sh
npm run dev                                   # vite build --watch (development) + server on :5173
PORT=5193 npm run dev
UPSTREAM=http://127.0.0.1:8080 npm run dev    # a local nginx/fancyindex in place of the live site
npm run build                                 # vite build + scripts/size.mjs (exit 1 when over budget)
npm run typecheck && npm run lint
```

What `scripts/dev.mjs` does:

- serves `/.theme/*` from `dist/`
- proxies everything else from UPSTREAM
- for listing pages, cuts out `<h1>…</table>` and wraps it in `dist/nginx-before.html` + `dist/nginx-after.html`, the same way nginx does

There is no HMR, because production has none; reload after a rebuild.

**Deploy.** The `scp` step in `.github/workflows/deploy.yml` now uploads `dist/`.

## 6. Sizes (final build; brotli 11, gzip 9)

| file                                      |        raw |       gzip |      brotli | budget (br) |
| ----------------------------------------- | ---------: | ---------: | ----------: | ----------: |
| nginx-before.html (boot inlined)          |    26.7 KB |     8.1 KB |      7.0 KB |             |
| nginx-after.html                          |     3.0 KB |     1.1 KB |      0.9 KB |             |
| core CSS                                  |    34.8 KB |     7.9 KB |      7.1 KB |        9 KB |
| core JS                                   |     6.8 KB |     3.2 KB |      2.9 KB |      4.5 KB |
| **critical path**                         |    71.2 KB |    20.3 KB | **17.9 KB** |       20 KB |
| i18n/<lang>.js (non-en only)              | 6.5–7.5 KB | 2.8–3.3 KB |  2.5–2.8 KB |        3 KB |
| preact + hooks (shared by Preact islands) |    12.6 KB |     5.4 KB |      4.9 KB |             |
| en fallback dict (islands only)           |     6.8 KB |     2.7 KB |      2.2 KB |             |
| settings JS + CSS                         |     5.5 KB |     2.3 KB |      1.9 KB |             |
| side                                      |     1.0 KB |     0.6 KB |      0.5 KB |             |
| vlist                                     |     2.3 KB |     1.2 KB |      1.0 KB |             |
| search + worker (search module)           |    34.6 KB |    13.7 KB |     12.4 KB |  30 KB each |

Images (webp, hashed) are loaded only when needed: hero 53 KB, soon-page art 64–84 KB.

## 7. Gaps compared with the mock

- **Not built yet:**
  - details panel/drawer (`#details` placeholder exists)
  - grid view toggle
  - file previews
  - pinned items
  - the champion, runes, emblem, tftplan, bin, cdn and docs views (route table only)
- **Home page:** the mock's "Recent updates" and "Archive" blocks have no data source on a static listing. They are replaced with "How links work" and "Channels".
- The search `kbd` shows `/` instead of ⌘K.
- **AdSense:** live only has the auto-ads script (no `<ins>` slot), so v5 keeps the script. A slot needs an ad unit id from the owner.
- **Version pills:** on a first visit they are empty until the idle fetch of `content-metadata.json`, which shifts the crumb pill slightly. Later visits read them from cache before paint.
- **JS off is light only.** Adding a `prefers-color-scheme` copy of the dark tokens would cost about 0.3 KB brotli.
- **Deploy:** the deploy workflow `rm -rf /srv/theme/*` before scp. A page cached from before the deploy can then reference hashed assets that are already deleted. A safer order is to upload `v5/` first, then the html, and prune old hashes later. This is a CI change for the owner to decide.
- **Biome:** biome runs over the whole tree, including `src/search` (owned by the search agent).

## 8. Next steps (suggested owners and entry points)

- **Details drawer and previews.** Use an `on: "#list td.link a"` island with modifier-click passthrough. Fill `aside#details`. Cache bin/JSON in IndexedDB through `core/store.ts`.
- **Grid view.** `view: "grid"` with a toolbar toggle that sets `?view=grid`. Reuse the vlist row-pool approach for big folders.
- **Champion, runes, emblem and tftplan views.** Add `src/islands/<view>/meta.ts` with `view: "<name>"` and `index.tsx`. Hide `#list` with `.vw-<name> #list{display:none}` in the island CSS if the view replaces it.
- **bin viewer.** `?bin=<file>` gives `vw-bin`. Fetch `<file>.json` (CDTB exports a JSON next to each .bin).
- **cdn and docs.** These are static content views. Keep them as islands so they cost nothing on other pages.
- **Mobile.** Port each `/* ==== mobile:<name> ==== */` block from the mock as a whole block at the end of `main.css` (chrome, browser and landing are already in; `mobile:views` is a placeholder). Then check the 390×844 shots again.
- **Search.** The search agent owns `src/search/`. Core passes `{patch, prefix, t}`. New `search.*` strings must go into all 7 locale files.
