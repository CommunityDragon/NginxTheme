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

| key                | value                                                                                                |
| ------------------ | ---------------------------------------------------------------------------------------------------- |
| `cd.theme`         | `"dark"` or `"light"`; absent means follow the system                                                |
| `cd.lang`          | language tag (`de`, `pt-BR`, `zh-TW`); absent means `navigator.languages`, then `en` (see §4)        |
| `cd.prefs`         | `{compact, noart, view, nodet}`: `view` is `auto` / `list` / `grid`, `nodet` hides the details panel |
| `cd.pins`          | pinned paths (`/latest/.../`, folders end in `/`), in pin order; written by the details island       |
| `cd.notice`        | timestamp; the notice stays hidden for 14 days after it                                              |
| `cd.ver`           | `{latest, pbe, at}` from `/<channel>/content-metadata.json`, refreshed every 6 h on idle             |
| `cd.recent`        | the last 8 folder paths visited                                                                      |
| `cd.search.recent` | owned by the search module                                                                           |

IndexedDB helpers are in `src/core/store.ts` (`idbGet`, `idbSet`, `idbDel`; db `cd`, store `kv`). Calls never reject. Use them for heavy caches such as file indexes and bin JSON.

The details island keeps text / JSON previews under `pv:<url>` (keyed on the listing date, so a changed file refetches), with an LRU index in `pv:idx` capped at 2 MB / 200 entries.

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
- **i18n inside islands:** `import { t, tn, num } from "../../core/i18n"`. `t` returns `CD.L[k]`, falls back to English (`virtual:cd-en`), and `t(k, vars)` formats `{name}` placeholders; `tn(k, n, vars)` picks the plural form (§4); `num` formats a number in the UI language.

**Current islands**

| island     | trigger                                | does                                                                                                                                            |
| ---------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `settings` | `[data-set]`                           | `<dialog>` sheet: theme, language, density, header art, reset (bottom sheet at 640px and below)                                                 |
| `side`     | idle, folder pages at 1241px and wider | Location tree and Recent list in `#sidex`                                                                                                       |
| `vlist`    | `CD.big`                               | windowed listing for more than 3000 rows (profile-icons has 5129). Plain DOM row pool; handles the toolbar filter through the `cd:filter` event |
| `details`  | folder pages without a view            | `aside#details`: folder summary, or the selected file (preview, Copy / Download / Open, CDN link, pin). Bottom sheet at 860px and below         |
| `grid`     | `[data-view]`, or `html.gv` at load    | thumbnail grid `#grid` after `#list`, windowed (only visible rows are in the DOM); splash tiles in skin folders                                 |
| `pins`     | idle, folder pages at 1241px and wider | "Pinned" section `#pins` in `#side`, from `cd.pins`                                                                                             |

**Browse hooks** (details / grid / pins; plain DOM, no Preact)

- **Classes on `<html>`:** `dp` the details column is shown (boot, unless `cd.prefs.nodet`); `gv` grid mode (boot from `?view=grid` or `cd.prefs.view`, or `CD.e()` for all-image and skin folders); `sel` a file is selected (details island; on mobile it opens the sheet).
- **Selection** lives in the hash, `#f=<name>`, with one history entry per open panel (Back closes it). A click on a file link in `#list` or `#grid` selects it; modifier, middle click and the Open button keep normal link behaviour. Keys: arrows move, Enter opens, Esc closes.
- **Events on `document`:** `cd:sel` with `detail {name, href, url, kb}` or `null`; `cd:pins` after the pin list changes (also follows `storage` events from other tabs).
- **`#dw` slot** at the top of the details body is empty by default (and hidden while empty); an island can put a widget there, for example the champion summary.
- **Rows:** `src/islands/details/rows.ts` reads the listing once (`rows()`, `ready()`, `shown()` with the toolbar filter). On big folders it reads the arrays vlist leaves on `tbody.vl` as `.cd = {href, name, size, date}` instead of the table.

**Route table** (`src/core/route.ts`). Views are always folder URLs, because nginx serves files raw.

| URL                                 | view       |
| ----------------------------------- | ---------- |
| `?bin=<file>`                       | `bin`      |
| `?view=cdn`                         | `cdn`      |
| `?view=docs`                        | `docs`     |
| `?view=runes`                       | `runes`    |
| `?view=tftplan`                     | `tftplan`  |
| `.../global/<locale>/v1/champions/` | `champion` |
| `.../loadouts/summoneremblems/`     | `emblem`   |

