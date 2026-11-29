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
// core/main.ts, on a click on any [data-search], "/" or Ctrl/Cmd+K (pointerdown, hover and focus only prefetch):
const { mountSearch } = await import("./search/index.ts");
mountSearch(null, { ...route, from: btn, kb: false });
// anywhere else (the bench), every option given:
mountSearch(hostEl, {
  patch: "lol/latest",
  prefix: "game/assets/characters/",
  t,
  lang: "en",
  from: btn,
  kb: false,
});
```

- Left out, the host is `#searchRoot` (made when missing), `t` reads `CD.L`, `lang` is `CD.lang`, and `q` is the missing name on the 404 page. Core passes its route as is: `home` (the channel searched outside a patch) stands in for an empty `patch`.
- `patch` is the patch folder (`lol/latest`, `lol/pbe`, `val/latest`, …).
- `prefix` is the folder being viewed, relative to the patch.
  - A leading `/`, the patch name and a missing trailing `/` are all tolerated.
  - `""` means the patch root, which hides the scope toggle.
- `t(key)` returns the translation (`CD.L`, the lazy palette dictionary). If it returns `""` or the key itself, the English in `index.ts` is used.
  - `{n}`, `{pct}` and `{q}` are placeholders. Plurals are `key.one` / `key.few` / … / `key.other`, picked with `Intl.PluralRules(lang)`; numbers and the percentage are formatted with `Intl.NumberFormat(lang)`.
