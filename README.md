# CommunityDragon nginx themes

The themes of two CommunityDragon sites, as npm workspaces under `themes/`:

| Workspace                                     | Site                        | Installed into                             |
| --------------------------------------------- | --------------------------- | ------------------------------------------ |
| [`themes/explore/`](themes/explore/README.md) | explore.communitydragon.org | `/srv/theme/client` (served as `/.theme/`) |
| [`themes/raw/`](themes/raw/README.md)         | raw.communitydragon.org     | `/srv/storage/raw/.theme`                  |

Both are client-side only: HTML files that nginx's fancyindex wraps around every directory listing,
plus assets. The one thing a vhost does for them beyond fancyindex is send their status pages
([Pages](#pages)).

```sh
npm install              # once, at the root: one lock and one node_modules for both
npm run build            # both: themes/explore/dist and themes/raw/dist, each with its size report
npm run build:explore    # or one of them (build:raw)
npm run dev:explore      # http://localhost:5173/lol/latest/
npm run dev:raw          # http://localhost:8080/
npm run typecheck
npm run lint
npm run test -w explore
```

Any workspace script runs from the root as `npm run <script> -w explore` (or `-w raw`), or as
`npm run <script>` inside the workspace.

## Shared code

`shared/` holds what both themes use. Each imports it by a relative path, and
`npm run lint:shared` checks it (CI too).

- `shared/tooling/pages.ts`: the page convention (`src/pages/`, with the parts in `src/parts/`) and
  the builder that puts each page in its layout.
- `shared/tooling/size.ts`: the size report each build ends with, for reading, not for limits.
- `shared/tooling/touch.ts`: writes each `:hover` of the stylesheets for a mouse, and as `:active` for a
  finger, where it would stay until the next tap. So write plain `:hover`.
- `shared/games/<id>/`: one folder per game, its data (`game.ts`), names and images;
  [`shared/games/types.ts`](shared/games/types.ts) says what a folder holds. Both themes list the
  games from these (`shared/tooling/games.ts` reads them), so adding a game is adding a folder.
- `shared/brand/`: the brand images both themes use (the logos, the touch icon). Raw's pages name
  one as `/shared/brand/<file>`; explore's as `%img:<name>%`, like its own images.
- `shared/styles/tokens.css`: the colours, shadows and fonts both themes use, light and dark. Each
  theme's stylesheet imports it first; a theme's own tokens follow in its own sheet.

## Pages

Both themes write their pages from `src/pages/`, in the convention of `shared/tooling/pages.ts`
(what a part of a page includes is in `src/parts/`):

| Source          | Written to `dist/` as                   | What nginx does with it                                   |
| --------------- | --------------------------------------- | --------------------------------------------------------- |
| `_layout.html`  | (the frame of every page below)         |                                                           |
| `_listing.html` | `nginx-before.html`, `nginx-after.html` | fancyindex's header and footer around every listing       |
| `index.html`    | `pages/index.html`                      | the site's root (explore; raw's root is a listing)        |
| `<name>.html`   | `pages/<name>.html`                     | a page of its own, at `/<name>/` (none yet)               |
| `_404.html`     | `404.html`                              | sent for a missing address (`error_page 404`)             |
| `_500.html`     | `500.html`                              | sent when the server fails (`error_page 500 502 503 504`) |

Each build also writes `dist/pages.json`: every page file (`files`, which the deploy requires,
checks and asks nginx for), the listing's two (and the Chinese ones, `cn`), the root and the status
page for each code. Both dev servers serve the status pages too.

Explore's build also writes `dist/link-previews.json`: the names and texts chat apps show for a shared
address (`tooling/plugin/previews.ts`). They run no JavaScript, so the server puts them in the head. Its
`lists` say which views have lists with a page for each thing, and what the address calls one: the server
names those pages and puts them in the sitemap. A new view with such lists adds its `PARAMETERS` to
`LISTS` there.

### Editions

Every page exists twice: the global edition, and the Chinese one, whose home is `communitydragon.cn`
(`explore.communitydragon.cn/lol/latest/` is `explore.communitydragon.org/lol/latest/` in Chinese). Old
links that start with `/cn/` lead there. On a host without a Chinese name, such as staging and the dev
servers, the Chinese edition is under `/cn/`. The files are the same; only the pages differ. The build
writes the Chinese pages to `dist/cn/` from the same sources (`shared/tooling/editions.ts`):

- `%global%…%/global%` and `%cn%…%/cn%` in a page hold what only one edition has: the Discord links
  in one, the KOOK ones in the other. The Chinese pages load and link nothing that China blocks.
- The text is translated at build time. Links to the site's own pages start with `/cn/`, those to our
  other sites use their Chinese names.
- The footer has the number of the site's registration in China (ICP), which a site there must show.

nginx picks the pages of `/.theme/cn/` by the host, and takes the `/cn/` out of their links there:

```nginx
map $host $edition { default ""; "~\.communitydragon\.cn$" "/cn"; }

location ~ ^/\.theme/(?<page>nginx-before|nginx-after|404|500)\.html$ {
    alias /srv/theme/client$edition/$page.html;
}
```

In code, `CD.edition` (explore) says which edition the page is, `CD.pathname` is the address without
`/cn`, and `pageUrl()` puts it back in a link set by hand (`CD.base` is empty on `communitydragon.cn`).

### Status pages

nginx sends a status page at the address that failed, with that status, so everything it loads is
an absolute `/.theme/` URL and its script reads the address to say what went wrong. The codes each
page answers are `STATUS_PAGES` in `shared/tooling/pages.ts`; a build fails on a status page no
vhost sends and on one that is missing. A vhost sends them with

```nginx
error_page 404 /.theme/404.html;
error_page 500 502 503 504 /.theme/500.html;
```

The vhosts are not in this repo. Adding a status page is a line here, its entry in `STATUS_PAGES`
and its `src/pages/_<code>.html` in both themes.

## Deploy

`master` is what both sites run. A push to it deploys: the [deploy workflow](.github/workflows/deploy.yml)
installs with Node 24 and `npm ci`, typechecks and lints (raw must pass; explore's
only warn for now), builds both themes, uploads each `dist/` and runs
[deploy/install-theme.sh](deploy/install-theme.sh) `explore`, then `raw`, on the server as `deploy`.
For each theme the script:

- only checks a build whose every file is already live, and installs nothing
- backs up the live tree to `/srv/theme/backups/client-ci-*.tar.gz` (explore) or `raw-ci-*.tar.gz`
  (no backup, no deploy)
- adds the new files under `v5/` (explore) or `r/` (raw) without deleting old ones, so cached pages
  keep working
- swaps the pages last
- checks every file against the build's SHA256SUMS and against what the local nginx serves: each
  page of `pages.json` loads the build's script, and (explore) a missing address gets the 404
- logs the deploy to `/srv/theme/deploys.log`

Rerun a deploy from the Actions tab (workflow_dispatch). Cloudflare is purged for
explore.communitydragon.org only, and only when the repo has `CF_API_TOKEN` and `CF_ZONE_ID`
secrets; otherwise purge that hostname in the dashboard. raw.communitydragon.org is never purged by
hostname, since that would also drop the game files Cloudflare caches for it; its listings pick up a
new header within the hour. To see what a build would change without installing it, run
`bash install-theme.sh <explore|raw> theme.tgz <sha> --dry-run` on the server.
