// The page's globals (window.CD, set up by the boot script) and the build's virtual modules
// (tooling/extensions/), shared by boot, core and the extensions.

/** Page type: home hub, game landing (/lol/, /lol/latest/, /val/latest/), any
 *  folder, or a status page (404.html, 500.html: nginx's error pages; CD.status says which) */
type PageType = "home" | "game" | "dir" | "nf";

/** Set up synchronously by the inline boot script in <head>; shared by core and extensions. */
interface CDGlobal {
  /** "cn" on the Chinese site (boot/edition.ts), else "global" */
  edition: "cn" | "global";
  /** what every page's address starts with here: "/cn" under /cn/, else ""; lib/page-url.ts adds it */
  base: string;
  /** location.pathname without the base, still encoded */
  pathname: string;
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
  /** the view that is alone in a frame on somebody else's page; "" on every page of the site */
  view: string;
  /** the view is alone in a frame on somebody else's page (src/embed) */
  isEmbedded?: boolean;
  /** what the view shows, once it knows (lib/view-subject.ts) */
  subject?: import("./lib/view-subject").ViewSubject;
  /** extensions off for this page (the user's switches over the defaults, core/ext/) */
  disabledExtensions: Record<string, 1>;
  lang: string;
  /** decoded path segments of pathname */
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
  /** extensions from outside the bundle, pushed before or after core starts: each a module URL
   *  or the extension itself (core/ext/runtime.ts) */
  CDE?: (string | import("./api/types").RunTimeExtension)[];
}
/** every extension of src/extensions/, by id: its compiled manifest and its code
 *  (tooling/plugin/virtual.ts) */
declare module "virtual:cd-extensions" {
  const entries: Record<
    string,
    import("./core/ext/compile").Entry & {
      load(): Promise<import("./api/types").ExtensionModule>;
    }
  >;
  export default entries;
}
declare module "virtual:cd-en" {
  const en: Record<string, string>;
  export default en;
}

/** each game's tables, from its manifest's contributes.game (tooling/extensions/games.ts) */
declare module "virtual:cd-games-names" {
  /** game -> English name */
  const names: Record<string, string>;
  export default names;
}
/** the address of every page that an extension has (tooling/extensions/routes.ts) */
declare module "virtual:cd-routes" {
  const table: {
    games: readonly string[];
    routes: readonly import("./lib/route-address").RouteEntry[];
  };
  export default table;
}
declare module "virtual:cd-games-ver" {
  /** [game, channels, JSON under /<game>/<channel>/, [field, regex][] tried in turn, newest version
   *  folder as the fallback (1)] */
  const rows: [string, string[], string, [string, RegExp?][], number][];
  export default rows;
}
declare module "virtual:cd-library" {
  /** every view's contributes.library (api/types.ts LibraryEntry), in their order, each label as its key */
  const entries: {
    owner: string;
    match: string;
    group: import("./api/types").LibraryGroup;
    links: { key: string; href: string }[];
  }[];
  export default entries;
}
declare module "virtual:cd-games-land" {
  /** the main game */
  export const MAIN: string;
  /** the other games, in home order */
  export const OTHER: string[];
  /** game -> its landing data (shared/games/types.ts Game; left out: the default there) */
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
      /** version.dated, version.empty */
      dated?: string;
      empty?: 1;
      /** home.ghost: version, export as {files f, bytes b, images i, took d, build n} */
      ghostVersion?: string;
      ghostExport?: { files: number; bytes: number; images: number; took: string; build?: string };
    }
  >;
  export default games;
}
