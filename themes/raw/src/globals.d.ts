// Globals the theme reads or sets that the DOM types don't declare.
interface Window {
  /** set by search-launcher/launcher.ts so the phone menu can open the search dialog */
  openRawSearch?: () => void
}
interface Navigator {
  /** iOS Safari: true when the page runs as a home-screen app */
  standalone?: boolean
}
interface Element {
  /** the DOM sets any value as its string: aria-pressed and the like take a boolean as it is */
  setAttribute(qualifiedName: string, value: string | boolean): void
}
