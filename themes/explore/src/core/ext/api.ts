// The extension API: what a manifest may say and what an extension's code receives. Types only;
// nothing here ships. See src/extensions/README.md for the guide.
//
// An extension is a folder src/extensions/<id>/ with
//   manifest.ts  data: when to activate, what it contributes.
//                `export default {...} satisfies Manifest`, with only `import type` imports
//                (the build evaluates it and compiles the conditions into core: none of it ships)
//   index.ts(x)  the lazy chunk: `export function activate(ctx: Ctx)` (or a default export), and an
//                optional `deactivate(ctx)` that undoes it (then a toggle applies at once). What it
//                shows goes into the page's places (Place, below; ctx.render, mount, claim)
//   *.css        optional, imported by index so it ships with the chunk
// A game is not a folder here but one of shared/games/ (shared/games/types.ts says what it holds):
// the build lists it as an extension with contributes.game and no code.
import type { ReadonlySignal, Signal } from "@preact/signals-core";
import type { ComponentChildren } from "preact";
import type { Game } from "../../../../../shared/games/types.ts";
import type { Route } from "../route";

/** When to activate (or prefetch). Every field given must hold; a manifest's list holds when any
 *  one of its conditions does. Without an interaction field it is decided once, when core
 *  starts. */
export interface Condition extends PublicCondition {
  // ---- the fields below name the page's markup (a class or a selector), so only extensions that
  // ship with the site or come at run time from us (window.CDE) may use them; a store extension's
  // manifest (not built yet) takes a PublicCondition
  /** <html> has this class (boot.ts decides them before the first paint) */
  html?: string;
  /** an element matching this selector is in the page */
  exists?: string;
  // ---- interaction: any one of these (or `hook`) makes it a trigger instead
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
}

