# Search

Client-side file search over the patch's list of files: `/<patch>/cdragon/files.all.txt` when there is one, else `files.exported.txt`. No extra index files. In League's latest patch and PBE a search of the whole patch also finds champions, abilities, items, runes and augments by name, from `/<patch>/cdragon/names/<language>.json` (`state/things.ts`, `state/name-lists.ts`, `state/use-things.ts`): at most four, above the files, each leading to its page in Champions and items; in Teamfight Tactics, Legends of Runeterra, 2XKO and VALORANT those of their own pages (champions, traits, cards, relics, powers, guardians, boards, fighters, moves, skins, stickers, agents, sprays). What players of League and of Teamfight Tactics collect comes from `/<patch>/cdragon/collectibles/<language>.json` in the same way; a legend is there once, with its first level. A pasted link to one of our sites, or a path as the games' own files write it (`/lol-game-data/assets/ASSETS/…`, `ASSETS/….dds`, `/Game/….T_Icon`), is searched as the path it means, in the whole patch (`state/pasted.ts`). When nothing matches, the words are tried as the word for one of each: `rank emblems` as `rank emblem` (`src/lib/search/one-of-each.ts`). An id of VALORANT (`34306910-4783-d3be-134a-6ea547cf8098`, in any case) finds what it belongs to, through `/<patch>/cdragon/uuids.json`, which is loaded only then (`state/id-thing.ts`, `state/use-id-thing.ts`). The palette is a lazy Preact chunk; a module Web Worker does the download, indexing, storage and queries.

## Layout

| path                     | what it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/extensions/search/` | the extension: `manifest.ts` (triggers), `index.ts` (the setup: gives the `search.open` command, imports the sheet), `search.css` (the one sheet)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `components/`            | the palette's parts, one `.tsx` file each: `Palette` (the dialog), `SearchBar`, `ScopeBar`, `Results` → `ResultsBody` (the notices) → `ResultList` → `ResultRow` (`RowPicture`: its icon, or the image itself), `Footer`, and `PaletteIcon`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `state/`                 | `mount.tsx` (host element, viewport tracking, open/close; `page-lock`), and the controller: `use-palette` composes `use-query` (the text, scope and result count asked), `use-results` (worker results), `use-selection` (the row chosen), `use-motion` (row animation), `use-copy-feedback` (the copied mark), `use-leaving` (busy and slow waits) and `use-cut` (path cutting), with `keyboard` and `actions` for keys and choosing a row; `use-scope-fit` (what of the scope row fits) is the scope row's own; `derive` is the pure part (rows, body, status), `highlight` draws marked and cut paths, `link` talks to the worker, and `strings` (the inline English), `types`, `session`, `recent`, `paths`, `measure`, `copy` are small helpers |
| `src/lib/search/`        | the engine: pure TS with no DOM, so node can run it. `search-index.ts` is the `Index` class; `build` and `dir-table` fill it, `names` and `persist` store it, `query` runs a search over `query-terms`, `query-dirs`, `query-paths`, `query-folders`, `query-scan` and `query-hits`, with `scan-dirs`/`scan-blocks` (hot loops), `top`, `signature`, `text` and `types`                                                                                                                                                                                                                                                                                                                                                                              |
| `src/lib/search/bench/`  | the benches (below)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `src/workers/search/`    | the worker: `worker.ts` (entry, message handler), `worker-state.ts` (the state the modules share), `load.ts` (IndexedDB or network, indexing while it streams), `queries.ts` (the sliced query runner), `protocol.ts` (messages shared with the palette), `cache.ts` (IndexedDB), `source.ts` (list URL and revalidation)                                                                                                                                                                                                                                                                                                                                                                                                                            |

## API

```ts
// given by index.ts; core runs it on a click on any [data-search], "/" or Ctrl/Cmd+K
ext.run("search.open");

// state/mount.tsx, every option given (the bench does this)
mountSearch(hostEl, {
  patch: "lol/latest",
  prefix: "game/assets/characters/",
  t,
  lang: "en",
  from: btn,
  fromKeyboard: false,
});
```

- The extension's host is `#searchRoot`, its overlay box (`ext.page.mount("overlay")`), made on the first open. Left out, `t` reads `CD.dictionary`, `lang` is `CD.lang`, and `query` is the missing name on the 404 page. `home` (the channel searched outside a patch) stands in for an empty `patch`.
- `prefix` is the folder being viewed, relative to the patch. `""` is the patch root, which hides the scope toggle.
- `t(key)` returns the translation; `""` or the key itself falls back to the English in `state/strings.ts`. Placeholders are `{n}`, `{pct}` and `{q}`; plurals are `key.one` / `key.other` / ….
- `from` is what opened it and `fromKeyboard` says it came from the keyboard: only then does focus go back there on close.
- `mountSearch` is idempotent: later calls update the options and reopen, or (when open) refocus the field. It installs no shortcuts; core owns them.
- `unmountSearch()` runs when the extension's signal aborts: turned off in Settings, the palette closes at once (the page unlocks), its tree goes and the worker stops.
- The CSS is one sheet, `search.css`, imported by `index.ts`, so Vite ships it with the chunk and the preload helper loads it before the palette runs. Classes are BEM `search-*`. The shell's nav styles and navmenu also use `search-palette`, `search-palette__dialog` and `is-closing`, so a rename there reaches them too. Colours come from the page's template variables, with fallbacks.

## Bench

Run from `themes/explore` with a `files.exported.txt` (for example from `https://raw.communitydragon.org/latest/cdragon/`):

```sh
node src/lib/search/bench/check.mjs <file> [sliceLines]   # correctness: build, search, save and restore agree
node src/lib/search/bench/bench.mjs <file> [--sweep]      # build time, index size, query latency
SEARCH_TOOLS=/dir/with/node_modules node src/lib/search/bench/browser.mjs <file>   # headless Chromium end to end
```

`browser.mjs` needs `esbuild` and `playwright-core`, which are not project dependencies (point `SEARCH_TOOLS` at a directory that has them).
