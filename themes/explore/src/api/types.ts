// The extension API's types: what a manifest may say, what an extension's code receives (ext) and
// what it gives back (its contributions). Types only; nothing here ships. src/extensions/README.md
// is the guide.
//
// An extension is a folder src/extensions/<id>/ with
//   manifest.ts  data: what it contributes and, when that doesn't say it already, when it starts.
//                `export default {...} satisfies Manifest`, with only `import type` imports (the
//                build evaluates it and compiles it into core's table: none of it ships)
//   index.ts(x)  the lazy chunk: `export default defineExtension<typeof manifest>((ext) => ...)`,
//                which returns its contributions (the components for its places, the handlers of
//                its triggers and commands). Everything it does is undone when it turns off
//   i18n/        optional: its own strings, en.json and one file per language (ext.t reads them)
//   *.css        optional, imported by index so it ships with the chunk
// A game is not a folder here but one of shared/games/ (shared/games/types.ts says what it holds):
// the build lists it as an extension with contributes.game and no code.
import type { ReadonlySignal, Signal } from "@preact/signals-core";
import type { ComponentChildren, ComponentType } from "preact";
import type { Game } from "../../../../shared/games/types.ts";
import type { Route } from "../core/route";
import type { Translate } from "../lib/dict";
import type { Service } from "../lib/events";
import type { PageAddress } from "../lib/page-address";

/** an extension's manifest.ts default export */
export interface Manifest {
  /** English name; shown as `ext.<id>.name` when a dictionary has it */
  name: string;
  /** English one-line description (`ext.<id>.description`) */
  description: string;
  /** on unless the user turns it off (default true) */
  default?: boolean;
  /** cannot be turned off (settings: the switches live there) */
  required?: boolean;
  /** it reaches into the page itself: its ext is a PageExt (CD, element, fetch, ext.page). Every
   *  extension here does; one a visitor added (src/extensions/store) has no way to */
  page?: true;
  /** when it starts, besides what its contributions say (a place, a trigger, a command). A
   *  list starts it on the first that holds. Leave it out when the contributions say it already */
  start?: Start | Start[];
  /** when to fetch its code without running it, so starting later is instant */
  prefetch?: Start | Start[];
  /** the version of this API it was written for. A run-time extension (window.CDE) giving another
   *  is not loaded; built-in ones leave it out */
  api?: 1;
  contributes?: Contributes;
}

/** one way to start: when the page is like this (`when`, decided once, when core starts), at this
 *  time; or when another extension emits a hook (`on`, then `when` is not looked at) */
export interface Start {
  /** every field given must hold */
  when?: When;
  /** "now" (default) right after core, "idle" in an idle callback */
  at?: "now" | "idle";
  /** wait this long first, ms */
  after?: number;
  /** another extension emitted this hook (ext.emit); the emit is replayed once it is started */
  on?: string;
}

/** page state that names nothing in the page's markup: any extension may use it */
export interface PublicWhen {
  /** page type (boot.ts CD.pageType) */
  page?: PageType | PageType[];
  /** game key (CD.game) */
  game?: string | string[];
  /** a game's own root (/lol/, /val/), not one of its folders */
  root?: boolean;
  /** the folder's path below the site fits this regular expression: "^lol/[^/]+/game/data/characters/" */
  folder?: string;
  /** viewport at least this wide, px */
  minWidth?: number;
  /** the listing has rows */
  rows?: boolean;
  /** localStorage has a value under this key */
  saved?: string;
  /** a cache in localStorage that needs refreshing: its `"at":<ms>` is older than `ms`, or (with
   *  `root`) it has no entry for the page's game root yet */
  stale?: { key: string; ms: number; root?: boolean };
}

/** page state; the fields below name the page's markup (a class or a selector), so only extensions
 *  that ship with the site or come at run time from us (window.CDE) may use them */
export interface When extends PublicWhen {
  /** <html> has this class (boot.ts decides them before the first paint) */
  html?: string;
  /** an element matching this selector is in the page */
  exists?: string;
}

