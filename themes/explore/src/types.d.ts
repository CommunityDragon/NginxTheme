// The page's globals (window.CD, set up by the boot script) and the build's virtual modules
// (tooling/extensions/), shared by boot, core and the extensions.

/** Page type: home hub, game landing (/lol/, /lol/latest/, /val/latest/), any
 *  folder, or a status page (404.html, 500.html: nginx's error pages; CD.status says which) */
type PageType = "home" | "game" | "dir" | "nf";

/** Set up synchronously by the inline boot script in <head>; shared by core and extensions. */
interface CDGlobal {
  pageType: PageType;
  /** the status a status page was sent for (404, 500); 0 on every other page */
  status: number;
  /** game key: a game extension's id (shared/games/<id>/); the main game's
   *  outside every game root */
  game: string;
  /** root of a game other than the main one when the page is under one; "" for the main game */
  otherGameRoot: string;
  /** the page's game root segment (any game's, the main one's too); "" on the home page and outside
   *  a game */
  gameRoot: string;
  /** special view requested by the URL (?view=<name>, ?bin=<file> gives "bin"); "" for a plain
   *  listing */
  view: string;
  /** extensions off for this page (the user's switches over the defaults, core/ext/) */
  disabledExtensions: Record<string, 1>;
  lang: string;
  /** decoded path segments of location.pathname */
  segments: string[];
  /** dictionary for non-English locales (flattened keys), set by the blocking i18n script */
  dictionary?: Record<string, string>;
  /** @deprecated the dictionary under its old name, for scripts outside this repo; use dictionary */
  L?: Record<string, string>;
  /** URL of the lazy dictionary with extension-only strings (non-English), merged into the
   *  dictionary by core */
  lazyDictionaryUrl?: string;
  /** translate with an English fallback */
  t(key: string, english: string): string;
  /** replace {name} placeholders */
  format(template: string, values: Record<string, string | number>): string;
  /** plural with an English fallback: "{n} files" from key.one / key.few / … / key.other
   *  (Intl.PluralRules of the UI language), {n} formatted in it. Extensions use tn() from
   *  core/i18n.ts instead. */
  tn(key: string, count: number, one: string, other: string): string;
  /** number of listing rows; `big` when the virtual list extension takes over */
  rowCount: number;
  isBigListing: boolean;
  /** hero, crumbs, listing enhancers called by inline scripts in the shell */
  setHeroClasses(): void;
  fillHero(): void;
  fillCrumbs(): void;
  /** fill [data-ver] elements from the cd.ver cache */
  fillVersions(): void;
  enhanceListing(): void;
  /** format an nginx listing date ("2026-Nov-18 07:24", UTC) for display; `full`: date and time,
   *  UTC */
  formatDate(text: string, full?: 1): string;
  /** nginx's size text ("602.3 KiB") in the UI language: decimal sign and unit names
   *  (list.units.*) */
  formatSize(text: string): string;
  /** a listing link's file name: head (.b, cut by its ellipsis), the stem's end (.t) and the
   *  extension (.x) */
  splitFileName(link: HTMLElement, name: string): void;
  fillSearchLabels(): void;
  /** i18n script hooks: re-observe, translate a subtree */
  observeTranslations?: () => void;
  translateTree?: (root: ParentNode) => void;
  /** localStorage helpers that never throw */
  getStored(key: string): string | null;
  setStored(key: string, value: string | null): void;
}
interface Window {
  CD: CDGlobal;
  /** extensions loaded from outside the bundle, queued before core starts: each a module URL
   *  (core/ext/runtime.ts) */
  CDE?: string[];
}
declare module "virtual:cd-en" {
  const en: Record<string, string>;
  export default en;
}

/** core/ext/host.ts tables, compiled from the manifests (tooling/extensions/manifests.ts) */
declare module "virtual:cd-ext" {
  /** when to activate or prefetch each extension: a row per manifest condition (except hooks) */
  export const triggers: [
    id: string,
    /** what starts it (core/ext/trigger-kind.ts TriggerKind), + PREFETCH_ONLY */
    kind: number,
    /** the condition's page-state test (core/ext/conditions.ts compile()); 0 for none */
    test: 0 | ((CD: CDGlobal, route: import("./core/route").Route) => boolean),
    /** ms to wait (now, idle) or the selector of the element (press, hover, focus) */
    delayOrSelector?: string | number,
    /** the command a press runs */
    command?: string,
  ][];
  /** command -> the extension that registers it, and whether it opens a text field (1) */
  export const commands: Record<string, [extension: string, opensTextField: number]>;
  /** key combo ("mod+k", "/") -> command, in manifest order */
  export const keyBindings: [combo: string, command: string][];
  /** English load-failure message per extension (en.json <id>.loadFail) */
  export const loadFailMessages: Record<string, string>;
  /** extension -> import() of its chunk (a game has none) */
  export const chunks: Record<string, () => Promise<import("./core/ext/api").Module>>;
}
declare module "virtual:cd-ext-meta" {
  const meta: Record<
    string,
    {
      /** on by default */
      isDefault: boolean;
      /** required */
      isRequired: boolean;
      contributes: import("./core/ext/api").Listed;
      /** hooks that activate it */
      hooks: string[];
      /** a game (contributes.game) */
      isGame?: 1;
    }
  >;
  export default meta;
}
declare module "virtual:cd-ext-info" {
  /** id -> [name, description] (English) */
  const info: Record<string, [string, string]>;
  export default info;
}

/** each game's tables, from its manifest's contributes.game (tooling/extensions/games.ts) */
declare module "virtual:cd-games-seo" {
  /** game -> English name */
  const names: Record<string, string>;
  export default names;
}
declare module "virtual:cd-games-views" {
  /** a folder that opens a path view (Game.views), as its URL path /<game>/<channel>/<path>/ */
  const views: RegExp;
  export default views;
}
declare module "virtual:cd-games-ver" {
  /** [game, channels, JSON under /<game>/<channel>/, [field, regex][] tried in turn, newest version
   *  folder as the fallback (1)] */
  const rows: [string, string[], string, [string, RegExp?][], number][];
  export default rows;
}
declare module "virtual:cd-games-land" {
  /** the main game */
  export const MAIN: string;
  /** the other games, in home order */
  export const OTHER: string[];
  /** game -> its landing data (api.ts Game; left out: the default there) */
  const games: Record<
    string,
    {
      /** channel -> [card art URL, object-position] */
      cards: Record<string, [string, string]>;
      /** popular files */
      popular: [string, ([string] | [string, string])[]][];
      /** accent colour (color) */
      color: string;
      /** version.patch, version.build */
      patchPattern?: RegExp;
      buildPattern?: RegExp;
      /** version.dated, version.shape, version.empty */
      dated?: string;
      shape?: [number, number];
      empty?: 1;
      /** home.ghost: version, export as {files f, bytes b, images i, took d, build n} */
      ghostVersion?: string;
      ghostExport?: { files: number; bytes: number; images: number; took: string; build?: string };
    }
  >;
  export default games;
}
