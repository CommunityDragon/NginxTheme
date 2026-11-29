// The extension API: what a manifest may say and what an extension's code receives. Types only;
// nothing here ships. See src/extensions/README.md for the guide.
//
// An extension is a folder src/extensions/<id>/ with
//   manifest.ts  data: when to activate, what it contributes. `export default {...} satisfies Manifest`,
//                with only `import type` imports (the build evaluates it and compiles the conditions
//                into core, so no code from it ships)
//   index.ts(x)  the lazy chunk: `export function activate(ctx: Ctx)` (or a default export), and an
//                optional `deactivate(ctx)` that undoes it (then a toggle applies at once)
//   *.css        optional, imported by index so it ships with the chunk
// A game (contributes.game, see Game) is a folder of data only: manifest.ts, its strings and images,
// no index.ts.
import type { ReadonlySignal, Signal } from "@preact/signals-core";
import type { Route } from "../route";

/** When to activate (or prefetch). Every field given must hold; a manifest's list holds when any
 *  one of its conditions does. Without an interaction field it is decided once, when core starts. */
export interface Condition {
  // ---- page state
  /** page type (boot.ts CD.pt) */
  page?: PageType | PageType[];
  /** the route's view (core/route.ts): "" is a plain listing */
  view?: string | string[];
  /** game key (CD.g) */
  game?: string | string[];
  /** a game's own root (/lol/, /val/), not one of its folders */
  root?: boolean;
  /** viewport at least this wide, px */
  minWidth?: number;
  /** <html> has this class (boot.ts decides them before the first paint) */
  html?: string;
  /** an element matching this selector is in the page */
  exists?: string;
  /** the listing has rows */
  rows?: boolean;
  /** a cache in localStorage that needs refreshing: its `"at":<ms>` is older than `ms`, or (with
   *  `root`) it has no entry for the page's game root yet */
  stale?: { key: string; ms: number; root?: boolean };
  // ---- timing (state conditions): "now" (default) right after core, "idle" in an idle callback
  at?: "now" | "idle";
  /** wait this long first, ms */
  after?: number;
  // ---- interaction: any one of these makes it a trigger instead
  /** a press (pointerdown, Enter or Space, click) on an element matching the selector. The click is
   *  held until the extension is active and then replayed on the element, so its own listeners (or
   *  the native behaviour: a link, a popover button) get it. With `run`, every click runs that
   *  command instead and the trigger stays. */
  press?: string;
  /** the pointer over an element matching the selector */
  hover?: string;
  /** focus inside an element matching the selector */
  focus?: string;
  /** with `press`: the command every click runs */
  run?: string;
  /** another extension emitted this hook (ctx.hooks.emit); the emit is replayed once active */
  hook?: string;
}

export interface Command {
  id: string;
  /** keys that run it anywhere: "/", "mod+k" (Ctrl or Cmd). Plain keys never fire while typing in a
   *  field or inside a dialog; "mod+" ones always do. */
  keys?: string[];
  /** it opens a text field: while the extension loads, core focuses a stand-in field, so a phone
   *  raises its keyboard inside the tap and nothing typed is lost (read document.activeElement) */
  input?: boolean;
}

export interface Setting {
  key: string;
  type: "boolean" | "string" | "number";
  default: boolean | string | number;
  /** English label; translated as `<id>.settings.<key>` when a dictionary has it */
  label: string;
}

/** a button in the details panel for files whose name matches */
export interface FileAction {
  /** regular expression source, tested against the file name (ignoring case) */
  match: string;
  /** i18n key of its label */
  label: string;
  /** English label */
  en: string;
  /** sprite icon id (parts/sprite.svg, without "i-") */
  icon: string;
  /** link: {name} is the file name, {1}, {2}… the match's groups; each URL-encoded */
  href: string;
}

