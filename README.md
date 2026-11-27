# CommunityDragon Nginx Theme

The theme of raw.communitydragon.org: two HTML files that nginx's fancyindex wraps around every
directory listing, plus hashed assets. It is client-side only and needs no nginx or server changes.

```sh
npm install
npm run dev        # http://localhost:5173/latest/ : live listings wrapped in the local build
npm run build      # dist/ + size report (fails when over budget)
npm run typecheck
npm run lint
```

- `PORT=5180 npm run dev` changes the port.
- `UPSTREAM=http://127.0.0.1:8080 npm run dev` uses a local nginx in place of the live site.

`master` is what explore.communitydragon.org runs. A push to it deploys: the
[deploy workflow](.github/workflows/deploy.yml) builds with Node 24 and `npm ci`, uploads `dist/`
and runs [scripts/install-theme.sh](scripts/install-theme.sh) on the server as `deploy`. The script:

- backs up `/srv/theme/client` to `/srv/theme/backups/client-ci-*.tar.gz` (no backup, no deploy)
- adds the new hashed files under `v5/` without deleting old ones, so cached pages keep working
- swaps `nginx-before.html`, `nginx-after.html`, `header.html`, `footer.html`, `home.html` and
  `404.html` last
- checks every file against the build's SHA256SUMS and against what the local nginx serves
- logs the deploy to `/srv/theme/deploys.log`

Rerun a deploy from the Actions tab (workflow_dispatch). Cloudflare is purged only when the repo
has `CF_API_TOKEN` and `CF_ZONE_ID` secrets; otherwise purge `explore.communitydragon.org` in the
dashboard. To see what a build would change, without installing it:
`bash scripts/install-theme.sh theme.tgz <sha> --dry-run` on the server.

Architecture, island API, i18n, sizes and next steps are in [V5-NOTES.md](V5-NOTES.md).
