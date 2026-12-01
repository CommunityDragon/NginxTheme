# Extensions

Every feature beyond the plain listing is an extension: the menus, search, the details panel, the
landing pages, each game. An extension is one folder here; a game is one folder of
[`shared/games/`](../../../../shared/games/), which raw lists too. Core knows an extension through
its line in [`index.ts`](index.ts): its manifest and its `import()`. It loads the code only when the
manifest says so. A user can turn every extension off in Settings except Settings itself.

The types are in [`src/core/ext/api.ts`](../core/ext/api.ts): `Manifest`, `Condition`, `Command`,
`Setting`, `FileAction` and `Ctx`;
`Game` is in [`shared/games/types.ts`](../../../../shared/games/types.ts). Each field is documented
there.

## A folder

```
src/extensions/<id>/
  manifest.ts         data: when to activate, what it contributes
  index.tsx           the code, a lazy chunk (index.ts without JSX)
  <id>.css            optional; imported by index, so it ships with the chunk
  components/<Name>.tsx  optional; its own components, one per file, named after it
  state/<name>.ts     optional; its logic: state, parsing, fetching, signals
  i18n/<tag>.json     optional, for extensions with a lot of text (see Strings)
```

- **The id is the folder name**: `a-z`, `0-9` and `-`.
- **List it** in [`index.ts`](index.ts): `import <name> from "./<id>/manifest"` and
  `<id>: { manifest: <name>, load: () => import("./<id>") },` (an id with a `-` in quotes), in id
  order. The build fails on a folder missing from the list, a manifest of another folder, or the
  wrong order.
