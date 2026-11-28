// What the page hands the search dialog when it loads it: search/page/context.ts makes it, and the
// dialog receives it in init(context) (search/dialog/init.ts). Type-only: nothing here is emitted.

/** The page's place in raw, as the search dialog needs it. */
export interface SearchContext {
  /** patch: the patch the page is in, or 'latest' outside one */
  patch: string
  /**
   * dir: the folder inside the patch, decoded ('game/data'); '' at the patch's top or outside a
   * patch
   */
  dir: string
  /** patches: raw's patches, newest first (cached for an hour) */
  patches(): Promise<string[]>
}
