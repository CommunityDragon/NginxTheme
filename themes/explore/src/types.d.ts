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
  /** special view requested by the URL (?view=<name>, ?bin=<file> gives "bin"); "" for a plain listing */
  view: string;
  /** extensions off for this page (the user's switches over the defaults, core/ext/) */
  disabledExtensions: Record<string, 1>;
  lang: string;
  /** decoded path segments of location.pathname */
  segments: string[];
  /** dictionary for non-English locales (flattened keys), set by the blocking i18n script */
  dictionary?: Record<string, string>;
  /** URL of the lazy dictionary with extension-only strings (non-English), merged into L by core */
  lazyDictionaryUrl?: string;
  /** translate with an English fallback */
  t(k: string, en: string): string;
  /** replace {name} placeholders */
  format(s: string, v: Record<string, string | number>): string;
  /** plural with an English fallback: "{n} files" from k.one / k.few / … / k.other (Intl.PluralRules
   *  of the UI language), {n} formatted in it. Extensions use tn() from core/i18n.ts instead. */
  tn(k: string, n: number, one: string, other: string): string;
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
  /** format an nginx listing date ("2026-Nov-18 07:24", UTC) for display; `full`: date and time, UTC */
  formatDate(s: string, full?: 1): string;
  /** nginx's size text ("602.3 KiB") in the UI language: decimal sign and unit names (list.units.*) */
  formatSize(s: string): string;
  /** a listing link's file name: head (.b, cut by its ellipsis), the stem's end (.t) and the extension (.x) */
  splitFileName(a: HTMLElement, n: string): void;
  fillSearchLabels(): void;
  /** i18n script hooks: re-observe, translate a subtree */
  observeTranslations?: () => void;
  translateTree?: (root: ParentNode) => void;
  /** localStorage helpers that never throw */
  getStored(k: string): string | null;
  setStored(k: string, v: string | null): void;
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
  /** [id, kind (0 now, 1 idle, 2 press, 3 hover, 4 focus; +8 prefetch only), state test, delay ms or
   *  selector, command] */
  export const T: [
    string,
    number,
    0 | ((C: CDGlobal, r: import("./core/route").Route) => boolean),
    (string | number)?,
    string?,
  ][];
  /** command -> [extension, opens a text field] */
  export const K: Record<string, [string, number]>;
  /** [key combo, command] */
  export const Y: [string, string][];
  /** English load-failure message per extension */
  export const F: Record<string, string>;
  /** extension -> import() of its chunk (a game has none) */
  export const L: Record<string, () => Promise<import("./core/ext/api").Module>>;
}
declare module "virtual:cd-ext-meta" {
  const meta: Record<
    string,
    {
      /** on by default */
      d: boolean;
      /** required */
      q: boolean;
      c: import("./core/ext/api").Listed;
      /** hooks that activate it */
      h: string[];
      /** a game (contributes.game) */
      g?: 1;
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
      c: Record<string, [string, string]>;
      /** popular files */
      p: [string, ([string] | [string, string])[]][];
      /** accent colour (color) */
      a: string;
      /** version.patch, version.build */
      n?: RegExp;
      b?: RegExp;
      /** version.dated, version.shape, version.empty */
      d?: string;
      s?: [number, number];
      e?: 1;
      /** home.ghost: version, export as {files f, bytes b, images i, took d, build n} */
      v?: string;
      x?: { f: number; b: number; i: number; d: string; n?: string };
    }
  >;
  export default games;
}
