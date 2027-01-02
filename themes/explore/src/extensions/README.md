# Extensions

Every feature beyond the plain listing is an extension: the menus, search, the details panel, the
landing pages, each game. An extension is one folder here; a game is one folder of
[`shared/games/`](../../../../shared/games/), which raw lists too. The build finds every folder and
compiles its manifest into core's table, so core knows when to start it without loading its code. A
user can turn every extension off in Settings except Settings itself.

The extensions here and the ones a page adds at run time are written the same way: a manifest
(data) and code (`defineExtension`, `definePage`). An extension imports the site only through
[`src/api/`](../api/index.ts); the types are in [`src/api/types.ts`](../api/types.ts), each field
documented there.

## A folder

```
src/extensions/<id>/
  manifest.ts            data: what it contributes and, when that doesn't say it already, when it starts
  index.tsx              the code, a lazy chunk (index.ts without JSX): its setup
  <id>.css               optional; imported by index, so it ships with the chunk
  components/<Name>.tsx  optional; its own components, one per file, named after it
  state/<name>.ts        optional; its logic: state, parsing, fetching, signals
  i18n/<tag>.json        optional; its own strings, en.json first (see Strings)
```

- **The id is the folder name**: `a-z`, `0-9` and `-`. Nothing lists the folders; the build stops
  on one without an `index.ts(x)` or with a game's id.
