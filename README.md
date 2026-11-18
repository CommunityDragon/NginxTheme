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

Deploy the contents of `dist/` to the theme root that nginx serves as `/.theme/`:

- `nginx-before.html`
- `nginx-after.html`
- `v5/`

Architecture, island API, i18n, sizes and next steps are in [V5-NOTES.md](V5-NOTES.md).
