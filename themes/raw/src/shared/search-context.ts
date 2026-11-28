// What the page hands the search dialog when it loads it (search-launcher/context.ts):
// search/search.ts init(ctx). Type-only.

export interface SearchContext {
  /** the patch the page is in, or 'latest' outside one */
  patch: string
  /** the folder inside the patch, decoded ('game/data'); '' at the patch's top or outside a patch */
  dir: string
  /** raw's patches, newest first (cached for an hour) */
  patches(): Promise<string[]>
}
