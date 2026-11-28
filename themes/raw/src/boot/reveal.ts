import { rootElement } from '../lib/context.ts'

/**
 * Shows the listing, its heading and the search scope once they are made (html.rdy,
 * styles/listing/reveal.css), fading them in (html.rdf) if a frame already went out without them.
 */
export function reveal() {
  rootElement.classList.add(
    'rdy',
    ...(performance.getEntriesByType?.('paint').length ? ['rdf'] : []),
  )
}