/** what an extension adds to the page */
export interface Contributes {
  /** the places it shows things in (Place, below): each starts it where the place is (the table in
   *  core/ext/tables.ts says when that is), unless `start` says otherwise. Its code gives a
   *  component for each (contributions.places), or renders into it (ext.page.render). Using a place
   *  not listed here is an error */
  places?: Partial<Record<Place, true | PlaceUse>>;
  /** the page's own buttons it handles (TriggerName, below): a press on one starts it, holding the
   *  click until it is ready and then replaying it, so its handler (contributions.triggers), its
   *  own listeners or the native behaviour (a link, a popover button) gets it. With `run`, every
   *  press runs that command instead. Some prefetch or start it on hover or focus too */
  triggers?: Partial<Record<TriggerName, true | { run: string }>>;
  /** its pages, each at an address behind the # of the page it opens over: "#/champions/ahri". Its code has what they
   *  show (definePage), which runs each time one of them opens and may use the view places */
  routes?: PageRoute[];
  /** commands, by id ("<extension id>.<name>" by convention, unique across extensions): run by
   *  their keys, a trigger's `run` or ext.run. Its code gives the handlers (contributions.commands) */
  commands?: Record<string, Command>;
  /** settings, by key (ext.settings); the Settings sheet does not show these yet */
  settings?: Record<string, Setting>;
  fileActions?: FileAction[];
  folderActions?: FolderAction[];
  /** what it has for a game's home page and the Tools sheet */
  library?: LibraryEntry[];
  /** an <html> class boot.ts sets before the first paint to reserve this extension's space (a
   *  column, a spacer); dropped when it is off, so nothing is left empty */
  reserve?: string[];
  /** the services it provides (ext.provide): using one (ext.use) starts it first */
  provides?: string[];
  /** set by the build for a game of shared/games/, never in a manifest here. A game is read at
   *  build time only: an extension added at run time (window.CDE) cannot add one */
  game?: Game;
}

/** A page of an extension: it comes up in a sheet over the page one is on, at "#/<path>". Which one that is depends on
 *  the game: "#/models" is something else in /tft/ than in /val/. The extension reads and writes the address of its
 *  view, as if the page had no other: "?view=numbers&champion=ahri" (lib/route-address.ts, lib/page-address.ts) */
export interface PageRoute {
  /** what stands after "#/": "champions", "cdn/docs". Of several that fit, the longest is meant */
  path: string;
  /** the games that have it, left out for a page that every game and the home page have */
  games?: string[];
  /** the view it is of, for an extension with several; named like the extension when left out */
  view?: string;
  /** what the view's address says for this page besides its name: "show=items" */
  query?: string;
  /** the parameter of the view's address that the rest of the path is: with "champion", "#/champions/ahri" is
   *  ?view=numbers&champion=ahri. "#" when the view has it as its plain hash: "#103/103009" */
  thing?: string;
  /** the thing when the path names none */
  first?: string;
  /** the rest of the path is a kind of things, or one of them: "#/cdn/agent" is &show=agent, "#/cdn/agent/wushu" is
   *  &agent=wushu */
  kinds?: true;
  /** the folder of the version that the view reads, "{thing}" in it filled: "game/data/characters/{thing}/" */
  folder?: string;
  /** other folders that are about the same, a regular expression source whose first group is the thing. A page on one of
   *  them is that page's own, whatever file it names */
  match?: string;
  /** it is about the folder that one is on */
  here?: true;
  /** the words that the view has behind the # of its address */
  hash?: string[];
}

/** how an extension uses a place */
export interface PlaceUse {
  /** in a place many share, its boxes go after these extensions' boxes */
  after?: string | string[];
  /** ...and before these */
  before?: string | string[];
  /** or with the first or the last of the place (before or after every other) */
  stage?: "first" | "last";
  /** the box's (or, for an owned place, the element's) classes, after the ones the place gives */
  class?: string;
  /** the box's id */
  id?: string;
  /** the box's tag, "div" when left out */
  tag?: keyof HTMLElementTagNameMap;
}