- **It stands alone.** It may import `src/api/`, `src/components/`, `src/lib/`, `src/styles/` and
  `src/workers/`, never `src/core/` or another extension; `npm run lint` checks it
  ([imports](../../ARCHITECTURE.md#3-imports)).
- **The manifest is data.** It is `export default {...} satisfies Manifest`, with only `import type`
  imports. The build evaluates it, checks it (`tooling/extensions/manifest-check.ts`) and compiles
  it; none of it ships as code. The fields are `name`, `description`, `default`, `required`,
  `page`, `start`, `prefetch`, `api` and `contributes`; the build stops on any other, or on a broken
  rule, naming the file.
- **The code** has one setup or two, each of which gets `ext`, the API for this one extension, and may be async:
  - `export default defineExtension<typeof manifest>((ext) => ...)` is what it does on the page one is on. It runs
    once, when the extension starts.
  - `export const page = definePage<typeof manifest>((ext) => ...)` is its pages ([Pages](#pages)). It runs each time
    one of them opens, and what it did is undone when that closes.

  A setup returns its contributions: a component for each of its places, a handler for each of its triggers and
  commands. The manifest types them: only what it contributes may be returned.

```ts
// manifest.ts
import type { Manifest } from "../../api";

export default {
  name: "Example",
  description: "One line for the Settings list.",
  page: true,
  start: { when: { page: "dir" }, at: "idle" },
  contributes: {
    places: { "details.top": true },
    commands: { "example.hello": { keys: ["e"] } },
  },
} satisfies Manifest;
```

```tsx
// index.tsx
import { defineExtension } from "../../api";
import type manifest from "./manifest";
import "./example.css";

export default defineExtension<typeof manifest>((ext) => ({
  places: { "details.top": () => <p class="example">{ext.t("hello")}</p> },
  commands: { "example.hello": () => ext.toast(ext.t("hello")) },
}));
```

`page: true` gives the setup a `PageExt`, which reaches into the page itself (`ext.CD`,
`ext.page`); every extension here has it. Without it the setup gets a `PublicExt`, the half that
passes only plain data. The extensions a visitor adds on the Extensions page are not written here and
get neither: their code runs in a sandbox and speaks in messages
([Added extensions](../../ARCHITECTURE.md#added-extensions-store)).

## Add a module

A module is an extension with a page: a button in the Tools sheet, an address, something to see. This one says hello
to a champion at `/lol/#/hello/ahri`. Five steps, with `npm run dev` running:

**1. The manifest**, `src/extensions/hello/manifest.ts`: where the page is, and the button to it.

```ts
// A greeting for a champion: its page, and the button to it.
import type { Manifest } from "../../api";

/** #/hello, and #/hello/ahri for one champion */
export default {
  name: "Hello",
  description: "Says hello to a champion.",
  page: true,
  contributes: {
    routes: [{ path: "hello", games: ["lol"], thing: "champion" }],
    places: { view: true },
    library: [
      {
        match: "^lol/(?:latest|pbe)/$",
        group: "play",
        order: 50,
        links: [{ label: "tools.hello", href: "#/hello" }],
      },
    ],
  },
} satisfies Manifest;
```

**2. The code**, `src/extensions/hello/index.tsx`. It reads the address as `?view=hello&champion=ahri`, whatever the
browser shows ([Addresses](#addresses)), and again when that changes.

```tsx
// A greeting for a champion (#/hello/ahri).
import { signal } from "@preact/signals";
import { definePage } from "../../api";
import { addressWords } from "../../lib/page-address";
import { Hello } from "./components/Hello";
import type manifest from "./manifest";

const championNow = () => addressWords().get("champion") ?? "";

export const page = definePage<typeof manifest>((ext) => {
  const champion = signal(championNow());
  const follow = () => {
    champion.value = championNow();
  };
  addEventListener("popstate", follow, { signal: ext.signal });
  ext.page.render("view", <Hello t={ext.t} champion={champion} />);
});
```

**3. What shows**, `components/Hello.tsx`, and its words, `i18n/en.json`: `{"hello": "Hello, {name}!", "numbers": "Numbers"}`.

```tsx
// The greeting, and the ways to other pages.
import type { Signal } from "@preact/signals";
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";

/** Hello's props */
export interface HelloProps {
  t: Translate;
  /** "" while the address names none */
  champion: Signal<string>;
}

export const Hello: FunctionComponent<HelloProps> = ({ t, champion }) => (
  <>
    <p>{t("hello", { name: champion.value || "…" })}</p>
    <a href="#/hello/ahri">Ahri</a> <a href="#/champions/ahri">{t("numbers")}</a>
  </>
);

if (import.meta.env.MODE === "development") {
  Hello.displayName = "Hello";
}
```

**4. Its name**, which the sheet shows before the code is there. `tooling/pages/headings.test.ts` fails without one of them:

- `data-vhello="Hello"` on `#tearName` in `src/pages/_layout.html`;
- `"hello": "Hello"` under `tools` in `src/i18n/locales/en.json`;
- `hello: ["tools.hello", "Hello"]` in `VIEW_TITLES` (`src/core/seo-tables.ts`), the title of the tab. Its line for
  search engines is `seo.v.hello` in `VIEW_DESCRIPTIONS`.

**5. Look at it.** Reload `http://localhost:5173/lol/`: the button stands under "Play" and in the Tools sheet. Press a
link, go back, reload on `#/hello/ahri`. Then `npm run lint`, `npm run typecheck`, `npm run test`, the other languages
(`npm run i18n:check` lists what is missing), and a page for the [fire drill](../../ARCHITECTURE.md#the-fire-drill).

A page with lists of things has most of its parts already: [Lists and their things](#lists-and-their-things).

## When it starts

Most manifests have no `start`: the build works it out from what the extension contributes
(`src/core/ext/compile.ts`). An extension starts on the first of these that holds:

1. **A trigger it handles** is pressed. The click is held while the code loads and then replayed,
   so its handler, its own listener, or a link's or popover button's native behaviour still gets
   it. Some triggers also start it, or fetch its code, on hover or focus ([Triggers](#triggers)).
2. **Its `start`**, when the manifest has one. It replaces what its places would say.
3. **Its places**, without a `start`: where they are in the page ([the table](#where-an-extension-can-put-things)).

Besides these, the keys of one of its commands start it, and so does `ext.run` of one of them, and
`ext.use` of a service it provides.

Its pages are apart from this: `page` runs when one of them opens, whether the rest has started or not. Their code is
fetched when the pointer, a finger or the focus is on a link to one. One that needs the rest too emits a hook that its
own `start` waits for, as `store` does.

A `start` is one condition or a list of them; every field given must hold.

- **`when`**, the page: `page`, `game`, `root`, `folder` (a regular expression for its path), `minWidth`, `rows`, `stale` (a localStorage
  cache older than some time), `saved` (a localStorage key that is there), and, naming the page's markup, `html` (a class boot set) and `exists`
  (a selector). Decided once, when core starts.
- **`at: "idle"`** waits for an idle callback; **`after`** waits so many ms.
- **`on: "<hook>"`**: another extension emitted the hook. The emit is replayed once it has started.

**`prefetch`** takes the same conditions. It fetches the code without running it, so starting later
is instant.

Don't load on every page what one button needs: handle the button as a trigger, which starts on the
press and prefetches on hover.

| Extension       | Starts on                                                                                                                                |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `settings`      | a press on the gear (prefetched on hover), or `nav:open`; prefetched on idle after 2.5 s                                                 |
| `navmenu`       | a press or hover on a nav menu button                                                                                                    |
| `search`        | a press on a search button (runs `search.open`), focus in one, `/` (not on folder pages: the filter takes it), Ctrl/Cmd+K, or `nav:open` |
| `sort`          | a press on a column head; prefetched on hover                                                                                            |
| `grid`          | a press on the list/grid toggle, or `html.is-grid-view` (grid mode at load)                                                              |
| `patch`         | a press on the crumb's patch pill, or on idle where it exists                                                                            |
| `details`       | folder pages (its place)                                                                                                                 |
| `side`, `pins`  | idle, on folder pages at 1241px and wider (their places)                                                                                 |
| `vlist`         | a listing with rows (its places), or another extension using `list:rows`                                                                 |
| `ver`           | idle, when the cached version numbers are older than 6 h                                                                                 |
| `land`          | home and each game's root (its place)                                                                                                    |
| `store`         | one of its two pages (they emit `store:needed`); or idle on any page, when the visitor added an extension (`when.saved`)                 |
| `nf`            | the 404 page (its place)                                                                                                                 |
| `library`       | a press on a Tools button or on "This folder" (runs its commands); prefetched on hover                                                   |
| `embed`         | a press on an Embed button; prefetched on hover                                                                                          |
| `find`          | another extension using `find:picture`                                                                                                   |
| every other one | only its pages                                                                                                                           |

## What it gets: `ext`

Every extension's `ext` (`PublicExt`):

| Field                              | What it is                                                                                                                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ext.id`, `ext.route`              | the extension's id (its folder name) and the route (`patch`, `home`, `prefix`, `folder`, and `view`). For a page it is what that is about, not the folder under the sheet |
| `ext.t(key, values?)`              | one of its own strings ([Strings](#strings))                                                                                                                              |
| `ext.toast(message, ms?)`          | a short status line                                                                                                                                                       |
| `ext.settings`                     | `get`, `set` and `signal` for the keys in `contributes.settings` (saved as `cd.xs.<id>`)                                                                                  |
| `ext.storage`                      | `get` and `set` on localStorage under `cd.x.<id>.<key>`; never throws                                                                                                     |
| `ext.signal`                       | aborted when it turns off, and for a page when that closes: pass it to `addEventListener` ([Off](#off))                                                                   |
| `ext.run(command)`                 | runs a command, starting its extension first when needed                                                                                                                  |
| `ext.emit`, `ext.on`               | hooks ([Hooks and services](#hooks-and-services))                                                                                                                         |
| `ext.provide`, `ext.use`           | services                                                                                                                                                                  |
| `ext.extensions`                   | `list()`, `set(id, on)` for the user's switches, and `version`, a signal that changes with them                                                                           |
| `ext.contributions("fileActions")` | every enabled extension's file actions                                                                                                                                    |
| `ext.navigate(url)`                | goes to a URL; a page of an extension opens over this one, and then it says `true`                                                                                        |

and with `page: true` (`PageExt`):

| Field         | What it is                                                           |
| ------------- | -------------------------------------------------------------------- |
| `ext.CD`      | the boot script's `window.CD`                                        |
| `ext.element` | the trigger that started it, if one did                              |
| `ext.fetch`   | `window.fetch`                                                       |
| `ext.page`    | `render`, `mount`, `claim`: put things in the page's places (below)  |
|               | `move`: moves one of the page's elements; `style`: adds a stylesheet |

Whatever `ext.page` does is undone, last first, when the extension turns off or its page closes.

## Where an extension can put things

An extension never looks up the page's elements to put things in them. It names a **place**, and
core finds the element, puts its things there in order, and takes them out again when the
extension turns off. `src/core/ext/tables.ts` has the table. The structure check
(`tooling/check-structure.ts` at the repo root) fails on an extension that inserts into, or
preact-renders into, a place's element it looked up itself (by id or selector, through
`closest()`, a child query, or a name holding one) or `document.body` / `document.head`, and on
one that makes its own `<style>`. An element it got another way (a parameter, say) it can't
follow, so that is still on you.

- **Stack place:** any number of extensions each add boxes.
- **Owned place:** one element that one extension takes over; what core had there comes back when
  the extension turns off. A second extension claiming it is an error.

The simplest way in is a component in the setup's `places`, rendered once into the place (a new box
in a stack place, the element of an owned one). For more control, `ext.page`:

- `ext.page.render(place, <Thing />)` makes a box (stack) or claims the element (owned) and renders
  into it; `ext.page.mount(place, {tag, id, class})` returns an empty box, `ext.page.claim(place)`
  the owned element.
- `ext.page.render(element, …)` renders into an element inside one of its places, as preact's
  `render()` does: again into the same element updates it, `{fresh: true}` draws a new tree.

An error while rendering is logged, shows nothing and turns the extension off.

Every place it uses must be in its manifest's `contributes.places`: `true`, or how it uses it.
`class`, `id` and `tag` style its box (`class` also the element of an owned place). In a stack
place, boxes go in the order the manifests give: `after` and `before` name other extensions of the
place (missing ones are ignored; a cycle stops the build), `stage: "first"` or `"last"` puts it
before or after every other, and boxes of the same order go in the order they came. `view`, `view.bar`,
`view.side` and `view.details` are in the sheet of a page, so only `definePage` has them, and only
`definePreview` has `preview`. Breaking a rule throws in development and is logged in production.

| Place            | Kind  | Element                 | For                                                     | Starts an extension               | Used by                                          |
| ---------------- | ----- | ----------------------- | ------------------------------------------------------- | --------------------------------- | ------------------------------------------------ |
| `land`           | owned | `#land`                 | the home page and a game root's landing                 | home, a game's root               | land                                             |
| `side.panel`     | owned | `#sidex`                | the side column's extras: where you are, recent folders | folder pages, 1241px and up, idle | side                                             |
| `side`           | stack | `#side`                 | blocks in the side column                               | folder pages, 1241px and up, idle | pins, store                                      |
| `view`           | stack | `#view`                 | a page of an extension                                  | (its route)                       | every extension with pages                       |
| `view.bar`       | stack | `#tearTools`            | the sheet's bar, before the cross: the version          | (its route)                       | every extension with lists                       |
| `view.side`      | stack | `#viewSide`             | the column before it, 1241px and up                     | (its route)                       | bin, docs, store                                 |
| `view.details`   | stack | `#viewDetails`          | the column after it; on a narrower screen under it      | (its route)                       | bin                                              |
| `preview`        | stack | `#preview`              | a page in small in the details panel                    | (an action with `preview`)        | map, model, models                               |
| `view.actions`   | stack | `#center>.pathbar`      | buttons on the path bar of a folder                     |                                   | store                                            |
| `details`        | owned | `#details`              | the details panel                                       | folder pages                      | details                                          |
| `details.top`    | stack | `#dw`                   | a widget at the top of the details panel                |                                   | store                                            |
| `list`           | owned | `#list>tbody`           | the listing's rows (core's rows are not put back)       | a listing with rows               | vlist                                            |
| `list.body`      | stack | `#list>tbody`           | a second `<tbody>` after the listing's own              | a listing with rows               | vlist                                            |
| `list.after`     | stack | `#list`                 | after the listing                                       |                                   | grid                                             |
| `nav`            | owned | `#nav`                  | the top bar's menu                                      |                                   | navmenu                                          |
| `nav.after`      | stack | `#no`                   | after the top bar                                       |                                   | navmenu                                          |
| `nav.actions`    | stack | `#nav>.wrap`            | buttons at the top bar's right end                      |                                   | store, (run-time ones)                           |
| `footer.actions` | stack | `.site-footer__buttons` | buttons in the footer's first column, before Discord    |                                   | store, (run-time ones)                           |
| `notice.actions` | stack | `.notice__actions`      | buttons in the notice, before Hide; not on all pages    |                                   | store, (run-time ones)                           |
| `patch.recent`   | owned | `#ppRecent`             | the patch popover's recent list                         |                                   | patch                                            |
| `nf.path`        | owned | `#nfPath`               | the 404 page's path                                     | the 404 page                      | nf                                               |
| `overlay`        | stack | `body`                  | dialogs, popovers and palettes over the page            |                                   | embed, library, navmenu, search, settings, store |

`side`, `view.actions`, `details.top` and the three `.actions` places name nothing of the page's
own markup, so the extensions a visitor added may draw there too. `store` has a box in each and draws
what they send (`src/extensions/store/sandbox/protocol.ts` lists the places).

## Triggers

A trigger is a button of core's markup that an extension handles, named in
`contributes.triggers`. A press on one starts the extension; a handler in the setup's `triggers`
then gets every press, the held first one included. With `{run: "<command>"}` every press runs that
command instead. `src/core/ext/tables.ts` has the table.

| Trigger           | Element                  | Hover   | Focus  | Used by                         |
| ----------------- | ------------------------ | ------- | ------ | ------------------------------- |
| `search.button`   | `[data-search]`          | fetches | starts | search (runs `search.open`)     |
| `settings.button` | `[data-set=""]`          | fetches |        | settings                        |
| `nav.menu`        | `#nav [popovertarget]`   | starts  |        | navmenu                         |
| `library.button`  | `[data-opens="library"]` | fetches |        | library (runs `library.open`)   |
| `folder.button`   | `[data-opens="folder"]`  | fetches |        | library (runs `library.folder`) |
| `list.sort`       | `#list thead a`          | fetches |        | sort                            |
| `list.view`       | `[data-view]`            |         |        | grid                            |
| `patch.menu`      | `.crumbs .patch`         |         |        | patch                           |
| `embed.button`    | `[data-embed]`           | fetches |        | embed                           |

## What it contributes

Besides `places`, `triggers` (above), `routes` and `library` ([below](#pages)):

- **`commands`:** an id and the keys that run it anywhere. Plain keys never fire while typing or
  inside a dialog; `mod+` keys always do. `input: true` focuses a stand-in field while the chunk
  loads, so a phone raises its keyboard inside the tap. The setup's `commands` gives the handlers;
  keys, a trigger's `run` and `ext.run` run them.
- **`settings`:** key, type, default and English label, read and written through `ext.settings`.
  The Settings sheet does not show them yet; no extension declares any so far.
- **`fileActions`:** a button in the details panel for files whose name matches a regex. With
  `folder: true` the panel of a folder that holds such a file has the button too. With
  `isExtra: true` it is a quieter link under the file's two buttons, and all that match a file are there. An `href`
  can have `{name}`, a group of the regex as `{1}`, and `{patch}` and `{folder}`; one with either of these two is only
  there within a patch.
- **`folderActions`:** a button in the bar above the list, before "Copy URL", in the folders whose path
  matches a regex. The boot script draws it, so it is there from the first paint, also when the
  details panel is closed. With more than two buttons for a folder one button, "This folder", stands for all of
  them and opens them as a sheet (`src/extensions/library`).
- **`reserve`:** `<html>` classes boot sets before the first paint to keep the extension's space (a
  column, a spacer). They are dropped when the extension is off, so nothing is left empty.
- **`provides`:** the services it provides ([below](#hooks-and-services)).

## Hooks and services

[`src/lib/events.ts`](../lib/events.ts) declares every name that joins files which never import
each other: the events on `document` (`cd:sel`, `cd:pins`, `cd:sort`, …), the hooks and the
services. Run-time extensions use the same strings, so they never change.

- **Hooks** are messages: `ext.emit(name, detail)` runs every `ext.on(name, handler)`, and starts
  the extensions waiting for it (`start: {on: name}`), replaying the emit to them. A detail is plain
  data. navmenu emits `nav:open` when the phone menu opens, which starts search and settings.
- **Services** are values one extension asks of others. `defineService<T>(name)` declares one; a
  provider lists it in `contributes.provides` and calls `ext.provide(service, value)`; a user calls
  `await ext.use(service)`, which starts the providers and gives every provided value, in the order
  they started. `list:rows` (vlist's rows) is used by details, grid and sort; nf uses
  `notFound:closest`, which nothing here provides, and search uses `find:picture` (find) for a picture
  that is pasted or dropped into it. That is a service, so that no extension a visitor added hears of the picture.

Add `?ext=debug` to a URL to log starts and hooks to the console.

## Off

The switches are saved in localStorage as `cd.ext`, `{"<id>": 0 | 1}`, holding only what differs
from the default. Boot reads it before the first paint:

- An off extension's id is in `CD.disabledExtensions`, and `<html>` gets
  `is-extension-off-<id>`. CSS hides its buttons with that class (`src/styles/toggles.css`).
- Its reserved classes are never set, and an address of one of its pages shows the page under it.
- Core never loads its code.

`default: false` makes one opt-in. `required: true` makes one impossible to turn off. Turning one on
waits for the next page.

Turned off on a page where it runs, an extension goes at once: its `ext.signal` aborts. That undoes
what the API did for it: its places and everything `ext.page` did, its hooks, services, triggers
and commands, and every listener added with `{signal: ext.signal}`. Anything else it changed, it
undoes itself on abort (`ext.signal.addEventListener("abort", undo, {once: true})`): classes or
attributes on core's elements, links it rewrote, nodes it moved without `ext.page.move`, timers,
observers, workers, scroll locks. An await that comes back after the abort checks
`ext.signal.aborted` and puts nothing back. The goal: the page as it is when loaded with the
extension off, loaded stylesheets and localStorage caches aside. A setup that throws turns its
extension off the same way.

What the extensions here leave behind: navmenu's menu texts stay translated, details' history entry
for the selected file stays, and an animation already running finishes.

## Pages

A page of an extension comes up in a sheet over the page one is on, and has an address behind the # of that:
`/lol/#/champions/ahri`. `src/core/router.ts` knows which one is open, `src/core/tear.ts` shows it. `definePage` renders
into the places of the sheet: `view` is the page itself, `view.side` and `view.details` are a column on either side. The
sheet's bar has its name and what a page puts there (`view.bar`), and the page under it stays as it was.

### Routes

`contributes.routes` are the addresses (`PageRoute` in [`src/api/types.ts`](../api/types.ts) has every field):

| To have…                                    | The route says                                                          | For example                                             |
| ------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------- |
| a page in every game and on the home page   | `path` alone                                                            | `#/docs`                                                |
| a page of some games                        | `games`. Another game can have another page with the same path          | `#/models` is `model` in League, `models` in VALORANT   |
| a page for each thing                       | `thing`, the parameter that the rest of the path is                     | `#/champions/ahri` is `&champion=ahri`                  |
| a list of its own address                   | `query`, what the address says for it                                   | `#/items` is `&show=items`                              |
| a page that reads a certain folder          | `folder`, with `{thing}` in it; `first` is the thing when none is named | `#/map/map11` reads `game/data/maps/mapgeometry/map11/` |
| …and the same page on other folders like it | `match`. Over one of them the page is about that folder                 | the runes of another language                           |
| a page about the folder one is on           | `here`                                                                  | `/lol/latest/game/data/characters/ahri/#/bin/ahri.bin`  |
| more than one view in an extension          | `view`; else it is the extension's name                                 | `store`: `extensions` and `ext`                         |

Two pages of a game can't have the same address: the build stops, and names both.

### Addresses

The visitor sees the route. The extension reads and writes the address of its view, as if the page had no other:
`/lol/latest/?view=numbers&champion=ahri&mode=urf` for `/lol/#/champions/ahri?mode=urf`. Its path is the folder that the
page reads. `src/lib/route-address.ts` translates both ways.

- **Read** with `addressWords()` or `pageAddress.now()` from `lib/page-address.ts`, never with `location`. Listen to
  `popstate`, which comes when another thing of the same page opens; `hashchange` does not.
- **Write** with `pageAddress.write("?view=…")` when what shows has changed but Back should not stop there. Something one
  should be able to go back from is a link, or `lib/list-pages.ts`.
- **Share** `addressToShare()`: the `?view=…` form, for which a chat can show a picture.

### Links to a page

A link is an `<a href>`, in any component: `#/champions/ahri` stays over the page one is on, `/lol/16.23/#/champions/ahri`
is another version's. The form with `?view=` works as well: links drawn with Preact get the route by themselves, one set by hand calls
`pageUrl()`. To another module, use its function in `lib/` when it has one (`championNumbersUrl`, `skinsPageUrl`,
`soundsUrl`, …), so that its parameters are written in one place. From code it is `ext.navigate(url)`.

### A page in small: previews

The details panel can show in small what its button leads to: on a champion's folder the model with its skins, on a
`.glb` that model. What is picked there goes into the button, which then opens the page with just that.

1. In the manifest, the action gets `preview`, the height in px that the panel keeps free for it from the start, and the
   extension the place: `places: { view: true, preview: true }`. The `href` has to be one of the extension's own routes.

   ```ts
   fileActions: [
     { match: "^(.+)\\.glb$", href: "#/models/{1}", preview: 300, label: "details.model", en: "View in 3D", icon: "cube" },
   ],
   ```

2. `index.tsx` exports it beside the page:

   ```tsx
   export const preview = definePreview<typeof manifest>((ext, { address, isSeen, leave }) => {
     const state = createThing(ext, address);
     ext.page.render("preview", <ThingPreview t={ext.t} state={state} isSeen={isSeen} />);
     return state.follow;
   });
   ```

- **`address`** is that of the page's view, as `pageAddress` has it on the page: read from it what to show, and write
  into it what is picked. Nothing of it is in the browser's address, only in the button.
- **The function it returns** runs when another file of the same folder is chosen: `address` says which. Another folder
  or another extension ends it (`ext.signal`).
- **`isSeen`** is false while it is scrolled away or a page is open over it. Then nothing may be drawn or loaded.
  `components/PreviewStage` does this for everything with a player.
- **`leave()`** when there is nothing to show after all: the panel shows the file as if there were no preview.
  `leave("?view=map&map=ascent")` when it is a matter of another extension, whose preview then comes in its place.

It runs when somebody sees it and the page has nothing else to do, but not where the visitor saves data: there the button
is all there is. `core/ext/previews.ts` is core's part of it.

On a phone the panel is under the list, and a sheet over it once a file is chosen, in which the preview may be lower than
`preview` says (240 px at least). One finger scrolls the page there, also over the preview: a model turns only sideways
(`touch-action: pan-y`), and a map takes two fingers (`lib/gestures.ts`).

### Old addresses

Addresses from before there were routes still work. `/lol/?view=numbers&champion=ahri` and `…/ahri/?bin=ahri.bin` become
their route when the page loads, and a link to one leads to the route. So a page keeps its `view` and its parameters,
also when its `path` changes. `?view=grid` and `?view=list` are no pages but the two ways to show a folder, and
`&embed=1` is a view in a frame ([Embedded views](../../ARCHITECTURE.md#embedded-views-srcembed)).

### Lists and their things

Most pages are lists of things: skins, cards, agents. They all work in the same way, so that somebody who knows
one knows all:

- **The version** is in the bar of the sheet, for the list (`view.bar`) as for a thing: `components/VersionSelect`.
- **The page** begins with one row, `components/KindBar`: the tabs of its lists, and after them what is about the one
  that shows. That is `ListFilters` (the text, and a button to a sheet with everything else), `ListForms` (tiles or a
  table) and `PictureMenu`. On a phone these are two rows, with signs for words. A view only says what its filters are
  (`ListFilter`). One that the version has nothing for does not show.
- **A thing** opens in `components/ThingSheet`, a sheet over its list, which stays as it was. `lib/thing-steps.ts`
  gives it the thing before and the one after in the order of the list.
- **The state** is `createListPages` (`lib/list-pages.ts`: `picks` is what shows, `list` the list under it, and both
  are in the address) and `createListState` (`lib/list-state.ts`: the files, what fits the filters).
- **Movement** is in `lib/view-pages.ts`. Every page is an entry of the browser's history. A thing comes "up" over its
  list and goes "down" again, two things or two lists pass each other.

`components/Tearsheet` is every sheet of the site: "wide" for a page of its own, "short" for half of one, "narrow" for
a few choices. One that is no page of the address opens and closes with `lib/sheet-switch.ts`, so that Back closes it.
A sheet scrolls by itself (`.tearsheet__body`), not the window.

### What a game has

`contributes.library` says what a view has to offer: a name, the group (`play`, `collect`, `watch`, `patches`,
`files`) and the versions. The home page of each game and the Tools sheet show all of them in the same groups
(`components/LibraryGroups`), so a new view is in both by itself.

The live version is at the game itself (`/tft/#/champions`), another one in its folder (`/tft/18.7/#/champions`).
`viewRoot("tft/latest")` from `lib/view-root.ts` writes both. `latest/` is only for files and folders.

## Strings

- **Its own strings** go in its folder: `i18n/en.json`, and one `<tag>.json` per language. `ext.t`
  reads them: the page's language, else English, else the key, with `{name}` placeholders filled. A
  plural (`{"one": …, "other": …}`) is picked by `count`, or else by `values.n`. The build bundles
  the English with the chunk and loads the page's language before the setup runs
  (`tooling/plugin/index.ts`). bin, cdn, docs, inside and sounds do this. Without an `i18n/` folder, `ext.t`
  returns the key.
- **The site's strings** are in `src/i18n/locales/en.json`, read with `t` and `tn` from
  `src/api/`. An extension that has no folder of its own keeps its strings there under its id
  (`"example": {...}`). Such a namespace ships lazily (`<lang>.x.<hash>.js`), merged before any
  extension starts. Two keys stay in the blocking dictionary because core shows them itself:
  `<id>.label` (the stand-in field's name) and `<id>.loadFail` (the toast when the chunk will not
  load). The other languages fall back to English until they are translated; `npm run i18n:check`
  lists the gaps.
- **Game data views** (champion, emblem, runes, tftplan) get their namespaces' words per language
  before the setup runs (`src/core/ext/words.ts`).
- **Names:** `ext.<id>.name` and `ext.<id>.description` translate the Settings list; none exist yet,
  so it shows the manifest's English.
- Counts always go through a plural (`tn`, or a plural string); never build a sentence from
  pieces.

## Games

A game is a folder `shared/games/<id>/` with no code: `game.ts`, its strings and its images. The
build lists it as an extension with `contributes.game`, named after its English name, and makes
every per-game table from them (`tooling/extensions/games.ts`):

- boot's colours and art;
- the shell's nav badges, picker, home tiles and footer links;
- the CSS game tokens;
- the version pills (`virtual:cd-games-ver`), names (`-names`) and landing data (`-land`).

Adding a game needs only a new folder; nothing else is edited. The `lol` folder is the main game
(`main: true`): home and every page outside a game root are its pages. Copy the closest game's
folder and change:

- `game.ts`: colours, channels, home tile order, version source, landing heights, popular files
  (see `Game` in `shared/games/types.ts`);
- `i18n/<tag>.json`: `{"games": {"<id>": "Name", "<id>Short": "Short"}, "hero": {"<id>": "…"}}`;
- `badge.webp` (icon), `tile.webp` (home tile), `art.webp` (hero art), `card.webp` (live card).

The landing heights (`landHeight`) are measured: open the game's root in Chromium, in English and with a
mouse, at each width from 1500 to 320 px where the height of `#land` changes, and write them down. They
keep the page from moving when the landing block arrives. Measure again when the game gets a view that adds
a row to one of its groups, or when `styles/library.css` or `land/land.css` change. The front page's own are
`--landh` in `styles/home.css`: as high as its bars while nothing has been read yet, so hold back `/json/`
when you measure those.

Turned off, a game's links leave the nav, picker, home tiles and footer from the next page on. Its
own pages keep working.

## What a game gets later

Nothing that a game can get more of is written by name: a role, a rarity, a kind of item, a mode, a
language of its files. Take its name and its picture from the files, and let `src/lib/words.ts` do the rest:
`wordFor` has the page's own text, the name in the files or the makers' word written properly, and
`inOrder` puts what is new after what the page knows. A finished file can bring its own words, in the order
of the game: `"words": [{"kind": "rarity", "id": "mythic", "name": "Mythic", "icon": "…"}]`.

Try it with `npm run drill`, which opens the pages with a new version of each game, and add the pages of a
new view to `tooling/drill/games/` ([the fire drill](../../ARCHITECTURE.md#the-fire-drill)).

## How core loads them

At build time `tooling/extensions/manifests.ts` reads every manifest, checks it and compiles it
(`src/core/ext/compile.ts`): its start and prefetch conditions spelled out, each place's order, its
commands. The build writes:

| Module                  | Used by                                         | Holds                                                                                                                             |
| ----------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `virtual:cd-extensions` | core's host and the runtime                     | every extension compiled, with a loader for its chunk                                                                             |
| `__EXT__`               | the boot script                                 | `offByDefault`, `required`, the extension each reserved class is of (`classOwners`) and the buttons for folders (`folderActions`) |
| `virtual:cd-games-*`    | core, the runtime and the game-aware extensions | the games' tables ([Games](#games))                                                                                               |
| `virtual:cd-routes`     | core's router                                   | the address of every page ([Routes](#routes))                                                                                     |
| `virtual:cd-library`    | the home pages, the Tools sheet                 | what each game has ([What a game has](#what-a-game-has))                                                                          |
| `virtual:cd-en`         | core's `t()`                                    | the English dictionary                                                                                                            |

In the page, the host (`src/core/ext/host.ts`, part of core) checks the conditions
(`src/core/ext/conditions.ts`). Starting an extension fetches three things together: its chunk, the
runtime chunk (`src/core/ext/runtime.ts`, the API behind `ext`) and, on a non-English page, the
lazy dictionary. The runtime loads the extension's own strings, calls its setup and puts its
contributions in the page. A chunk that fails to load reloads the page once; if it fails again, a
toast says so.

Extensions can also arrive at run time: `window.CDE` is a queue, pushed to before or after core
starts, of module URLs or the modules themselves (`{ id, manifest, default }`). A module exports
`id`, `manifest` and its setup as the default, as one here does (`defineExtension` only types the
setup, so a module built elsewhere can export the function as it is), and `page` when it has routes. Its manifest says `api: 1`
or nothing; one written for another version is not loaded. It is compiled in the page, its places
order among the ones here by `after` and `before`, and the user's switches apply: it is listed in
Settings like any other. It cannot add a game: games are read at build time only. The tag script
the server adds to every page (ARCHITECTURE.md) pushes the site's own: Support us is one.

## Size

Core JS is on every page, and every compiled manifest is part of it. Keep manifests lean, and keep
the code in the chunk. `npm run build` prints every file's size; `--compare` shows what a change
costs ([ARCHITECTURE.md](../../ARCHITECTURE.md#sizes-brotli-11)).
