# Explore theme

The theme of explore.communitydragon.org: two HTML files that nginx's fancyindex wraps around every
directory listing, plus hashed assets. It is client-side only and needs no nginx or server changes.
It is the `explore` workspace of this repo: run `npm install` once at the repo root, then these in
`themes/explore/` (or from the root, as `npm run <script> -w explore`):

```sh
npm run dev        # http://localhost:5173/lol/latest/ : live listings wrapped in the local build
npm run build      # dist/ + size report (fails when over budget)
npm run typecheck
npm run lint
```

- `PORT=5180 npm run dev` changes the port.
- `UPSTREAM=http://127.0.0.1:8080 npm run dev` uses a local nginx in place of the live site.

`master` is what explore.communitydragon.org runs; a push to it deploys `dist/` to
`/srv/theme/client` (see the [root README](../../README.md#deploy)). Every hashed file under `v5/` stays
installed, so pages Cloudflare still caches keep working; the pages (`nginx-before.html`,
`nginx-after.html`, `header.html`, `footer.html`, `home.html`, `404.html`) are swapped last.

How a page is built, the source layout, i18n, sizes and known gaps are in
[ARCHITECTURE.md](ARCHITECTURE.md). Every feature is an extension, and so is every game: the guide
to writing one is [src/extensions/README.md](src/extensions/README.md).