/** a command an extension contributes */
export interface Command {
  /** keys that run it anywhere: "/", "mod+k" (Ctrl or Cmd). Plain keys never fire while typing in a
   *  field or inside a dialog; "mod+" ones always do. */
  keys?: string[];
  /** it opens a text field: while the extension loads, core focuses a stand-in field, so a phone
   *  raises its keyboard inside the tap and nothing typed is lost (read document.activeElement) */
  input?: true;
}

/** a setting an extension contributes; ext.settings reads and writes it */
export interface Setting {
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
  /** link: {name} is the file name, {1}, {2}… the match's groups; {patch} is the patch's folder
   *  ("lol/latest") and {folder} the file's own ("lol/latest/game/"); each URL-encoded. One with
   *  either of them is only there within a patch */
  href: string;
  /** also in the panel of a folder that holds such a file, for the first one */
  folder?: true;
  /** a quieter link under the file's two buttons: something to do besides opening it. All that
   *  match are there */
  isExtra?: true;
  /** The details panel shows what the link leads to, one of its pages, in small above the file's name: so many px high.
   *  Its code draws it (definePreview) */
  preview?: number;
}

/** a button in the bar above the list, before "Copy URL", in the folders whose path matches. The boot
 *  script draws it, so it is there from the first paint and whether the details panel is open or not.
 *  For the extensions of this repo only: one added at run time comes after that */
export interface FolderAction {
  /** regular expression source, tested against the folder's path: "lol/latest/game/" */
  match: string;
  /** i18n key of its label; `en` is the English one */
  label: string;
  en: string;
  /** sprite icon id (parts/sprite.svg, without "i-") */
  icon: string;
  /** link, relative to the folder */
  href: string;
  /** a trigger it is the button of (core/ext/tables.ts, data-opens): the link is for when that is off */
  opens?: string;
  /** the details panel of the folder shows what the link leads to, as with FileAction.preview */
  preview?: number;
}

/** the groups of what there is to see of a game, which are the same for every game: its rules and numbers, what
 *  players collect, what there is to look at and to listen to, its patches, and its files */
export type LibraryGroup = "play" | "collect" | "watch" | "patches" | "files";

/** lists or pages of a view that stand beside each other on a game's home page (/tft/) and in the Tools sheet. For the
 *  extensions of this repo only */
export interface LibraryEntry {
  /** the versions that have them, a regular expression source tested against the folder: "tft/latest/" */
  match: string;
  group: LibraryGroup;
  /** its place in the group, the lowest first */
  order: number;
  /** a label is a word of the extension's own dictionary, or the key of one of the site's ("tools.changes"). A link
   *  is relative to the version's folder */
  links: { label: string; href: string }[];
}

/**
 * Where an extension shows things: a place core's markup keeps for it. In a stack place any number
 * of extensions each add boxes (contributions.places, ext.page.render, mount), in the order their
 * manifests' after/before/stage give; an owned place is one element that one extension takes over
 * (contributions.places, ext.page.render, claim): a second one claiming it is an error.
 * core/ext/tables.ts has the table (the element of each, the classes its boxes get, when it is in
 * the page); src/extensions/README.md#where-an-extension-can-put-things says what each is for.
 */
export type Place = StackPlace | OwnedPlace;

export type StackPlace =
  | "side"
  | "view"
  | "view.bar"
  | "view.side"
  | "view.details"
  | "view.actions"
  | "details.top"
  | "preview"
  | "list.body"
  | "list.after"
  | "nav.after"
  | "nav.actions"
  | "footer.actions"
  | "notice.actions"
  | "overlay";

export type OwnedPlace =
  | "land"
  | "side.panel"
  | "details"
  | "list"
  | "nav"
  | "patch.recent"
  | "nf.path";

/** A button of the page's own markup that an extension may handle (contributes.triggers).
 *  core/ext/tables.ts has the table: the element of each and what hover and focus do */
export type TriggerName =
  | "search.button"
  | "settings.button"
  | "nav.menu"
  | "library.button"
  | "folder.button"
  | "list.sort"
  | "list.view"
  | "patch.menu"
  | "embed.button";