- `q` opens with that text (the 404 page searches for the missing name). `from` is what opened it, `kb` says it was opened from the keyboard: only then does focus go back there on close.
- `mountSearch` is idempotent.
  - Later calls update the opts and reopen the palette; while it is open they only put focus back in its field.
  - It installs no shortcuts of its own: core owns `/` and `Ctrl/Cmd+K`, and focuses a stand-in field in the same gesture when the chunk is still loading, so iOS keeps the keyboard up. Text typed into that field (or a focused page input) becomes the initial query.
  - When the chunk does not load, core imports it once more under a fresh URL (`?<time>`, taken from the preload helper's `<link>`): a failed import stays failed for its URL, and Safari keeps that failure even across a reload, so retrying the same URL can never work there. If that fails too, core checks whether the server answers. If it does not, a toast says so (`search.loadFail`, in the blocking dictionary so it is there offline) and the next tap tries again, again under a fresh URL. If it does, a deploy most likely replaced the build, so core reloads once per tab (`sessionStorage["cd.rl"]`) and opens search on the fresh page, which names the new files.
- The worker is created with `new Worker(new URL("./worker.ts", import.meta.url), {type: "module"})`, a pattern Vite bundles on its own.
- The CSS is injected once as `<style id="cds-css">`.
  - Classes are `cds-*`.
  - Colours come from the v5 template variables (`--bg --fg --muted --surface --elev --accent --hover-2 --edge`), with fallbacks.

### Keys (`t()`)

`palette.label`, `placeholder`, `folder`, `patch`, `noFolder`, `prep` (reading the saved list takes over 350 ms), `dl` and `dlPct` `{pct}` (first download), `dlHint`, `partial`, `nResults` `{n}` (plural), `nMore` `{n}` (plural, "{n}+ results" while the total is still being counted), `empty` `{q}`, `emptyHint`, `recent`, `opened`, `clear`, `more`, `copy`, `copied`, `cancel`, `retry`, `errOffline`, `errMissing`, `errFailed`, `kMove`, `kOpen`, `kCopy`, `kScope`, `kClose`, `kTab`, `kEsc`. The `Ctrl K` hint on the page buttons is `search.ctrlK` (boot).

### Palette

- **Rows:** each row is a real `<a href>` to the file, so middle-click, Ctrl/Cmd-click and long-press work.
  - A plain click or Enter opens a file in its folder's explore page with the details panel on it (`folder/#f=name`); folders open their listing. League's path views and files outside a patch folder open directly.
  - Matches are highlighted. A long folder path gives way in the middle; the last two folders stay visible.
  - Each row has a file or folder icon and a copy-link button (a check mark for 1.6 s once copied). On touch devices the button is always visible and 44 px.
  - While the index is still being built, rows already shown keep their place; new matches go below.
- **Keyboard:** focus stays inside the dialog (Tab cycles; in the field Tab toggles the scope).

  | Key                    | Action                                     |
  | ---------------------- | ------------------------------------------ |
  | `↑` `↓`                | Move (wraps; past the last row loads more) |
  | `PgUp` `PgDn`          | Move ±8                                    |
  | `Ctrl+Home` `Ctrl+End` | First / last row                           |
  | `Enter`                | Open                                       |
  | `Ctrl/Cmd+Enter`       | Open in a new tab                          |
  | `Shift+Enter`          | Copy the URL                               |
  | `Tab`                  | Toggle scope (this folder / whole patch)   |
  | `Esc`                  | Close                                      |

- **Loading:** reading a saved list shows nothing for 350 ms, then "Preparing search…". The first download per patch shows a progress bar under the field and one calm line with the percentage, plus why it is needed. Footers never show timings.
- **More results:** "Show more" adds 100 rows, up to a limit of 1000. It is offered once the top 50 are final.
- **Recents:** recent searches and recently opened files are kept in `localStorage["cd.search.recent"]`, 6 of each. They are recorded when a result is opened.
- **Persistence:** the query, scope and last results survive closing and reopening, until the page reloads.
- **Page under it:** the window (and on iPhone Safari 26 the inner `#sc` scroller) is locked while open and restored without a jump on close; the scroll bar keeps its space.
- **Mobile:** at 640 px wide or less (or 480 px high) the palette is full screen, sized to the visual viewport so the keyboard never covers it, with a Cancel button.
- **ARIA:** combobox, listbox and option roles, inside a modal dialog; counts, errors and "Link copied" are announced through a status region.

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
- **Block signatures (`bs=6, tri=11`):** each block of 64 files carries 7680 bits, bit-sliced in groups of 32 blocks:
  - a 4096-bit exact bigram mask and a 2048-bit hashed trigram mask; a term must pass both before the block's names are scanned with `String.indexOf`;
  - a 512-bit **start table**: hashed name prefixes of 1–4 characters, in two halves (names at the block's smallest depth, and deeper names);
  - a 1024-bit **stem table**: the whole name and every prefix ending before a `.`, so "exact or stem" can be told apart from "plain prefix".
  - Directory names are matched once per query against the ~7k unique segments, not once per file.
- **Query syntax:**
  - Whitespace separates terms, and all terms must match (AND).
  - A term can match the filename or any part of the path.
  - `*` is a glob.
  - A `/` in a term matches across path segments.
- **Ranking key** (lower is better), packed into one float: tier, then depth, then name length, then match position, then file before folder, then path order.
  - The tier is summed over the terms: 0 exact name or stem, 1 name prefix, 2 word start, 3 inside a word, 4 only in a folder.
  - Folders are hits in their own right when their segment matches a plain term, or the tail (or the last head part) of a `/` term, so `skins/base` lists the `…/skins/base/` folders first.
- **Early stop (why broad queries are fast):**
  - For every candidate block, the signature gives a lower bound on its best key: the best tier the tables allow per term, combined with the block's smallest (depth, length). With the two-level start table the bound is the minimum over both depth levels (`bmin`, `bmin2`).
  - Blocks are visited in bound order (a two-pass radix sort over 21-bit bounds).
  - Once the next bound can't beat the 50th key, the top 50 are final. The search yields a **settled** snapshot (`res.partial && res.settled`), then keeps counting the rest, which is cheaper and cancellable.
  - End-anchored globs (`*.ogg`) are prefiltered by suffix before the full glob test.
- **Search loop:**
  - `search()` is a generator. It yields every 32–64 blocks once 4 ms have passed, plus once when the top-K settles.
  - A refinement cache restricts the scan when a query extends the previous one, which is the typing case.
- **Persistence:** `save()` stores name lengths as bytes (255 escapes to a side list) and the file → dir map as runs. `load()` rebuilds both, plus the per-dir own-file ranges and `bmin2`, in about 15–27 ms (node).
- **Is the trigram layer worth it?** The node sweep on `latest` (`bench.mjs --sweep`, first version before the start/stem tables, host load about 20) says yes, modestly:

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
  - State is posted every 100 ms or more, and drives the download progress.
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
  - A settled top-K is posted at once (shown as "{n}+ results"); the final count follows. Long scans also post partial results every 100 ms.
  - The persisted layout version is `V = 5`; older records are ignored and rebuilt.
- **Errors:**
  - A 404 shows "missing".
  - A fetch exception shows "offline" when `navigator.onLine` is false, otherwise "failed".
  - A mid-stream error keeps what was indexed so far.
  - Retry is offered in each case.

## Measured (latest: 750,889 files, 57.9 MB raw, 5.6 MB gzip)

**Setup:** node 26 (`bench.mjs`, engine only) and headless Chromium 1248 (`browser.mjs`: real worker, gzip stream, IndexedDB, main-thread round trip), on a shared host. "top-50" means time until the first 50 results are final (settled snapshot, or the end).

**Focus queries, desktop, ms until the top 50 are final:**

| query        | node p50 / p95 | Chromium p50 / p95 | phone estimate ×4–6, p50 / p95 (Chromium) | hits    |
| ------------ | -------------- | ------------------ | ----------------------------------------- | ------- |
| `ahri`       | 0.80 / 1.00    | 1.16 / 2.83        | 4.6–7.0 / 11–17                           | 9,423   |
| `.png`       | 1.03 / 1.32    | 1.30 / 1.62        | 5.2–7.8 / 6.5–9.7                         | 600,074 |
| `x`          | 1.33 / 1.96    | 1.64 / 1.76        | 6.6–9.8 / 7.0–10.6                        | 156,984 |
| `skins/base` | 1.57 / 2.20    | 1.86 / 2.60        | 7.4–11.2 / 10.4–15.6                      | 55,768  |
| `loadscreen` | 0.85 / 1.18    | 1.13 / 1.93        | 4.5–6.8 / 7.7–11.6                        | 9,888   |

Node uses 27 samples per query and Chromium 10, so the Chromium p95 is close to the max; `ahri` at ×6 p95 is one outlier.

| metric                                                        | value                                                       |
| ------------------------------------------------------------- | ----------------------------------------------------------- |
| 25 mixed queries, top-50 final, Chromium round trip           | p50 1.1 ms, p95 2.7 ms, max 6.2 ms                          |
| typing, every prefix awaited, Chromium                        | p50 1.2 ms, p95 4.0 ms, max 82 ms (`*.`, see gaps)          |
| exact total, counted after the top 50 settle (node)           | `.png` 62 ms, `x` 28 ms, `particles` 15 ms, `tft set` 16 ms |
| cold, uncapped: full index (download, parse and build)        | 1.18 s                                                      |
| cold @ 20 Mbit/s: first files searchable / full index         | 22 ms / 2.0 s (download bound, earlier run)                 |
| IDB save, off the critical path                               | 120 ms                                                      |
| warm from IDB: palette ready (round trip)                     | p50 **82 ms**, of which the Blob read is 26 ms              |
| warm first query, including lazy decode of the touched pieces | 72 ms                                                       |
| index in memory (`bytes()`)                                   | 44.3 MB                                                     |
| index persisted per patch                                     | **40.2 MB** in IDB (Blob)                                   |
| `index.ts` chunk, min+gzip, Preact external / bundled         | **5.3 kB** / 10.7 kB                                        |
| `worker.ts` chunk, min+gzip                                   | **11.5 kB**                                                 |

**What the early-stop work cost:**

- **Worker:** +3.3 kB gzip (8.2 → 11.5 kB).
- **IndexedDB:** the start and stem tables add about 2.2 MB of signature (8.6 → 10.8 MB), which put the entry at 45.0 MB. Compacting name offsets and the file → dir map in `save()` cut 4.8 MB, so the entry is now **40.2 MB**, down from 42.7 MB in the first version.
- **Compaction tradeoff:** `load()` rebuilds both arrays, so it costs a few extra ms of CPU (15–27 ms total in node). Warm-open p50 went from 79 to 82 ms in Chromium, which is within noise and under the 100 ms target, and the Blob read got smaller (28.5 → 26 ms). Memory is unchanged, because the arrays are expanded again in memory.

`--cpu 4` in `browser.mjs` throttles the page through CDP, but it barely slows the worker (×1.3 measured), so the phone column is an estimate (desktop × 4–6), not a measurement.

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

- **No-result globs scan everything.** `*.` (a glob nothing matches) takes about 90–105 ms on desktop, because a suffix can't be bounded from the signature. It runs in 8 ms worker slices and the next keystroke cancels it.
- **Exact totals for broad queries** still take 15–65 ms on desktop after the top 50 settle. Meanwhile the footer shows "{n}+ results".
- **Two-term typing states** with a broad second term (`tft se`, `yasuo s`) take 5–7 ms on desktop, which is over budget on slow phones.
- **Phone numbers are estimates** (desktop × 4–6), not measured on a device.
- **Case and non-ASCII:** case folding is ASCII only. For non-ASCII paths, highlight offsets can be off by a few characters; none were found in current lists.
- **Memory:** about 44 MB of worker memory and about 40 MB of IDB per cached patch (3 kept). The raw list is 58 MB.
- **Unsorted input** is handled but builds and scopes slower, and it does not use the folder-range fast paths. Every current list is sorted.
- **Unknown folders:** if the viewed folder is not in the list, the search falls back to the whole patch and shows `palette.noFolder`.
- **Validator fallback:** revalidation needs the nginx JSON listing or HEAD validators. If neither exists, the cached index is reused until it is evicted.
- **First visit cost:** the first visit to a patch still downloads the 5.6 MB gzip list, as the no-new-files rule requires.
- **Measurement method:** the "typing" latency numbers await each prefix in turn, so they do not credit the stale-query cancellation that real typing benefits from.
