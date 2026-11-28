# Contributing to the raw theme

Where a change goes, and the rules that keep `src/` easy to find your way in. The
[README](README.md#where-things-live) maps every part of the page to its files.

## Where new code goes

- **`src/` holds `html/`, `styles/` and `scripts/` and nothing else.** No file goes in the root
  of `src/`, and none of the three trees mixes in another kind of file.
- **A part of the page has the same name in all three trees.** The nav is `html/nav.html`,
  `styles/parts/nav*.css` and `scripts/page/nav/`. A new part gets a partial in `html/` (with an
  include in `index.html`), a file in `styles/parts/` (imported from `styles/page.css`, in page
  order) and, if it has code, a folder in `scripts/page/` with one init function that
  `page/page.ts` calls.
- **A rule goes in the file of the part it styles.** A style more than one part uses goes in
  `styles/components/`; what one kind of page changes in `styles/pages/`; what a state of the
  whole page changes in `styles/states/`. `styles/page.css` only imports.
- **The order within a CSS file:** the base rules, then light mode, phones (up to 860px wide),
  short landscape screens and touch screens.
- **Don't add cascade layers (`@layer`).** Safari 15.0 to 15.3 lack them, and the order of the
  imports in `page.css` is the cascade.

## Imports between scripts

`scripts/` has one folder per program: `head/`, `page/`, `search/` and `worker/`, plus
`shared/`. `npm run lint` fails on an import that breaks these rules:

- **A program imports from its own folder and from `shared/`, and nowhere else.** `shared/`
  imports from nothing outside itself.
- **The only crossings:** `page/` imports `search/search.ts` (with `import()`, so the search stays
  a chunk of its own) and `search/search-context.ts` (what the page hands the search); `search/`
  imports `worker/worker.ts?worker` and `worker/protocol.ts` (the messages' types).
- **The parts in `page/` (`nav/`, `search-fields/`, `listing/`) don't import from each other.**
  What two of them need goes in `shared/`, or `page/page.ts` passes it from one init function to
  the next.
- **No barrel files**, modules that only re-export others: import from the file that declares the
  thing. The search's entry, `search/search.ts`, is the one exception.
- **No `util`, `utils`, `constants` or `state` file without a prefix** that says whose it
  is (`search-state.ts`, `listing-state.ts`). A constant lives next to the code that uses it.

## Before a commit

```sh
npm run typecheck
npm run lint          # npm run lint:fix formats
npm run build
```

For a change that should not change the output (a move, a rename, a comment), compare
`dist/nginx-before.html` and `dist/nginx-after.html` with a build from before the change: they
should be byte-identical. For a change that should look and behave the same but changes the
output (a refactor, moved CSS), run `npm run parity`: it builds `origin/master` (or the ref given
as `npm run parity -- <ref>`) and this tree, opens the same pages on both in Chromium and WebKit,
on desktop, phone and short screens, and fails if a pixel, an element's computed style or a
scripted check differs. It needs Playwright's browsers once (`npx playwright install
chromium-headless-shell webkit`); the screenshots, their diffs and `report.json` go to
`node_modules/.parity/report/`. Every push to `master` deploys raw.communitydragon.org (see the
[README](README.md#build-and-deploy)).
