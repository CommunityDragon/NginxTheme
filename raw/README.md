# Raw theme

The theme for [raw.communitydragon.org](https://raw.communitydragon.org): nginx
fancyindex header and footer files, plus a lazy-loaded search. There is no framework
and no CSS toolchain: one stylesheet, one page script, and a search module that only
loads on first use.

## Develop

```sh
npm install
npm run dev        # http://localhost:8080  (PORT=… to change)
```

The dev server behaves like raw's nginx. A folder URL gets the same fancyindex table
markup and `?C=&O=` sorting, built from raw's live `/json/` listing and wrapped in your
local `dist/nginx-before.html` and `dist/nginx-after.html`. Every other request (files,
`/t/` thumbnails, `/json/`, search indexes) is proxied to raw. Saving anything in `src/`
or `assets/` rebuilds and reloads the browser.

Set `RAW=https://…` to proxy a different host.

## Layout

| File | What it is |
| --- | --- |
| `src/nginx-before.html` | Everything up to the `<h1>` that fancyindex opens. Head, nav, hero, sidebar, card toolbar. |
| `src/nginx-after.html` | Everything after fancyindex's `</table>`. Footer. |
| `src/style.css` | All page styling, inlined into the header. It styles the raw fancyindex table, so the page looks right before JS runs. |
| `src/head.js` | Tiny theme bootstrap (dark/light) that runs before first paint. |
| `src/page.js` | Inlined at the end. Covers crumbs, patch switcher, icons and thumbnails, relative dates, filter, list/grid view and keyboard shortcuts. |
| `src/search.js`, `src/search.css` | The search dialog, loaded with `import()` the first time you hover or open search. |
| `src/worker.js`, `src/core.js` | Search worker. Downloads `/<patch>/cdragon/files.exported.txt` once, caches it in IndexedDB (ETag-revalidated) and matches off the main thread. |
| `assets/` | `hero.avif`, `logo.webp`, `inter.woff2`. These are copied to `dist/r/`. |
| `bench/` | `npm run bench` measures search speed against a real file list. |

What gets stored in the browser:
- **localStorage:** theme, patch list, `latest`/`pbe` versions (1 h), search display options (`sv` path view, `sn` result cap).
- **sessionStorage:** list/grid choice per folder.
- **IndexedDB `raw-search`:** search indexes.

## Build and deploy

```sh
npm run build      # prints raw / gzip / brotli sizes
```

`dist/` is the entire contents of raw's `/.theme/` folder:

```
dist/nginx-before.html   -> /.theme/nginx-before.html   (fancyindex_header)
dist/nginx-after.html    -> /.theme/nginx-after.html    (fancyindex_footer)
dist/r/*                 -> /.theme/r/*
```

The nginx config doesn't change. To deploy, copy `dist/*` over `/.theme/`.

Everything under `r/` is requested with `?v=<content hash>`, so it can be cached
forever. The listing pages are different: Cloudflare caches them for an hour. To make
a deploy show up straight away, **purge the Cloudflare cache** (at least the HTML).

## Licences

Inter is distributed under the SIL Open Font License; see `licenses/Inter-OFL.txt`.
`assets/inter.woff2` is a Latin subset of Inter 4.1, instanced at opsz 14 with
weights 400–800.