/** a game the site serves from its own root, /<id>/ (/lol/latest/…, /tft/18.7.0/…). The build
 *  (tooling/extensions/games.ts) makes every per-game table from these: boot.ts's colours, art and path views,
 *  the shell's nav badges, picker, home tiles and footer links, the landing block's heights, cards
 *  and popular folders, the version pills. Its folder src/extensions/<id>/ holds, besides manifest.ts:
 *    i18n/<tag>.json  {"games": {"<id>": name, "<id>Short": short name}, "hero": {"<id>": its blurb}},
 *                     merged into the main dictionaries (blocking: the shell shows them)
 *    badge.webp       its icon: nav, picker, footer, home tile
 *    tile.webp        the home tile's art (with `home`)
 *    art.webp         the hero art on its pages (not the main game's: that one has the site's)
 *    card.webp        the landing's live card; card-<channel>.webp another channel's, which is drawn
 *                     only when it exists
 *  Its activate is [] and it has no code. Off (Settings), its links leave the nav, picker, home
 *  tiles and footer from the next page on (html.x-<id>, main.css); its own pages keep working. A game
 *  is read at build time only: an extension added at run time (window.CDE) cannot add one. */
export interface Game {
  /** accent colour (--g on its pages, --gc on its links) */
  color: string;
  /** the accent on a light background, where `color` is too pale */
  shade: string;
  /** the picker's short label on a phone ("TFT") */
  abbr: string;
  /** the default game: home and every page outside a game root are its pages. Exactly one */
  main?: boolean;
  /** art.webp's object-position in the hero; `phone` from 860px down */
  art?: { position: string; phone?: string };
  /** its channels, the live one ("latest") first; without "pbe" every PBE row hides on its pages */
  channels: string[];
  /** its home tile, by `order` (every list of games is sorted by it; games without a tile go last).
   *  `versions`: the tile shows the live and PBE versions instead of "Live" */
  home:
    | {
        order: number;
        versions?: boolean;
        /** home's ghost text for it while home's data loads (each word a bar its size, so nothing
         *  moves when the real one comes): today's figures written as 8s, since digits are tabular
         *  and only how many there are counts. `version` its version ("88.8"; default "8.8");
         *  `export` its last export: files, bytes, images written, how long it took ("28m") and the
         *  client build, left out where its folder's name ends in it (default none: no ghost) */
        ghost?: {
          version?: string;
          export?: {
            files: number;
            bytes: number;
            images: number;
            took: string;
            build?: string;
          };
        };
      }
    | false;
  /** the landing block's height on its root before it is drawn (--landh, px), so the block's arrival
   *  moves nothing: `base`, then the height from each max-width (px) down where it changes, as
   *  measured in English in Chromium */
  landHeight: { base: number; [maxWidth: number]: number };
  /** where the version pills read its version: `url` under /<id>/<channel>/; `read` the JSON fields
   *  tried in turn ("meta.version"), each through an optional regex source (its group 1, else the
   *  match, with "-" read as "."); `newest`: failing those, the newest version folder of /json/<id>/ */
  version: {
    url: string;
    read: { field: string; regex?: string }[];
    newest?: boolean;
    /** the patch a version folder is a build of: a regex source, its match (default "^\\d+\\.\\d+":
     *  13.10 of "13.10.00.5893614", 18.7 of "18.7.0") */
    patch?: string;
    /** the client build its folders' names end in: a regex source, its group 1 (default none: the
     *  build comes with its export, and the names are short enough for the narrow tiles) */
    build?: string;
    /** the oldest patch whose folder's date is when it shipped; older ones carry the date of an
     *  import, so home's estimate leaves them out (default: every folder's date holds) */
    dated?: string;
    /** its root's versions before a first fetch, [tiles, folded major versions], as many as it has
     *  now, so their arrival moves nothing (default [1, 0]) */
    shape?: [number, number];
    /** it may have no version folder yet: its root draws the landing anyway, the live card waiting
     *  for one (default false: the plain listing comes back) */
    empty?: boolean;
  };
  /** folders that open a view (core/route.ts loads its extension): `path` a regex source tested
   *  against the path under /<id>/<channel>/, from ^ to its closing "/$". Search links a file in
   *  one to the folder, not to its details panel */
  views?: { path: string; view: string }[];
  /** the landing's popular files: [heading, [path, label?][]][]. A heading or label is an i18n key
   *  (land.*), a label may be plain text (else the file name shows). A path is under
   *  /<id>/latest/ unless it starts with "/". `{set}` in a path is the newest set_<n> folder of
   *  latest/: only the first group may use it; it shows as bars until that is known and is left
   *  out when there is none, and its heading gets {n} */
  popular: [string, ([string] | [string, string])[]][];
  /** the landing cards' art object-position, by channel (default "50% 50%") */
  cards?: Record<string, string>;
}

