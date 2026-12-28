# Raw theme

The theme for [raw.communitydragon.org](https://raw.communitydragon.org): nginx
fancyindex header and footer files, plus a lazy-loaded search. There is no framework
and no CSS toolchain: one page (`src/pages/`, with one partial per part of the page), one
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

- `npm run dev` serves `src/pages/_listing.html` and `src/` through Vite: saving a file that
  `src/styles/page.css` imports swaps the styles in place, and any other edit (a partial in
  `src/parts/` too) reloads the page.
- `npm run preview` builds `dist/` first and wraps the listings in `nginx-before.html`
  and `nginx-after.html`, the exact bytes production serves.

Set `RAW=https://…` to use a different host.

### Before a commit

```sh
npm run typecheck
npm run lint          # npm run lint:fix formats
npm run build
```

For a change that should not change the output (a move, a rename, a comment), compare
`dist/nginx-before.html` and `dist/nginx-after.html` with a build from before the change: they
should be byte-identical. Every push to `master` deploys raw.communitydragon.org (see the
[Build and deploy](#build-and-deploy)).

## Build and deploy

```sh
npm run build      # or `npm run build:raw` at the root: vite build, then a report of every file's size
```

`dist/` is the entire contents of raw's `/.theme/` folder:

```
dist/nginx-before.html   -> /.theme/nginx-before.html   (fancyindex_header)
dist/nginx-after.html    -> /.theme/nginx-after.html    (fancyindex_footer)
dist/404.html, 500.html  -> /.theme/404.html, 500.html  (error_page)
dist/cn/*                -> /.theme/cn/*                (the same pages in Chinese, for /cn/)
dist/r/*                 -> /.theme/r/*  (search.<hash>.js, worker.<hash>.js, <asset>.<hash>.<ext>)
```

The header and footer inline `scripts/head/head.ts`, `styles/page.css` and `scripts/page/page.ts`.
Everything they load comes from `/.theme/r/` by absolute URL. The build fails if either page keeps
a `/src/` URL (a source file or an unhashed asset), a placeholder, or a file it references that the build lacks.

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

Where each part of the page lives, the rules for new code, the class names and how a page load
and a search run are in [ARCHITECTURE.md](ARCHITECTURE.md).
