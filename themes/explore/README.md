# Explore theme

The theme of explore.communitydragon.org: the two HTML files that nginx's fancyindex wraps around
every directory listing, plus hashed assets. It is a Preact app built with Vite, runs only in the
browser, and needs no nginx or server changes.

## Develop

Run `npm install` once, at the repo root (one lock for both workspaces). Then, in `themes/explore/`
(or from the root, as `npm run <script> -w explore`):

```sh
npm run dev        # http://localhost:5173/lol/latest/ : live listings wrapped in the local build
npm run build      # dist/, the i18n summary and a size report
npm run size       # the size report alone
npm run i18n:check # every missing, extra or drifted string (--strict: exit 1 if any)
```

- `PORT=5180 npm run dev` changes the port.
- `UPSTREAM=http://127.0.0.1:8080 npm run dev` uses a local nginx in place of the live site.
- `FIND=http://localhost:5190 npm run dev` asks another server than the live site for pictures (`/find`).
- There is no hot reload, because production has none: reload after a rebuild.

### Before a commit

```sh
npm run lint                  # Biome, the import rules and the name check; npm run lint:fix formats
npx tsc -p . --noEmit         # tooling
npx tsc -p src --noEmit       # the page code
npx tsc -p src/workers --noEmit
npm run build                 # must end with "0 missing" in the i18n line, then the size report
```

`npm run typecheck` runs the three `tsc` commands. A change that should not change the output (a
move, a rename, a comment) should leave the build byte-identical apart from hashes.

## Build and deploy

`master` is what explore.communitydragon.org runs. A push to it runs
[`.github/workflows/deploy.yml`](../../.github/workflows/deploy.yml), which:

1. installs with `npm ci` (Node 24);
2. typechecks and lints. Raw's must pass. Explore's only warn for now, so read the warnings;
3. runs `npm run build`, which builds both themes;
4. writes a `SHA256SUMS` file into each `dist/` and packs it as a tarball;
5. uploads the tarballs and [`deploy/install-theme.sh`](../../deploy/install-theme.sh) over ssh, and
   runs `install-theme.sh explore`, then `raw`;
6. purges Cloudflare for explore.communitydragon.org (not raw's host), when the `CF_API_TOKEN` and
   `CF_ZONE_ID` secrets are set, then fetches a hashed file through the public site to compare it.

`install-theme.sh` backs up the live tree to `/srv/theme/backups/` first; no backup, no deploy. It
adds the new hashed files under `v5/` without deleting any, so pages Cloudflare still caches keep
working, then swaps the pages last (the ones `dist/pages.json` lists). It checks every installed
file against `SHA256SUMS` and asks the local nginx for them, and it logs to
`/srv/theme/deploys.log`. A build whose files are all live already is only checked. The details are
in the [root README](../../README.md#deploy).

## Read next

- [ARCHITECTURE.md](ARCHITECTURE.md): where things live, where new code goes, the import rules, class
  names, and what runs when. The larger views have a section each, such as the 3D viewers, the map and
  [the interface of the game](ARCHITECTURE.md#the-interface-of-the-game-interface), whose screens are
  drawn live.
- [src/extensions/README.md](src/extensions/README.md): how to write an extension or add a game.
