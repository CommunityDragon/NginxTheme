# Search

Client-side file search over `/<patch>/cdragon/files.exported.txt`. No server changes and no extra index files. The palette is a lazy Preact chunk; a module Web Worker does the download, indexing, storage and queries.

## Layout

| path                     | what it is                                                                                                                                                                                                                                                                                |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/extensions/search/` | the extension: `manifest.ts` (triggers), `index.ts` (registers `search.open`), `mount.tsx` (host element, page lock, open/close)                                                                                                                                                          |
| `components/`            | the palette's parts, each with its own `.css` (shipped as the chunk's stylesheet): `Palette`, `SearchBar`, `ScopeBar`, `Results`, `ResultRow`, `Footer`, plus `Icon` and `Path` helpers                                                                                                   |
| `state/`                 | the controller: `usePalette` composes `useResults` (worker results), `useMotion` (selection and row animation) and `useCut` (path cutting); `derive` is the pure part (rows, body, status); `link` talks to the worker; `session`, `recent`, `paths`, `measure`, `copy` are small helpers |
| `strings.ts`, `types.ts` | the inline English text (the other languages come through `t`), shared types                                                                                                                                                                                                              |
| `src/lib/search/`        | the engine: pure TS with no DOM, so node can run it. `index.ts` is the `Index` class; `signature`, `text`, `scan`, `query`, `persist` split it by concern                                                                                                                                 |
| `src/lib/search/bench/`  | the benches (below)                                                                                                                                                                                                                                                                       |
| `src/workers/search/`    | the worker: `worker.ts` (state machine, query runner), `protocol.ts` (messages shared with the palette), `cache.ts` (IndexedDB), `source.ts` (list URL and revalidation)                                                                                                                  |

## API

```ts
// registered by index.ts; core runs it on a click on any [data-search], "/" or Ctrl/Cmd+K
ctx.commands.run("search.open");

// mount.tsx, every option given (the bench does this)
mountSearch(hostEl, {
  patch: "lol/latest",
  prefix: "game/assets/characters/",
  t,
  lang: "en",
  from: btn,
  kb: false,
});
```

- Left out, the host is `#searchRoot` (made when missing), `t` reads `CD.L`, `lang` is `CD.lang`, and `q` is the missing name on the 404 page. `home` (the channel searched outside a patch) stands in for an empty `patch`.
- `prefix` is the folder being viewed, relative to the patch. `""` is the patch root, which hides the scope toggle.
- `t(key)` returns the translation; `""` or the key itself falls back to the English in `strings.ts`. Placeholders are `{n}`, `{pct}` and `{q}`; plurals are `key.one` / `key.other` / ….
- `from` is what opened it and `kb` says it came from the keyboard: only then does focus go back there on close.
- `mountSearch` is idempotent: later calls update the options and reopen, or (when open) refocus the field. It installs no shortcuts; core owns them.
- The CSS is imported by the components, so Vite ships it with the chunk and the preload helper loads it before the palette runs. Classes are `cds-*`; colours come from the page's template variables, with fallbacks.

## Bench

Run from `themes/explore` with a `files.exported.txt` (for example from `https://raw.communitydragon.org/latest/cdragon/`):

```sh
node src/lib/search/bench/check.mjs <file> [sliceLines]   # correctness: build, search, save and restore agree
node src/lib/search/bench/bench.mjs <file> [--sweep]      # build time, index size, query latency
SEARCH_TOOLS=/dir/with/node_modules node src/lib/search/bench/browser.mjs <file>   # headless Chromium end to end
```

`browser.mjs` needs `esbuild` and `playwright-core`, which are not project dependencies (point `SEARCH_TOOLS` at a directory that has them).
