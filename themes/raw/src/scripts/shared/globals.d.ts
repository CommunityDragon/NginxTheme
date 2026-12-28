// Globals the theme reads or sets that the DOM types don't declare. These are ambient
// declarations: they merge into the DOM's own interfaces, and nothing here ends up in the build.

interface Window {
  /** The Chinese edition's words, English to Chinese; its pages set it (shared/edition.ts). */
  cnWords?: Record<string, string>;
  /** Set by page/search-fields/load-search.ts so the phone menu can open the search dialog. */
  openRawSearch?: () => void;
}

interface Navigator {
  /** iOS Safari: true when the page runs as a home-screen app. */
  standalone?: boolean;
}

interface Element {
  /**
   * The DOM turns any value into a string, so aria-pressed and the like can take a boolean as it
   * is ("true" / "false").
   */
  setAttribute(qualifiedName: string, value: string | boolean): void;
}