- **It stands alone.** It may import `src/components/`, `src/lib/`, `src/core/`, `src/styles/` and
  `src/workers/`, never another extension; `npm run lint` checks it
  ([imports](../../ARCHITECTURE.md#3-imports)).
- **The manifest is data.** It is `export default {...} satisfies Manifest`, with only `import type`
  imports. The build evaluates it and checks it (`tooling/extensions/manifest-check.ts`); core
  reads it as data. The fields are `name`, `description`,
  `activate`, `prefetch`, `default`, `required`, `live`, `api` and `contributes`; the build stops on
  any other, or on a broken rule, naming the file.
- **The code** default-exports `mount(ctx)` (`export function activate(ctx)` works too). It may
  also export `deactivate(ctx)`, for anything its places and `ctx.signal` don't undo. With one, or
  with `live: true`, a switch in Settings turns it off at once; otherwise from the next page on.

```ts
// manifest.ts
import type { Manifest } from "../../core/ext/api";

export default {
  name: "Example",
  description: "One line for the Settings list.",
  activate: [{ press: "[data-example]" }],
} satisfies Manifest;
```

```tsx
// index.tsx
import type { Ctx } from "../../core/ext/api";
import "./example.css";

export function activate(ctx: Ctx) {
  ctx.toast(ctx.t("example.hello", "Hello"));
}
```

## When it loads

`activate` is a list of conditions. The extension activates when any one of them holds, and every
field in a condition must hold.

- **Page state:** `page`, `view`, `game`, `root`, `minWidth`, `html` (a class boot set), `exists` (a
  selector), `rows`, and `stale` (a localStorage cache older than some time). These are decided
  once, when core starts.
- **Timing:** `at: "idle"` waits for an idle callback; `after` waits so many ms.
- **Interaction:** `press`, `hover` or `focus` on a selector, or `hook` (another extension emitted
  it). One per condition. A press is held while the chunk loads and then replayed on the element,
  so the extension's own listener, or a link's or popover button's native behaviour, still gets it.
  With `run: "<command>"`, every press runs that command instead.
- **`prefetch`** takes the same conditions. It fetches the code without running it, so activating
  later is instant. Hovering the button that opens an extension is the usual one.
- `activate: []` means it waits for something to ask for it: a hook, a command or a prefetch.

Don't load on every page what one button needs. Load on the press, and prefetch on hover.

| Extension                                                      | Activates on                                                                                                                      |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `settings`                                                     | a press on the gear, or `nav:open`; prefetched on hover and on idle after 2.5 s                                                   |
| `navmenu`                                                      | a press or hover on a nav menu button                                                                                             |
| `search`                                                       | a press on a search button (runs `search.open`), focus, `/` (not on folder pages: the filter takes it), Ctrl/Cmd+K, or `nav:open` |
| `sort`                                                         | a press on a column heading; prefetched on hover                                                                                  |
| `grid`                                                         | a press on the grid toggle, or `html.is-grid-view` (grid mode at load)                                                            |
| `patch`                                                        | a press on the crumb's patch pill, or on idle where it exists                                                                     |
| `details`                                                      | folder pages without a view                                                                                                       |
| `side`, `pins`                                                 | idle, on folder pages at 1241px and wider                                                                                         |
| `vlist`                                                        | a listing with rows (long names; windowing above 3000 rows)                                                                       |
| `ver`                                                          | idle, when the cached version numbers are older than 6 h                                                                          |
| `land`                                                         | home and each game's root                                                                                                         |
| `nf`                                                           | the 404 page                                                                                                                      |
| `bin`, `cdn`, `docs`, `champion`, `emblem`, `runes`, `tftplan` | their view (see Views)                                                                                                            |

## What it gets: `ctx`

|                                  |                                                                                                 |
| -------------------------------- | ----------------------------------------------------------------------------------------------- |
| `ctx.id`                         | the extension's id (its folder name)                                                            |
| `ctx.CD`, `ctx.route`            | the boot script's `window.CD` and the route (`patch`, `home`, `prefix`, `view`)                 |
| `ctx.el`                         | the element that triggered it (press, hover, focus)                                             |
| `ctx.t(key, en, vars?)`          | a string in the page's language, with English as the fallback                                   |
| `ctx.toast(message, ms?)`        | a short status line                                                                             |
| `ctx.fetch`, `ctx.navigate(url)` | `window.fetch`, and going to a URL                                                              |
| `ctx.hooks`                      | `on`, `emit` (events), `provide` and `ask` (answers from every provider)                        |
| `ctx.commands`                   | `register(id, fn)`, `run(id)`: commands declared in `contributes.commands`                      |
| `ctx.settings`                   | `get`, `set` and `signal` for the keys in `contributes.settings` (saved as `cd.xs.<id>`)        |
| `ctx.storage`                    | `get` and `set` on localStorage under `cd.x.<id>.<key>`; never throws                           |
| `ctx.contributions(kind)`        | every enabled extension's contributions of one kind                                             |
| `ctx.extensions`                 | `list()`, `set(id, on)` for the user's switches, and `version`, a signal that changes with them |
| `ctx.signal`                     | aborted when it turns off: pass it to `addEventListener`                                        |
| `ctx.render`, `mount`, `claim`   | put things in the page's places (below); undone when it turns off                               |
| `ctx.move`, `ctx.style`          | move one of the page's elements, add a stylesheet; both undone when it turns off                |

Hooks core emits: `file:select`, `pins:change`, `theme:change` and `route:change`. Extensions emit
their own, for example `nav:open` (navmenu) and `notFound:closest` (asked by nf). Add `?ext=debug` to
a URL to log activations and hooks to the console.

## Where an extension can put things

An extension never looks up the page's elements to put things in them. It names a **place**, and
core finds the element, puts its things there in order, and takes them out again when the
extension turns off. `src/core/ext/places.ts` has the table. The structure check
(`tooling/check-structure.ts` at the repo root) fails on an extension that inserts into, or
preact-renders into, a place's element it looked up itself (by id or selector, through
`closest()`, a child query, or a name holding one) or `document.body` / `document.head`, and on
one that makes its own `<style>`. An element it got another way (a parameter, say) it can't
follow, so that is still on you.

- **Stack place:** any number of extensions each add boxes. `ctx.mount(place, {tag, id, class})`
  returns an empty box; `ctx.render(place, <Thing />)` makes a box and renders into it. Boxes go
  in rank order, the rank from `contributes.places`.
- **Owned place:** one element that one extension takes over. `ctx.claim(place)` returns it;
  `ctx.render(place, …)` claims and renders into it. What core had there comes back when the
  extension turns off. A second extension claiming it is an error.
- **`ctx.render(element, …)`** renders into an element inside one of its places, as preact's
  `render()` does: again into the same element updates it, `{fresh: true}` draws a new tree.

Every place it uses must be in its manifest's `contributes.places`, with a rank: 0-499 for the
extensions here, 500-899 for ones added at run time, 900 and up for store extensions (not built
yet). Breaking a rule throws in development and is logged in production. `view.root`,
`view.center` and `view.side` are only for the extension whose view the route shows;
`view.actions` is for any extension.

| Place          | Kind  | Element            | For                                                     | Used by                          |
| -------------- | ----- | ------------------ | ------------------------------------------------------- | -------------------------------- |
| `land`         | owned | `#land`            | the home page and a game root's landing                 | land                             |
| `side.panel`   | owned | `#sidex`           | the side column's extras: where you are, recent folders | side                             |
| `side`         | stack | `#side`            | blocks in the side column                               | pins                             |
| `view.root`    | owned | `#vwroot`          | a view that draws the whole area                        | champion, emblem, runes, tftplan |
| `view.center`  | stack | `#center`          | a view's main column, under the path bar                | bin, cdn, docs                   |
| `view.side`    | stack | `#side`            | a view's side column                                    | bin, cdn, docs                   |
| `view.actions` | stack | `#center>.pathbar` | buttons on the path bar                                 | bin                              |
| `details`      | owned | `#details`         | the details panel                                       | details, bin                     |
| `details.top`  | stack | `#dw`              | a widget at the top of the details panel                | (none yet)                       |
| `list`         | owned | `#list>tbody`      | the listing's rows (core's rows are not put back)       | vlist                            |
| `list.body`    | stack | `#list>tbody`      | a second `<tbody>` after the listing's own              | vlist                            |
| `list.after`   | stack | `#list`            | after the listing                                       | grid                             |
| `nav`          | owned | `#nav`             | the top bar's menu                                      | navmenu                          |
| `nav.after`    | stack | `#no`              | after the top bar                                       | navmenu                          |
| `patch.recent` | owned | `#ppRecent`        | the patch popover's recent list                         | patch                            |
| `nf.path`      | owned | `#nfPath`          | the 404 page's path                                     | nf                               |
| `overlay`      | stack | `body`             | dialogs, popovers and palettes over the page            | cdn, navmenu, search, settings   |

