# src/search: client-side file search

This folder holds the search for `/<patch>/cdragon/files.exported.txt`. It needs no server changes and no extra index files. The palette is rendered with Preact, and a module Web Worker does all download, indexing, storage and query work.

| file        | what it is                                                                                                                        |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `index.ts`  | Palette UI (lazy chunk) and `mountSearch()`                                                                                       |
| `worker.ts` | Worker. Handles streaming download, IndexedDB cache, revalidation and the sliced query runner. Its protocol types are at the top. |
| `engine.ts` | Index and search. Pure TS with no DOM, so node can run it too.                                                                    |
| `bench/`    | `check.mjs` (correctness), `bench.mjs` (node latency and parameter sweep), `browser.mjs` (headless Chromium end to end)           |

## API

```ts
// core app, on first focus / pointerdown / "/" / Ctrl+K:
const { mountSearch } = await import("./search/index.ts");
mountSearch(hostEl, { patch: "latest", prefix: "game/assets/characters/", t });
```

- `patch` is the top-level folder (`latest`, `pbe`, `15.1`, …).
- `prefix` is the folder being viewed, relative to the patch.
  - A leading `/`, the patch name and a missing trailing `/` are all tolerated.
  - `""` means the patch root, which hides the scope toggle.
- `t(key)` returns the translation. If it returns `""` or the key itself, the English fallback in `index.ts` is used.
  - `{n}`, `{pct}` and `{q}` are placeholders.
- `mountSearch` is idempotent.
  - Later calls update the opts and reopen the palette.
  - The first call installs global `Ctrl/Cmd+K` and `/` shortcuts. `/` is ignored while the user is typing in a field.
  - If a page input has focus and holds text when the chunk arrives, that text becomes the initial query.
- The worker is created with `new Worker(new URL("./worker.ts", import.meta.url), {type: "module"})`, a pattern Vite bundles on its own.
- The CSS is injected once as `<style id="cds-css">`.
  - Classes are `cds-*`.
  - Colours come from the v5 template variables (`--bg --fg --muted --faint --surface --elev --accent --hover-2 --edge`), with fallbacks.

### Keys (`t()`)

- `search.label`
- `search.placeholder`
- `search.folder`
- `search.patch`
- `search.noFolder`
- `search.loading`
- `search.indexing` `{pct}`
- `search.indexingN` `{n}`
- `search.partial`
- `search.results` `{n}`
- `search.result`
- `search.empty` `{q}`
- `search.emptyHint`
- `search.recent`
- `search.opened`
- `search.clear`
- `search.more`
- `search.copy`
- `search.copied`
- `search.close`
- `search.retry`
- `search.errOffline`
- `search.errMissing`
- `search.errFailed`
- `search.kMove`
- `search.kOpen`
- `search.kCopy`
- `search.kScope`
- `search.kClose`

### Palette

- **Rows:** each row is a real `<a href>`, so middle-click and long-press work.
  - Matches are highlighted.
  - Each row has a file or folder icon and a copy-link button. On touch devices the button is always visible.
- **Keyboard:**

  | Key              | Action                                   |
  | ---------------- | ---------------------------------------- |
  | `↑` `↓`          | Move (wraps)                             |
  | `PgUp` `PgDn`    | Move ±8                                  |
  | `Enter`          | Open                                     |
  | `Ctrl/Cmd+Enter` | Open in a new tab                        |
  | `Shift+Enter`    | Copy the URL                             |
  | `Tab`            | Toggle scope (this folder / whole patch) |
  | `Esc`            | Close                                    |
- **More results:** "Show more" adds 100 rows, up to a limit of 1000.
- **Recents:** recent searches and recently opened files are kept in `localStorage["cd.search.recent"]`, 6 of each. They are recorded when a result is opened.
- **Persistence:** the query and scope survive closing and reopening, until the page reloads.
- **Mobile:** at 640 px wide or less the palette is full screen, with a close button.
- **ARIA:** combobox, listbox and option roles, inside a dialog.

## Design

### Engine (`engine.ts`)

- **Input format:** the list is sorted, with one path per line.
  - The lines are split into a directory table (69k dirs on `latest`) and per-file names plus a dir id.
  - Names are lower-cased into pieces of 8192 files, each piece one string separated by `\n`.
  - When the original case differs, a second copy keeps it for display.
