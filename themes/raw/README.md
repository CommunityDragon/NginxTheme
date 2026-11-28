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
| `index.html` | The whole page: head, nav, hero, card toolbar and footer. fancyindex writes the path and the table where `<h1>{{index}}</h1>` is; the build cuts the page there into `nginx-before.html` and `nginx-after.html`. |
| `src/styles/` | All page styling, inlined into the header: `index.css` imports the section files in cascade order (tokens, base, `nav/`, `hero/`, `listing/` with home between its grid and its panel, footer, light mode, `phone/`, landscape, touch). It styles the raw fancyindex table, so the page looks right before JS runs. |
| `src/boot/` | What runs first, and the reveal. `no-flash.ts` is inlined into the `<head>` and runs before first paint: theme (dark/light), page kind and the iPhone Safari layout, so nothing flashes. `ready-fallback.ts` makes sure the listing shows even if the page code fails, and `reveal.ts` shows it once it is made. |
| `src/main.ts` | The page code, inlined at the end. It calls the inits of `boot/` and of the parts below, `nav/` to `ads/`, in the order the page is set up. Their modules only declare things at their top level, so that is the order things happen in. |
| `src/nav/` | The nav bar, set up by `main.ts`: how it looks as the page scrolls (`solid.ts`), the iPhone Safari 26.0 bar fix (`edge.ts`), the dropdowns (`menus.ts`), the phone's menu sheet in place of the Projects and Links ones (`phone-sheet.ts`, up to the width in `phone.ts`) and the theme switch (`theme.ts`). |
| `src/header/` | The card's header, set up by `main.ts`: the bar's Copy URL button and JSON link (`toolbar.ts`), and the crumbs, which fold into a "…" menu to stay on one line (`crumbs.ts`). |
| `src/version/` | Patch versions, set up by `main.ts`: what latest and pbe point at (`version-of.ts`, which the home page's cards read too), shown in their crumb (`alias-pill.ts`) and in the games menu's LoL line (`games-menu.ts`), and the patch crumb's switcher to the same folder in another patch (`patch-switcher.ts`). |
| `src/listing/` | The listing, set up by `main.ts`: the table fancyindex writes, enhanced in place. `index.ts` sets up its parts in order: the sortable headers (`headers.ts`), the read of the rows and the folder's summary (`read.ts`), the home page's cards, tiles and timeline (`home.ts`), the sort (`arrange.ts` orders the rows, `sort.ts` handles the clicks), names cut to fit (`names.ts`), row icons, thumbnails and relative dates (`enhance.ts`), list or grid view (`view.ts`), the rows near the screen (`band.ts`) and the filter (`filter.ts`). What more than one of them changes is in `state.ts` (`listingState`); the row types are in `types.ts`. |
| `src/search-launcher/` | The search before it loads, set up by `main.ts`: what it is handed (`context.ts`), its scope in the search fields and pills (`scope.ts`), and loading it once the page is idle or a search field is used, with the keyboard shortcuts (`launcher.ts`). |
| `src/seo/` | What search engines read about each folder (`meta.ts`): its own title and description, canonical URL, robots and breadcrumb trail, where they apply. Also keeps the theme-color meta in step with the theme. |
| `src/ads/` | The ad script, loaded once the visitor pauses (`ads.ts`). |
| `src/search/` | The search dialog, loaded with `import()` once the page is idle, or sooner the first time you hover or focus a search field. `search.ts` is the chunk's entry; `init.ts` wires it and adds `search.css`. The rest, by part: the options (`controls.ts`), the worker (`worker-client.ts`), the progress and clearing (`status.ts`), the results' card (`results-head.ts`) and the answer (`results.ts`), drawing the results (`draw.ts`) and dressing the rows on screen (`observe.ts`), with `constants.ts` and `util.ts`. What more than one of them changes is in `state.ts` (`state`). |
| `src/lib/` | Helpers that are no part of the page on their own: finding elements (`dom.ts`), text, the localStorage cache, `/json/` requests, where the page is (`context.ts`), sizes and dates (`format.ts`), the patch order, and the row icons, thumbnails and name labels (`icons.ts`). The search chunk bundles its own copy of the ones it uses (`dom.ts`, `icons.ts`). |
| `src/worker/` | Search worker. Downloads `/<patch>/cdragon/files.exported.txt` once, caches it in IndexedDB (ETag-revalidated) and matches off the main thread. |
| `src/search-index/` | The search index the worker builds, stores and queries. `index.ts` lists its modules; the worker and `bench/` import only that file. |
| `src/shared/` | Types only, for what crosses a file boundary: the messages between the search dialog and its worker (`worker-protocol.ts`), the index the worker stores (`index-format.ts`) and what the page hands the search dialog (`search-context.ts`). |
| `src/globals.d.ts` | The browser globals the theme uses that the DOM types don't declare. |
| `assets/` | Images and fonts. In `index.html` and the CSS, refer to one as `/assets/<name>`. The build swaps in the hashed URL it is deployed under, `/.theme/r/<name>.<hash>.<ext>`. Only referenced files are emitted, so `inter.woff2`, which nothing uses at the moment, is left out. |
| `vite.config.ts` | The build. Vite builds `index.html` (`main.ts`, the search chunk, the worker and the assets); the plugins in [`tooling/vite/`](../../tooling/vite/) inline `boot/no-flash.ts`, `styles/` and `main.ts`, cut the page at the listing slot and check the result. |
| `tsconfig.json` | Type checking (`npm run typecheck`), which the build skips: Vite only strips the types. `tsconfig.app.json` checks the page and the search dialog against the DOM, `tsconfig.worker.json` the worker and `src/search-index/` against a worker's globals, `tsconfig.node.json` the Vite config, `bench/` and the search index again under Node. |
| `biome.json` | Lint rules (`npm run lint`). The formatter and import sorting are off, so the code keeps the layout it has. `dist/`, `docs/`, `assets/` and the HTML are not linted. |
| `size-budget.json` | The size budget `npm run build` checks: the most a listing (header + footer), the search chunk and the worker may weigh, raw, gzip and brotli. The build prints every file's size ([`tooling/size.ts`](../../tooling/size.ts)) and fails over a limit. |
| `bench/` | `npm run bench -- path/to/files.exported.txt` measures search speed against a real file list. `npm run bench:compare -- <git ref> path/to/files.exported.txt…` checks that the search index gives exactly the results it gave at `<git ref>`. |
| `docs/navgal/` | Screenshots of the nav bar in light mode, kept for reference (the build ignores them). `-top`: before you scroll, over the hero. `-solid`: scrolled, where the bar turns solid and shows the small search field. A folder and the home page at 1440 px wide, and a folder at 1100 px (`-1100-`). |

What gets stored in the browser:
- **localStorage:** theme, patch list, `latest`/`pbe` versions (1 h), search display options (`sv` path view, `sn` result cap).
- **sessionStorage:** list/grid choice per folder.
- **IndexedDB `raw-search`:** search indexes.

## Build and deploy

```sh
npm run build      # or `npm run build:raw` at the root: vite build, then the sizes, checked against size-budget.json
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

## Licences

Inter is distributed under the SIL Open Font License; see `licenses/Inter-OFL.txt`.
`assets/inter.woff2` is a Latin subset of Inter 4.1, instanced at opsz 14 with
weights 400–800.