`side`, `view.actions` and `details.top` name nothing of the page's own markup, so a store
extension (not built yet) could be given them.

## What it contributes

- **`commands`:** an id and the keys that run it anywhere. Plain keys never fire while typing or
  inside a dialog; `mod+` keys always do. `input: true` focuses a stand-in field while the chunk
  loads, so a phone raises its keyboard inside the tap.
- **`settings`:** key, type, default and English label, read and written through `ctx.settings`.
  The Settings sheet does not show them yet; no extension declares any so far.
- **`fileActions`:** a button in the details panel for files whose name matches a regex.
- **`reserve`:** `<html>` classes boot sets before the first paint to keep the extension's space (a
  column, a spacer). They are dropped when the extension is off, so nothing is left empty.

## Off

The switches are saved in localStorage as `cd.ext`, `{"<id>": 0 | 1}`, holding only what differs
from the default. Boot reads it before the first paint:

- An off extension's id is in `CD.disabledExtensions`, and `<html>` gets
  `is-extension-off-<id>`. CSS hides its buttons with that class (`src/styles/toggles.css`).
- Its reserved classes and its view are never set, so the plain listing shows.
- Core never loads its code.

`default: false` makes one opt-in. `required: true` makes one impossible to turn off.

Turned off on a page where it already runs, an extension goes at once when its manifest says
`live: true` or it has a `deactivate(ctx)`; any other one goes on the next page. Going at once, its
`deactivate(ctx)` runs first, for anything the places don't undo, then its `ctx.signal` aborts,
which takes out everything it put in places and every listener added with that signal. Set `live`
only after checking that turning it off in the page leaves the page as it is when it is off from
the start. Turning one on always waits for the next page.

## Views