The boot script sets `vw-<view>` before paint, so CSS can hide the plain listing for a view without a flash. `?view=grid` and `?view=list` are not views: they set the `gv` display mode and leave `CD.vw` empty.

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
  - **Notice and 404 strings** (`notice.*`, `nf.*`, `COND` in theme-plugin.ts) ship in a second blocking file, `<lang>.n.<hash>.js` (`CD.L&&Object.assign(CD.L,{...})`, same shared hash), that boot.ts writes in the same `document.write` only where they can show: on the 404 page, and on game/listing pages while the notice is not dismissed (no `nn` class). Home, the LoR page and pages with the notice hidden skip it. This keeps the main dictionary under 3 KB (el 2979 B before, 2711 B after) with no English frame (the `.n.` file is parser-blocking too). Budget: 1 KB brotli (`scripts/size.mjs`). A dev server started before this change serves no `.n.` file (404, harmless: its main file still holds those keys) until it is restarted.
  - **A link inside a sentence** is one key with a `{name}` placeholder and a child marked `data-p=name`: `<p data-i=footer.legal>… <a data-p=link data-i=footer.legalLink>…</a> …</p>`, `"legal": "… {link} …"`. `boot/i18n.ts` splits the translated sentence on its placeholders and puts the existing child element back in place (so its `href` and listeners survive), in whatever position the language needs; a `data-p` child that arrives later re-fixes its parent. Never split such a sentence into `legalA`/`legalB` keys.
- **Theme.** The `dark` class is set synchronously in `<head>` from `cd.theme` or the system setting, before the render-blocking stylesheet applies.
- **Proof.** `/tmp/claude-1002/-home-sandi-Projects-local-random/297519e8-ec0b-47e3-b1ec-a1c865cbf79e/scratchpad/noflash.cjs` (outside the repo; frames in `v5shots/noflash-frames.json` next to it) runs German + dark with CPU throttled 6x and the core JS held back 3 s. A `requestAnimationFrame` loop started at document start logs every rendered frame.
  - Result: 112 frames with a body.
  - 0 frames with an English `[data-i]` node.
  - 0 frames without `dark`; background `rgb(0,0,0)` in every frame.
  - A single class set the whole time.
  - First paint at 448 ms.
  - A screenshot taken while core was still blocked shows the full German dark page.
- **Translations.** `src/i18n/locales/en.json` is the source of truth; a key is added there only (and, for inline English, with the same text as `CD.t(key, "English")`). Other languages may lag: a missing key falls back to English. Keys en.json no longer has are dropped from the shipped dictionaries (the build warns, `npm run i18n:check` lists them as extra).
  - **Renaming a key or turning it into a plural** loses every translation unless the other locales move with it. In the same change: move each locale's existing string to the new key (a plain string becomes the `other` form with the count written as `{n}`; a separate singular string becomes `one`, in languages whose `Intl.PluralRules` has `one`), keep the key order, then delete the old key. Only existing text is moved, nothing is translated. `npm run i18n:check` must then show `0 extra` (a stale key is a migration that was missed). The 2026-11 pass did this with a one-off script (renames `hero.title`+`subtitle` to `hero.headline`, `list.folder/folders/file/files` to `list.nFolders/nFiles`, the `land.*` counts, the quoted policy name in `footer.legal` to `{link}` plus `footer.legalLink`, and the bin dictionaries' counts).
- **Island dictionaries load lazily.** A namespace named after an island folder (`details`, `grid`, `pins`, ...) goes into `v5/i18n/<lang>.x.<hash>.js` instead of the blocking script, unless one of its keys appears in the shell or boot sources (then it must stay blocking to avoid a flash). The blocking script sets `CD.X` to that file; `islands.ts` imports it together with the first island chunk and merges it into `CD.L` before `mount`. This keeps the blocking dictionary under its 3 KB budget (ko was 3.2 KB).
  - `SHELL_LAZY` (theme-plugin.ts) moves shell keys that are not visible at first paint (the menu descriptions in `#ppop`/`#lpop`) into the lazy file too. The dictionary script adds `.xl` to `<html>`, which hides them (`src/i18n/lang.css`), and `islands.ts` removes it once the lazy file is merged, so they never show in English.
  - Views that need a few words of every language (the settings list, champion kit labels) import `<locale>.json?words`; the plugin trims those to the `WORDS` namespaces. English `WORDS` are registered with `enFallback()` (`core/i18n.ts`) so `t`/`tn` fall back to them like to any other English string.
  - Islands with a lot of text (bin, cdn, docs) keep their own `src/islands/<name>/i18n/<lang>.json`, loaded by an `import.meta.glob`. Plurals work there the same way (nested `{one, other}` objects): bin's `dict()` (`islands/bin/kit.ts`) returns `tr(key, vars, count?)`, which picks the form with `Intl.PluralRules` from `count` (else `vars.n`), then `other`, then English.