/** the box ext.page.mount (or ext.page.render in a stack place) makes */
export interface BoxOptions<Tag extends keyof HTMLElementTagNameMap = "div"> {
  /** its tag, "div" when left out */
  tag?: Tag;
  id?: string;
  /** classes, after the ones the place gives every box */
  class?: string;
}

/** ext.page.render's options: the box it makes in a stack place (the class also for an owned
 *  place) */
export interface RenderOptions extends BoxOptions<keyof HTMLElementTagNameMap> {
  /** a new tree, as innerHTML made one: focus, a half-loaded image or a pressed button do not
   *  carry over from what was rendered there before (by default preact updates it in place) */
  fresh?: boolean;
}

/** an ext.on handler */
export type Hook = (detail?: unknown) => void;

/** one extension as ext.extensions.list() gives it (Settings) */
export interface ExtInfo {
  id: string;
  /** in the UI language */
  name: string;
  /** in the UI language */
  description: string;
  /** on for this page (decided when it loaded; turning one off applies at once) */
  on: boolean;
  /** the user's choice, which the next page uses */
  want: boolean;
  required: boolean;
  /** a game (contributes.game): Settings lists them apart */
  game: boolean;
}

/** what an extension's code receives: the API, scoped to that extension. A manifest with
 *  `page: true` gets the whole of it, any other only PublicExt. An extension a visitor added gets
 *  neither: its API is messages from its sandbox (src/extensions/store/sandbox/protocol.ts) */
export type Ext<M = Manifest> = M extends { page: true } ? PageExt : PublicExt;

/** the half of ext that passes only plain data */
export interface PublicExt {
  /** the extension's id (its folder name) */
  id: string;
  /** where the page is: patch, folder; and for one of its own pages (definePage) which view */
  route: Route;
  /** Its own strings (i18n/<lang>.json beside its code, English bundled), in the UI language,
   *  else English, else the key; {name} placeholders filled. A plural string ({ "one": …,
   *  "other": … }) is picked by `count`, or else by values.n. The site's own strings are t and tn
   *  of src/api */
  t: Translate;
  /** a short status line at the bottom */
  toast(message: string, ms?: number): void;
  /** its settings (contributes.settings), saved in localStorage */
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
  /** aborted when the extension is turned off (or its setup threw): pass it to addEventListener.
   *  What it put in places, its hooks, services and commands go then too */
  signal: AbortSignal;
  /** runs a command, starting its extension first when needed */
  run(command: string, e?: Event): void;
  /** runs the hook's handlers, starting the extensions that wait for it (`start: { on }`). Hooks
   *  carry plain data (what structuredClone copies): checked in development */
  emit(name: string, detail?: unknown): void;
  /** listens to a hook until the extension turns off; returns the unsubscribe */
  on(name: string, handler: Hook): () => void;
  /** provides a service (lib/events.ts) until the extension turns off; its manifest lists it in
   *  contributes.provides */
  provide<T>(service: Service<T>, value: T): void;
  /** every provider's value, in the order they started; starts the providers first */
  use<T>(service: Service<T>): Promise<T[]>;
  extensions: {
    /** every extension, built-in or added at run time */
    list(): ExtInfo[];
    /** the user's choice, saved for the next page; turning one off applies at once */
    set(id: string, on: boolean): void;
    /** changes to the list (a toggle) */
    version: ReadonlySignal<number>;
  };
  /** every enabled extension's file actions, each marked with its extension; or those of its folder actions that have a
   *  preview */
  contributions(kind: "fileActions"): (FileAction & { ext: string })[];
  contributions(kind: "folderActions"): (FolderAction & { ext: string })[];
  /** goes to the URL. A page of an extension opens over this one when both are of the same version, and then it says
   *  true */
  navigate(url: string): boolean;
}

