// The extension API: what a manifest may say and what an extension's code receives. Types only;
// nothing here ships. See src/extensions/README.md for the guide.
//
// An extension is a folder src/extensions/<id>/ with
//   manifest.ts  data: when to activate, what it contributes.
//                `export default {...} satisfies Manifest`, with only `import type` imports
//                (the build evaluates it and compiles the conditions into core: none of it ships)
//   index.ts(x)  the lazy chunk: `export function activate(ctx: Ctx)` (or a default export), and an
//                optional `deactivate(ctx)` that undoes it (then a toggle applies at once)
//   *.css        optional, imported by index so it ships with the chunk
// A game is not a folder here but one of shared/games/ (shared/games/types.ts says what it holds):
// the build lists it as an extension with contributes.game and no code.
import type { ReadonlySignal, Signal } from "@preact/signals-core";
import type { Game } from "../../../../../shared/games/types.ts";
import type { Route } from "../route";

/** When to activate (or prefetch). Every field given must hold; a manifest's list holds when any
 *  one of its conditions does. Without an interaction field it is decided once, when core
 *  starts. */
export interface Condition {
  // ---- page state
  /** page type (boot.ts CD.pageType) */
  page?: PageType | PageType[];
  /** the route's view (core/route.ts): "" is a plain listing */
  view?: string | string[];
  /** game key (CD.game) */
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

/** a command an extension contributes: run by its keys, a press (`run`) or ctx.commands.run */
export interface Command {
  /** unique across extensions: "<extension id>.<name>" by convention */
  id: string;
  /** keys that run it anywhere: "/", "mod+k" (Ctrl or Cmd). Plain keys never fire while typing in a
   *  field or inside a dialog; "mod+" ones always do. */
  keys?: string[];
  /** it opens a text field: while the extension loads, core focuses a stand-in field, so a phone
   *  raises its keyboard inside the tap and nothing typed is lost (read document.activeElement) */
  input?: boolean;
}

/** a setting an extension contributes; ctx.settings reads and writes it (the Settings sheet
 *  does not show these yet) */
export interface Setting {
  /** its key in ctx.settings */
  key: string;
  type: "boolean" | "string" | "number";
  /** the value until the user changes it (a saved value equal to it is dropped) */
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

/** an extension's manifest.ts default export */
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
  /** English message when its code can't load for a press or command (`<id>.loadFail`) */
  loadFail?: string;
  contributes?: {
    /** an <html> class boot.ts sets before the first paint to reserve this extension's space (a
     *  column, a spacer); dropped when it is off, so nothing is left empty */
    reserve?: string[];
    commands?: Command[];
    settings?: Setting[];
    fileActions?: FileAction[];
    /** set by the build for a game of shared/games/, never in a manifest here. A game is read at
     *  build time only: an extension added at run time (window.CDE) cannot add one */
    game?: Game;
  };
}

/** the contributions ctx.contributions() lists: every kind but `game`, which the build turns into
 *  tables and keeps out of the runtime */
export type Listed = Omit<NonNullable<Manifest["contributes"]>, "game">;

/** a ctx.hooks.on handler */
export type Hook = (detail?: unknown) => void;
/** a ctx.hooks.provide answerer; may return a promise */
export type Provider = (...args: unknown[]) => unknown;

/** one extension as ctx.extensions.list() gives it (Settings) */
export interface ExtInfo {
  id: string;
  /** in the UI language */
  name: string;
  /** in the UI language */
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

/** what an extension's activate() receives: the API, scoped to that extension */
export interface Ctx {
  /** the extension's id (its folder name) */
  id: string;
  /** the page's window.CD */
  CD: CDGlobal;
  /** where the page is: patch, folder, view */
  route: Route;
  /** what activated it, for a trigger (press, hover, focus) */
  el?: Element;
  /** a short status line at the bottom */
  toast(message: string, ms?: number): void;
  /** translate (English fallback), with {name} placeholders */
  t(key: string, english: string, vars?: Record<string, string | number>): string;
  hooks: {
    /** listen; returns the unsubscribe */
    on(name: string, handler: Hook): () => void;
    /** runs the hook's handlers, activating the extensions that wait for it */
    emit(name: string, detail?: unknown): void;
    /** answer `ask(name)`; several extensions may provide one */
    provide(name: string, provider: Provider): void;
    /** every provider's answer, in activation order (rejections dropped) */
    ask(name: string, ...args: unknown[]): Promise<unknown[]>;
  };
  commands: {
    /** the handler of a contributed command; `from` is the element it was run from */
    register(id: string, handler: (e?: Event, from?: Element | null) => void): void;
    /** runs a command, activating its extension first when needed */
    run(id: string, e?: Event): void;
  };
  /** this extension's settings (contributes.settings), saved in localStorage */
  settings: {
    get<T = unknown>(key: string): T;
    set(key: string, value: unknown): void;
    /** the setting as a signal: setting .value saves it */
    signal<T = unknown>(key: string): Signal<T>;
  };
  /** localStorage under cd.x.<id>.<key>; never throws */
  storage: {
    get(key: string): string | null;
    set(key: string, value: string | null): void;
  };
  /** window.fetch */
  fetch: typeof fetch;
  /** goes to the URL (location.assign) */
  navigate(url: string): void;
  /** every enabled extension's contributions of one kind */
  contributions<K extends keyof Listed>(
    kind: K,
  ): (NonNullable<Listed[K]>[number] & {
    ext: string;
  })[];
  extensions: {
    /** every extension, built-in or added at run time */
    list(): ExtInfo[];
    /** the user's choice: saved for the next page; one with deactivate() turns off at once */
    set(id: string, on: boolean): void;
    /** changes to the list (a toggle) */
    version: ReadonlySignal<number>;
  };
  /** aborted when the extension is deactivated: pass it to addEventListener */
  signal: AbortSignal;
}

/** an extension's activate(); the runtime awaits it */
export type Activate = (ctx: Ctx) => void | Promise<void>;

/** an extension's chunk: activate (or a default export) and an optional deactivate */
export interface Module {
  activate?: Activate;
  default?: Activate;
  deactivate?: (ctx: Ctx) => void;
}