- **Adding a language.** Drop `src/i18n/locales/<tag>.json` in (BCP 47 tag: `pt-BR`, `zh-CN`, `zh-TW`, else the bare language) and, optionally, `src/islands/{bin,cdn,docs}/i18n/<tag>.json`. Nothing else: the build emits its dictionaries and adds it to `__I18N__`, boot accepts it, and Settings lists it. Add its endonym to `NAMES` in `src/islands/settings/index.tsx` (else `Intl.DisplayNames` names it), and typography rules to `src/i18n/lang.css` if its script needs any. A running `npm run dev` picks the files up; the globs watch their folders.
- **Which language.** `cd.lang` (Settings) wins; else the first of `navigator.languages` that matches: the full tag, then Chinese by script or region (`zh-Hant`, `-TW`, `-HK`, `-MO` give zh-TW, any other zh gives zh-CN), `pt-*` gives pt-BR, else the base language (`fr-CA` gives fr). No match gives en. A stored legacy `"zh"` becomes `zh-CN`. `<html lang>` is the full tag.
- **Plurals.** A plural is an object in en.json, `"nFiles": { "one": "{n} file", "other": "{n} files" }`, with every category `Intl.PluralRules` has for the language in the others (ru: one/few/many/other). The build flattens it to `list.nFiles.one`…, and ships only the categories each language uses. Call it with `CD.tn("list.nFiles", n, "{n} file", "{n} files")` in boot/core code (the English pair inline, same text as en.json), or `tn("list.nFiles", n)` in islands. `{n}` is formatted with the UI language's digits and separators. Never build a sentence from pieces; give the whole sentence a key with placeholders. Every count goes through `tn` (or bin's `tr(k, v, n)`): no `n === 1 ? a : b` switches, which are wrong for every language whose plural rule is not English's. A form may leave `{n}` out only when its category matches exactly one number (English and German `one` is 1 only, so `"one": "a file"` is fine); French `one` is 0 and 1, Russian `one` is 1, 21, 101…, so their forms must write `{n}`. `npm run i18n:check` reports a form that breaks this as a placeholder error.
- **Per-language typography.** `src/i18n/lang.css`: fonts for ja, zh-CN, zh-TW, ko and th, no tracking for CJK and Thai, roomier display headings for th and vi, and half the display tracking for ru and el.
  - The CJK/Thai tracking reset lists only the elements that show translated text with negative tracking (hero headline, section titles, card and row titles, menu headings...), not every element under `:lang(ko)`. The logo, brand, file names, numbers and other Latin-only text keep the theme's tracking (`.flogo` stays -0.01em). Add a selector there when a new translated heading gets negative tracking.
  - The font stacks are `Inter, ui-sans-serif, system-ui, <CJK/Thai fonts>, sans-serif`. Latin runs inside Korean or Chinese text use Inter or the system Latin face (SF Pro, Segoe UI); the CJK fonts only supply the glyphs those lack. With the CJK fonts first, iOS drew "Riot Games" and "LoL" in Apple SD Gothic Neo's Latin. The build copies into each language's blocking dictionary only the rules whose `:lang()` matches it; `boot/i18n.ts` appends them as a `<style>` before `<body>` is parsed. English carries none of it. Plain rules only (no `@media` or nesting).
- **Checking.** `npm run i18n:check` lists, per language and per island dictionary: missing keys, plural categories missing, extra keys (not in en.json), placeholders that differ from English, and, from the source, inline English that drifted from en.json, keys en.json lacks and en.json keys nothing uses. `--strict` exits 1 when anything is listed (CI, before a release); `--summary` prints one line, and `npm run build` runs it that way (it never fails the build).
- **Hashes.** Every blocking dictionary shares one hash (of all of them), so the `__I18N__` map inlined in `nginx-before.html` repeats a value and costs little per language. Lazy files keep their own hashes. Chunks use 8-character hashes: Rollup can only give 64 chunks 6-character ones, and each language adds four (view words plus the bin, cdn and docs dictionaries).

## 5. Dev and build

Run these in `themes/explore/`, or from the repo root with `-w explore` (`npm install` once, at the root).

```sh
npm run dev                                   # vite build --watch (development) + server on :5173
PORT=5193 npm run dev
UPSTREAM=http://127.0.0.1:8080 npm run dev    # a local nginx/fancyindex in place of the live site
npm run build                                 # vite build + i18n summary + scripts/size.mjs (exit 1 when over budget)
npm run i18n:check                            # every missing/extra/drifted string (--strict: exit 1 if any)
npm run typecheck && npm run lint
```

What `scripts/dev.mjs` does:

- serves `/.theme/*` from `dist/`
- proxies everything else from UPSTREAM
- for listing pages, cuts out `<h1>…</table>` and wraps it in `dist/nginx-before.html` + `dist/nginx-after.html`, the same way nginx does

There is no HMR, because production has none; reload after a rebuild.

**Deploy.** A push to `master` runs `.github/workflows/deploy.yml` at the repo root, which installs
`dist/` through `deploy/install-theme.sh explore` (see the root README).