- **Directories:**
  - Directories get preorder ids with `[first, end)` ranges.
  - Scoping to a folder is a range check.
  - A segment table answers queries like `champions/ahri`.
- **Block signatures (`bs=6, tri=11`):**
  - Each block of 64 files carries a 4096-bit exact bigram mask and a 2048-bit hashed trigram mask.
  - A query term must pass both masks before the block's names are scanned with `String.indexOf`.
  - Directory names are matched once per query, not once per file.
- **Query syntax:**
  - Whitespace separates terms, and all terms must match (AND).
  - A term can match the filename or any part of the path.
  - `*` is a glob.
  - A `/` in a term matches across path segments.
- **Ranking:** filename beats directory, then exact or prefix match beats a match in the middle, then match position, then shallower depth, then path order.
  - The rank key is packed into one float.
  - The top K are kept in a small sorted array, so there is no full sort.
- **Search loop:**
  - `search()` is a generator. It yields every 32 blocks once 4 ms have passed.
  - Each yield can produce a partial top-K snapshot.
  - A refinement cache restricts the scan when a query extends the previous one, which is the typing case.
- **Is the trigram layer worth it?** The node sweep on `latest` (`bench.mjs --sweep`, host load about 20) says yes, modestly:

  | config                               | cold p50 | cold p95 | signature size |
  | ------------------------------------ | -------- | -------- | -------------- |
  | linear scan, no index (`--baseline`) | 37.9 ms  | 97.7 ms  | —              |
  | bigram only                          | 5.44 ms  | 31.5 ms  | 5.7 MB         |
  | bigram + 2^11 trigram (chosen)       | 4.47 ms  | 29.9 ms  | 8.6 MB         |
  | bigram + 2^13 trigram                | 4.56 ms  | 28.0 ms  | 17.2 MB        |

### Worker (`worker.ts`)

- **Cache hit:** `open(patch)` reads IndexedDB and fetches the validator in parallel.
  - The validator comes from the nginx JSON listing `/json/<patch>/cdragon/` (`mtime|size`), with a HEAD request as fallback.
  - On a hit the cached index is served immediately.
  - If the validator differs, the list is downloaded again in the background and swapped in when it is complete (stale-while-revalidate).
- **Cache miss:** the response body is streamed and fed to the index chunk by chunk.
  - State is posted every 100 ms or more, and drives "Indexing x%".
  - The current query re-runs every 300 ms, so results appear while the download is still running.
- **IndexedDB layout:** the database is `cdragon-search`.
  - Each patch is stored as one record with small `meta` and a single **Blob** holding the typed arrays and encoded strings.
  - Reading a Blob is far cheaper than reading about 43 MB of strings or ArrayBuffers through structured clone: 120–165 ms versus 40–90 ms on this host.
  - Name pieces decode lazily, on first use or in idle 6 ms slices.
- **Eviction:** the 3 most recently used patches are kept.
  - On a quota error the worker evicts older patches and retries, then tries an ArrayBuffer record.
  - If that also fails, or IDB is unavailable (private mode, or a 3 s open timeout), the index lives in memory only (`src: "mem"`).
- **Queries** run in 8 ms slices scheduled with MessageChannel.
  - A newer query replaces the running one between slices, so stale work never blocks.
  - Long scans post partial results every 100 ms.
- **Errors:**
  - A 404 shows "missing".
  - A fetch exception shows "offline" when `navigator.onLine` is false, otherwise "failed".
  - A mid-stream error keeps what was indexed so far.
  - Retry is offered in each case.

## Measured (latest: 750,889 files, 57.9 MB raw, 5.6 MB gzip)

**Setup:** headless Chromium 1248, run with `bench/browser.mjs`, served from a local server that sends gzip and the JSON listing.

**Caveat:** the host was a shared 2026-11-18 box with a load average of **11–23**. All numbers are noisy and pessimistic.

