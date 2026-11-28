// Shows the page once the page code has made it. Until html.is-ready is set,
// styles/listing/reveal.css keeps the listing, its heading and the search scope hidden, so they
// never show half made.
import { rootElement } from '../lib/context.ts'

/**
 * Shows the listing, its heading and the search scope (html.is-ready). If a frame has already been
 * painted without them, they fade in (html.is-ready-after-paint) rather than pop in.
 */
export function reveal() {
  rootElement.classList.add(
    'is-ready',
    ...(performance.getEntriesByType?.('paint').length ? ['is-ready-after-paint'] : []),
  )
}