## 6. Sizes (final build; brotli 11, gzip 9)

| file                                       |        raw |       gzip |      brotli | budget (br) |
| ------------------------------------------ | ---------: | ---------: | ----------: | ----------: |
| nginx-before.html (boot inlined)           |    27.8 KB |     8.4 KB |      7.3 KB |             |
| nginx-after.html                           |     3.0 KB |     1.1 KB |      0.9 KB |             |
| core CSS                                   |    35.9 KB |     8.1 KB |      7.3 KB |        9 KB |
| core JS                                    |     7.7 KB |     3.5 KB |      3.1 KB |      4.5 KB |
| **critical path**                          |    74.3 KB |    21.1 KB | **18.6 KB** |       20 KB |
| i18n/<lang>.js (non-en only)               | 3.9–8.8 KB | 1.9–2.9 KB |  1.7–2.7 KB |        3 KB |
| i18n/<lang>.n.js (notice + 404, see §4)    | 0.4–1.6 KB | 0.3–0.6 KB |  0.3–0.5 KB |        1 KB |
| i18n/<lang>.x.js (island namespaces, lazy) | 5.7–9.7 KB | 2.7–3.7 KB |  2.1–3.4 KB |        8 KB |
| preact + hooks (shared by Preact islands)  |    12.6 KB |     5.4 KB |      4.9 KB |             |
| en fallback dict (islands only)            |     6.8 KB |     2.7 KB |      2.2 KB |             |
| settings JS + CSS                          |     5.5 KB |     2.3 KB |      1.9 KB |             |
| side                                       |     1.0 KB |     0.6 KB |      0.5 KB |             |
| vlist                                      |     2.4 KB |     1.2 KB |      1.0 KB |             |
| details JS + CSS                           |    13.5 KB |     5.6 KB |      5.0 KB |             |
| preview (text/JSON/bin, lazy from details) |     2.9 KB |     1.5 KB |      1.4 KB |             |
| rows (shared by details and grid)          |     1.8 KB |     1.0 KB |      0.9 KB |             |
| grid JS + CSS                              |     5.0 KB |     2.4 KB |      2.1 KB |             |
| pins                                       |     1.4 KB |     0.8 KB |      0.7 KB |             |
| search + worker (search module)            |    34.6 KB |    13.7 KB |     12.4 KB |  30 KB each |

Images (webp, hashed) are loaded only when needed: hero 53 KB, soon-page art 64–84 KB.

## 7. Gaps compared with the mock

- **Not built yet:**
  - the champion, runes, emblem, tftplan, bin, cdn and docs views (route table only)
- **Home page:** the mock's "Recent updates" and "Archive" blocks have no data source on a static listing. They are replaced with "How links work" and "Channels".
- **Browse:** the details panel is on by default (as in the mock), so its chunk (3.8 KB + 1.2 KB CSS + rows 0.9 KB) loads on every plain folder page. Skin folders guess `<champ>_splash_tile_<n>.jpg`; chroma-only folders have none, so those 404 once and fall back to the folder icon.
- The search `kbd` shows `/` instead of ⌘K.
- **AdSense:** live only has the auto-ads script (no `<ins>` slot), so v5 keeps the script. A slot needs an ad unit id from the owner.
- **Version pills:** on a first visit they are empty until the idle fetch of `content-metadata.json`, which shifts the crumb pill slightly. Later visits read them from cache before paint.
- **JS off is light only.** Adding a `prefers-color-scheme` copy of the dark tokens would cost about 0.3 KB brotli.
- **Deploy:** old hashed assets are never deleted (the install adds `v5/` first, then swaps the html), so `/srv/theme/client/v5` grows by one build's changed files per deploy. Pruning hashes no page has referenced for a while is not automated.
- **Biome:** biome runs over the whole tree, including `src/search` (owned by the search agent).

## 8. Next steps (suggested owners and entry points)

- **Champion, runes, emblem and tftplan views.** Add `src/islands/<view>/meta.ts` with `view: "<name>"` and `index.tsx`. Hide `#list` with `.vw-<name> #list{display:none}` in the island CSS if the view replaces it.
- **bin viewer.** `?bin=<file>` gives `vw-bin`. Fetch `<file>.json` (CDTB exports a JSON next to each .bin).
- **cdn and docs.** These are static content views. Keep them as islands so they cost nothing on other pages.
- **Mobile.** Port each `/* ==== mobile:<name> ==== */` block from the mock as a whole block at the end of `main.css` (chrome, browser and landing are already in; `mobile:views` is a placeholder). Then check the 390×844 shots again.
- **Search.** The search agent owns `src/search/`. Core passes `{patch, prefix, t}`. New `search.*` strings go into en.json (other languages fall back to English until translated; `npm run i18n:check` lists them).