| metric                                                                                   | value                                                                           |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| cold, uncapped: full index (download, parse and build)                                   | 1.14 s                                                                          |
| cold @ 20 Mbit/s: first files searchable                                                 | 22 ms                                                                           |
| cold @ 20 Mbit/s: first "ahri" results                                                   | 240 ms (3,831 hits so far)                                                      |
| cold @ 20 Mbit/s: full index                                                             | 2.0 s (download bound)                                                          |
| IDB save, off the critical path                                                          | 134–165 ms                                                                      |
| warm from IDB: palette ready (main-thread round trip)                                    | p50 **63 ms**, of which the IDB Blob read is 35 ms. One loaded run gave 176 ms. |
| warm first query, including lazy decode of the touched pieces                            | 96 ms                                                                           |
| query round trip on the warm index, 24 mixed queries                                     | **p50 6.0 ms, p95 42 ms**, max 88 ms                                            |
| typing, every prefix awaited                                                             | p50 6.4 ms, p95 78 ms                                                           |
| typical narrow queries (`ahri.bin`, `zed_base`, `1001`, `ahri*.bin`, `champion-summary`) | 2.5–4 ms                                                                        |
| `ahri`                                                                                   | 8 ms                                                                            |
| `characters/ahri`                                                                        | 7 ms                                                                            |
| broad queries: `.png` (600k hits)                                                        | 71 ms                                                                           |
| broad queries: `x` (157k hits)                                                           | 29 ms                                                                           |
| broad queries: `particles` (473k hits)                                                   | 22 ms                                                                           |
| memory, worker (`measureUserAgentSpecificMemory`)                                        | 45 MB. Main-thread cost is negligible.                                          |
| index persisted per patch                                                                | 42.7 MB in IDB (Blob)                                                           |
| `index.ts` chunk, min+gzip, Preact external                                              | **5.3 kB**                                                                      |
| `index.ts` chunk, min+gzip, Preact bundled                                               | 10.7 kB                                                                         |
| `worker.ts` chunk, min+gzip                                                              | **8.2 kB**                                                                      |

The phone budget was "16 ms on a mid-range phone, which is about desktop × 4–6". That means a desktop target of about 3–4 ms.

- Narrow queries meet it.
- `ahri`-class queries are at about 2× the budget.
- Broad single-character or extension queries are well over it.

Even then the UI thread never blocks, because the work runs in the worker in 8 ms slices, stale queries are dropped, and partial results stream in. Note that `--cpu 4` in `browser.mjs` throttles only the page, not the worker, so phone numbers are extrapolated, not measured.

## Bench / check

The tools path is a scratch dir with esbuild, playwright-core and preact, plus a Chromium binary.

```sh
node src/search/bench/check.mjs files.exported.txt
node src/search/bench/bench.mjs files.exported.txt [--sweep] [--baseline]
SEARCH_TOOLS=/path/with/node_modules node src/search/bench/browser.mjs files.exported.txt \
  [--mbps 20] [--cpu 4] [--chrome /path/chrome] [--shots dir] [--json out.json]
```

What each one does:

- `check.mjs` compares every query against a brute-force reference: totals, the top 50 and order. It also checks that a save → Blob → load round trip answers identically.
- `browser.mjs` runs cold, warm ×5, latency, memory, the missing and offline errors, and a desktop plus mobile UI smoke test.

## Known gaps

- **Broad queries are slow.** Queries matching more than 100k files (`.png`, `x`, `a`) take 20–80 ms of worker time. They stay off the main thread and are cancellable, but they are not 16 ms on phones.
- **Case and non-ASCII:** case folding is ASCII only. For non-ASCII paths, highlight offsets can be off by a few characters; none were found in current lists.
- **Memory:** about 45 MB of worker memory and about 43 MB of IDB per cached patch (3 kept). The raw list is 58 MB.
- **Unsorted input** is handled but builds and scopes slower. Every current list is sorted.
- **Unknown folders:** if the viewed folder is not in the list, the search falls back to the whole patch and shows `search.noFolder`.
- **Validator fallback:** revalidation needs the nginx JSON listing or HEAD validators. If neither exists, the cached index is reused until it is evicted.
- **First visit cost:** the first visit to a patch still downloads the 5.6 MB gzip list, as the no-new-files rule requires.
- **Measurement method:** the "typing" latency numbers await each prefix in turn, so they do not credit the stale-query cancellation that real typing benefits from.