/** the conditions that name nothing in the page's markup: any extension may use them */
export interface PublicCondition {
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
  /** the listing has rows */
  rows?: boolean;
  /** a cache in localStorage that needs refreshing: its `"at":<ms>` is older than `ms`, or (with
   *  `root`) it has no entry for the page's game root yet */
  stale?: { key: string; ms: number; root?: boolean };
  // ---- timing (state conditions): "now" (default) right after core, "idle" in an idle callback
  at?: "now" | "idle";
  /** wait this long first, ms */
  after?: number;
  // ---- interaction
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
  /** the version of this API it was written for. A run-time extension (window.CDE) giving another
   *  is not loaded; built-in ones leave it out */
  api?: 1;
  /** turning it off applies at once, without a deactivate(): it only puts things in places
   *  (ctx.render, mount, claim, move, style) and listens with ctx.signal, so its abort undoes it */
  live?: boolean;
  contributes?: {
    /** the places it uses (ctx.render, mount, claim; Place below), each with its rank: in a place
     *  many share, boxes go in rank order, low first (ignored for a place one extension owns).
     *  Built-in extensions rank 0-499, run-time ones 500-899, store ones (not built yet) 900 and
     *  up. Using a place not listed here is an error */
    places?: Partial<Record<Place, number>>;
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
 *  tables and keeps out of the runtime, and `places`, which is the runtime's own */
export type Listed = Omit<NonNullable<Manifest["contributes"]>, "game" | "places">;

/**
 * Where an extension puts things: a place core's markup keeps for it. In a stack place any number
 * of extensions each add boxes (ctx.mount, ctx.render), in rank order; an owned place is one
 * element that one extension takes over (ctx.claim, ctx.render): a second one claiming it is an
 * error. core/ext/places.ts has the table (the element of each, the classes its boxes get);
 * src/extensions/README.md#where-an-extension-can-put-things says what each is for.
 */
export type Place = StackPlace | OwnedPlace;

export type StackPlace =
  | "side"
  | "view.center"
  | "view.side"
  | "view.actions"
  | "details.top"
  | "list.body"
  | "list.after"
  | "nav.after"
  | "overlay";

export type OwnedPlace =
  | "land"
  | "side.panel"
  | "view.root"
  | "details"
  | "list"
  | "nav"
  | "patch.recent"
  | "nf.path";

/** the box ctx.mount (or ctx.render in a stack place) makes */
export interface BoxOptions<Tag extends keyof HTMLElementTagNameMap = "div"> {
  /** its tag, "div" when left out */
  tag?: Tag;
  id?: string;
  /** classes, after the ones the place gives every box */
  class?: string;
}

/** ctx.render's options: the box it makes in a stack place (the class also for an owned place) */
export interface RenderOptions extends BoxOptions<keyof HTMLElementTagNameMap> {
  /** a new tree, as innerHTML made one: focus, a half-loaded image or a pressed button do not
   *  carry over from what was rendered there before (by default preact updates it in place) */
  fresh?: boolean;
}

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
  /** turning it off applies at once (manifest `live`, or it has deactivate()) */
  live: boolean;
  /** a game (contributes.game): Settings lists them apart */
  game: boolean;
}

/** what an extension's activate() receives: the API, scoped to that extension. Every extension
 *  gets both halves today; a store extension (not built yet) will get only PublicCtx, in a sandbox */
export interface Ctx extends PublicCtx, PageCtx {}

/** the half of ctx that passes only plain data: it can cross into a sandbox */
export interface PublicCtx {
  /** the extension's id (its folder name) */
  id: string;
  /** where the page is: patch, folder, view */
  route: Route;
  /** a short status line at the bottom */
  toast(message: string, ms?: number): void;
  /** translate (English fallback), with {name} placeholders */
  t(key: string, english: string, vars?: Record<string, string | number>): string;
  /** hooks carry plain data (what structuredClone copies): checked in development */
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
    /** the user's choice: saved for the next page; a live one turns off at once */
    set(id: string, on: boolean): void;
    /** changes to the list (a toggle) */
    version: ReadonlySignal<number>;
  };
  /** aborted when the extension is turned off: pass it to addEventListener. Everything it put in
   *  places (render, mount, claim, move, style) is undone then too */
  signal: AbortSignal;
}

/** the half of ctx that reaches into the page itself */
export interface PageCtx {
  /** the page's window.CD */
  CD: CDGlobal;
  /** what activated it, for a trigger (press, hover, focus) */
  el?: Element;
  /** window.fetch */
  fetch: typeof fetch;
  /**
   * Renders preact children into a place (a stack place gets a new box each call, an owned place
   * is claimed) or into an element inside one of its places, as preact's render() does: again
   * into the same element updates what is there. An error while rendering is logged and shows
   * nothing. Returns the element rendered into.
   */
  render(
    target: Place | Element,
    children: ComponentChildren,
    options?: RenderOptions,
  ): HTMLElement;
  /** a new box in a stack place, at the extension's rank (contributes.places) */
  mount<Tag extends keyof HTMLElementTagNameMap = "div">(
    place: StackPlace,
    box?: BoxOptions<Tag>,
  ): HTMLElementTagNameMap[Tag];
  /** takes over an owned place: what core put there comes back when the extension turns off;
   *  claiming it again gives the same element */
  claim(place: OwnedPlace, options?: { class?: string }): HTMLElement;
  /** moves one of the page's elements; it goes back when the extension turns off */
  move(element: Element, parent: Element, before?: Node | null): void;
  /** a stylesheet of its own in <head>, removed when the extension turns off */
  style(css?: string): { set(css: string): void };
}

/** an extension's activate(); the runtime awaits it */
export type Activate = (ctx: Ctx) => void | Promise<void>;

/** an extension's chunk: activate (or a default export) and an optional deactivate, for what
 *  ctx.signal and the places don't undo themselves */
export interface Module {
  activate?: Activate;
  default?: Activate;
  deactivate?: (ctx: Ctx) => void;
}
