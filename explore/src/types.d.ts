/** Page type: home hub, game landing (/lol/, /lol/latest/, /val/latest/), coming-soon game, any
 *  folder, or not found (404.html, nginx's error page) */
type PageType = "home" | "game" | "soon" | "dir" | "nf";

/** Set up synchronously by the inline boot script in <head>; shared by core and islands. */
interface CDGlobal {
  pt: PageType;
  /** game key: lol | tft | val | 2xko | lor */
  g: string;
  /** root of a game other than League ("val", "tft", "2xko", "lor") when the page is under one; "" for League */
  gr: string;
  /** the page's game root segment ("lol", "val", "tft", "2xko", "lor"); "" on the home page and outside a game */
  r: string;
  /** special view requested by the URL (?view=<name>, ?bin=<file> gives "bin"); "" for a plain listing */
  vw: string;
  lang: string;
  /** decoded path segments of location.pathname */
  seg: string[];
  /** dictionary for non-English locales (flattened keys), set by the blocking i18n script */
  L?: Record<string, string>;
  /** URL of the lazy dictionary with island-only strings (non-English), merged into L by core */
  X?: string;
  /** translate with an English fallback */
  t(k: string, en: string): string;
  /** replace {name} placeholders */
  f(s: string, v: Record<string, string | number>): string;
  /** plural with an English fallback: "{n} files" from k.one / k.few / … / k.other (Intl.PluralRules
   *  of the UI language), {n} formatted in it. Islands use tn() from core/i18n.ts instead. */
  tn(k: string, n: number, one: string, other: string): string;
  /** number of listing rows; `big` when the virtual list island takes over */
  n: number;
  big: boolean;
  /** hero, crumbs, listing enhancers called by inline scripts in the shell */
  hk(): void;
  h(): void;
  c(): void;
  /** fill [data-ver] elements from the cd.ver cache */
  v(): void;
  e(): void;
  /** format an nginx listing date ("2026-Nov-18 07:24", UTC) for display; `full`: date and time, UTC */
  dt(s: string, full?: 1): string;
  /** nginx's size text ("602.3 KiB") in the UI language: decimal sign and unit names (list.units.*) */
  sz(s: string): string;
  /** a listing link's file name: head (.b, cut by its ellipsis), the stem's end (.t) and the extension (.x) */
  nm(a: HTMLElement, n: string): void;
  s(): void;
  /** i18n script hooks: re-observe, translate a subtree */
  T?: () => void;
  tr?: (root: ParentNode) => void;
  /** localStorage helpers that never throw */
  get(k: string): string | null;
  set(k: string, v: string | null): void;
}
interface Window {
  CD: CDGlobal;
}
declare module "virtual:cd-en" {
  const en: Record<string, string>;
  export default en;
}
