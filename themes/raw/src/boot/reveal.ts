// Shows the page once the page code has made it. Until html.rdy is set, styles/listing/reveal.css
// keeps the listing, its heading and the search scope hidden, so they never show half made.
import { rootElement } from '../lib/context.ts'

/**
 * Shows the listing, its heading and the search scope (html.rdy). If a frame has already been
 * painted without them, they fade in (html.rdf) rather than pop in.
 */
export function reveal() {
  rootElement.classList.add(
    'rdy',
    ...(performance.getEntriesByType?.('paint').length ? ['rdf'] : []),
  )
}