export interface Manifest {
  /** English name; shown as `ext.<id>.name` when a dictionary has it */
  name: string;
  /** English one-line description (`ext.<id>.description`) */
  description: string;
  /** when to activate; [] means only when something asks for it (a hook, a command, a prefetch) */
  activate: Condition[];
  /** when to fetch its code without running it, so activating later is instant */
  prefetch?: Condition[];
  /** on unless the user turns it off (default true) */
  default?: boolean;
  /** cannot be turned off (settings: the switches live there) */
  required?: boolean;
  contributes?: {
    /** an <html> class boot.ts sets before the first paint to reserve this extension's space (a
     *  column, a spacer); dropped when it is off, so nothing is left empty */
    reserve?: string[];
    commands?: Command[];
    settings?: Setting[];
    fileActions?: FileAction[];
    /** this extension is a game (its folder then needs no index.ts) */
    game?: Game;
  };
}

/** the contributions ctx.contributions() lists: every kind but `game`, which the build turns into
 *  tables and keeps out of the runtime */
export type Listed = Omit<NonNullable<Manifest["contributes"]>, "game">;

export type Hook = (detail?: unknown) => void;
export type Provider = (...args: unknown[]) => unknown;

export interface ExtInfo {
  id: string;
  name: string;
  description: string;
  /** on for this page (decided when it loaded) */
  on: boolean;
  /** the user's choice, which the next page uses */
  want: boolean;
  required: boolean;
  /** has deactivate(): turning it off applies at once */
  live: boolean;
  /** a game (contributes.game): Settings lists them apart */
  game: boolean;
}

export interface Ctx {
  id: string;
  CD: CDGlobal;
  route: Route;
  /** what activated it, for a trigger (press, hover, focus) */
  el?: Element;
  /** a short status line at the bottom */
  toast(msg: string, ms?: number): void;
  /** translate (English fallback), with {name} placeholders */
  t(key: string, en: string, vars?: Record<string, string | number>): string;
  hooks: {
    /** listen; returns the unsubscribe */
    on(name: string, fn: Hook): () => void;
    emit(name: string, detail?: unknown): void;
    /** answer `ask(name)`; several extensions may provide one */
    provide(name: string, fn: Provider): void;
    /** every provider's answer, in activation order (rejections dropped) */
    ask(name: string, ...args: unknown[]): Promise<unknown[]>;
  };
  commands: {
    register(id: string, fn: (e?: Event, from?: Element | null) => void): void;
    run(id: string, e?: Event): void;
  };
  /** this extension's settings (contributes.settings), saved in localStorage */
  settings: {
    get<T = unknown>(key: string): T;
    set(key: string, v: unknown): void;
    signal<T = unknown>(key: string): Signal<T>;
  };
  /** localStorage under cd.x.<id>.<key>; never throws */
  storage: {
    get(key: string): string | null;
    set(key: string, v: string | null): void;
  };
  fetch: typeof fetch;
  navigate(url: string): void;
  /** every enabled extension's contributions of one kind */
  contributions<K extends keyof Listed>(
    kind: K,
  ): (NonNullable<Listed[K]>[number] & {
    ext: string;
  })[];
  extensions: {
    list(): ExtInfo[];
    /** the user's choice: saved for the next page; one with deactivate() turns off at once */
    set(id: string, on: boolean): void;
    /** changes to the list (a toggle) */
    version: ReadonlySignal<number>;
  };
  /** aborted when the extension is deactivated: pass it to addEventListener */
  signal: AbortSignal;
}

export type Activate = (ctx: Ctx) => void | Promise<void>;
export interface Module {
  activate?: Activate;
  default?: Activate;
  deactivate?: (ctx: Ctx) => void;
}