A view is an extension that renders on top of, or instead of, a folder's listing. It is chosen by
`?view=<name>`, `?bin=<file>` or a game's folder paths (`Game.views`). Boot decides it before the
first paint and sets `html.has-view-<view>`, so the view's CSS can hide `#list` without a flash.
The extension activates with `activate: [{ view: "<name>" }]`. It draws in `view.root`, the whole
area, or in boxes of `view.center` and `view.side` under the path bar; these places are only for
the extension whose view the route shows.

## Strings

- **Keys go in `src/i18n/locales/en.json`** under the extension's id (`"example": {...}`). The other
  languages fall back to English until they are translated; `npm run i18n:check` lists the gaps.
- **A namespace named after an extension ships lazily** (`<lang>.x.<hash>.js`), merged before any
  extension activates. Two exceptions stay in the blocking dictionary because core shows them
  itself: `<id>.label` (the stand-in field's name) and `<id>.loadFail` (the toast when the chunk will
  not load).
- **Labels and names:** `<id>.settings.<key>` translates a setting's label; `ext.<id>.name` and
  `ext.<id>.description` translate the Settings list. None exist yet, so it shows the manifest's
  English.
- **A lot of text** (bin, cdn, docs) goes in the folder's own `i18n/<tag>.json`, loaded with
  `import.meta.glob`.
- **In code:** `ctx.t`, or `t` and `tn` from `src/core/i18n.ts`. Counts always go through
  `tn` (plurals); never build a sentence from pieces.

## Games

A game is a folder `shared/games/<id>/` with no code: `game.ts`, its strings and its images. The
build lists it as an extension with `contributes.game`, named after its English name, and makes
every per-game table from them (`tooling/extensions/games.ts`):

- boot's colours, art and path views;
- the shell's nav badges, picker, home tiles and footer links;
- the CSS game tokens;
- the version pills (`virtual:cd-games-ver`), names (`-names`) and landing data (`-land`);
- search's view folders (`-views`).

Adding a game needs only a new folder; nothing else is edited. The `lol` folder is the main game
(`main: true`): home and every page outside a game root are its pages. Copy the closest game's
folder and change:

- `game.ts`: colours, channels, home tile order, version source, landing heights, popular files
  (see `Game` in `shared/games/types.ts`);
- `i18n/<tag>.json`: `{"games": {"<id>": "Name", "<id>Short": "Short"}, "hero": {"<id>": "…"}}`;
- `badge.webp` (icon), `tile.webp` (home tile), `art.webp` (hero art), `card.webp` (live card).

The landing heights (`landHeight`) are measured: open the game's root in Chromium, in English, at
each width where the block's height changes, and write them down. They keep the page from moving
when the landing block arrives.

Turned off, a game's links leave the nav, picker, home tiles and footer from the next page on. Its
own pages keep working.

## How core loads them

[`index.ts`](index.ts) lists every extension: its manifest and its `import()`. The host in core
(`src/core/ext/host.ts`) reads the manifests as they are. At build time
`tooling/extensions/manifests.ts` checks every manifest, and that every folder is in the list. The
build also writes:

| Module               | Used by                                         | Holds                                                                                                   |
| -------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `__EXT__`            | the boot script                                 | `offByDefault`, `required`, and the classes (`classOwners`) and views (`viewOwners`) that belong to one |
| `virtual:cd-games-*` | core, the runtime and the game-aware extensions | the games' tables ([Games](#games))                                                                     |
| `virtual:cd-en`      | core's `t()`                                    | the English dictionary                                                                                  |

A condition is checked by `match()` (`src/core/ext/conditions.ts`). Activating an extension fetches three things together: its chunk, the runtime chunk
(`src/core/ext/runtime.ts`, the API behind `ctx`) and, on a non-English page, the lazy dictionary. A
chunk that fails to load reloads the page once; if it fails again, a toast says so.

Extensions can also arrive at run time: `window.CDE` is a queue of module URLs. Each module exports
`id`, `manifest` and `activate` (or a default export). Their state and hook conditions are
honoured, and the user's switches apply. They cannot add a game: games are read at build time only.

## Size

Core JS is on every page, and every manifest is part of it. Keep manifests lean, and keep the code in the chunk. `npm run build` prints every
file's size; `--compare` shows what a change costs ([ARCHITECTURE.md](../../ARCHITECTURE.md#sizes-brotli-11)).