/** the half of ext that reaches into the page itself (a manifest with `page: true`) */
export interface PageExt extends PublicExt {
  /** the page's window.CD */
  CD: CDGlobal;
  /** what started it, for a trigger */
  element?: Element;
  /** window.fetch */
  fetch: typeof fetch;
  /** the page's places; whatever these do is undone, last first, when the extension turns off */
  page: PageApi;
}

/** ext.page */
export interface PageApi {
  /**
   * Renders preact children into a place (a stack place gets a new box each call, an owned place
   * is claimed) or into an element inside one of its places, as preact's render() does: again
   * into the same element updates what is there. An error while rendering is logged, shows
   * nothing and turns the extension off. Returns the element rendered into.
   */
  render(
    target: Place | Element,
    children: ComponentChildren,
    options?: RenderOptions,
  ): HTMLElement;
  /** a new box in a stack place, in the manifest's order (contributes.places) */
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
  /** For the details panel, which has the place of previews: shows the one of an action there, or none. `onLink` hears
   *  where it leads to now that something was picked in it, and undefined when there is nothing to show after all */
  preview(action: PreviewedAction | undefined, onLink: (href: string | undefined) => void): void;
}

/** an action with a preview: which extension draws it, and the page that it is a small one of */
export interface PreviewedAction {
  ext: string;
  href: string;
}

/** what a preview has besides ext, whose route is that of the page it leads to */
export interface PreviewOptions {
  /** the address of that page's view: it says what to show, and is told what is picked */
  address: PageAddress;
  /** somebody sees it: it is not scrolled away, and no page is open over it */
  isSeen: ReadonlySignal<boolean>;
  /** there is nothing to show after all; or what there is has a page of another extension, whose preview comes instead.
   *  `instead` is the address of its view */
  leave(instead?: string): void;
}

type PlaceOf<M> = M extends { contributes: { places: infer P } } ? keyof P & Place : never;

type TriggerOf<M> = M extends { contributes: { triggers: infer T } }
  ? keyof T & TriggerName
  : never;

type CommandOf<M> = M extends { contributes: { commands: infer C } } ? keyof C & string : never;

/** what an extension's setup returns: only for what its manifest contributes */
export interface Contributions<M = Manifest> {
  /** a component for each place, rendered there (with the manifest's class, id and tag) */
  places?: { [P in PlaceOf<M>]?: ComponentType };
  /** what a press on each trigger does: after it started, every press on it */
  triggers?: { [T in TriggerOf<M>]?: (element: Element, e: MouseEvent) => void };
  /** each command's handler; `from` is the element it was run from */
  commands?: { [C in CommandOf<M>]?: (e?: Event, from?: Element | null) => void };
}

/** an extension's setup: its index's default export, which runs once on the pages that its manifest says, and `page`,
 *  which runs each time one of its routes opens, until that page closes. The runtime awaits it */
export type Setup<M = Manifest> = (
  ext: Ext<M>,
  // biome-ignore lint/suspicious/noConfusingVoidType: most setups return nothing, which only void allows
) => Contributions<M> | void | Promise<Contributions<M> | void>;

/** the setup of an extension's preview in the details panel: its index's `preview`. It gives back what to do when the
 *  address asks for something else of the same page, because another file was chosen */
export type PreviewSetup<M = Manifest> = (
  ext: Ext<M>,
  options: PreviewOptions,
) => (() => void) | Promise<() => void>;

/** an extension's chunk. The build adds its own strings (i18n/) as __en and __strings, and to a
 *  view that shows game data the loader of the view words (core/ext/words.ts) as __words */
/** An extension from outside the bundle, pushed to window.CDE as itself (or as its module's URL):
 *  what a built-in one's folder gives, in one object */
export interface RunTimeExtension {
  id: string;
  manifest: Manifest;
  default: (ext: PageExt) => unknown;
}

export interface ExtensionModule {
  default?: (ext: PageExt) => unknown;
  page?: (ext: PageExt) => unknown;
  preview?: (ext: PageExt, options: PreviewOptions) => unknown;
  __en?: Record<string, unknown>;
  __strings?: Record<string, () => Promise<unknown>>;
  __words?: () => Promise<unknown>;
}
