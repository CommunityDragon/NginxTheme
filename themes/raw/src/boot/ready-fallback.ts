import { rootElement } from '../lib/context.ts'

/**
 * The listing shows once it is made (html.rdy, styles/listing/reveal.css). This shows it on the
 * next task anyway, so that should the page code fail before then, the listing shows as nginx
 * wrote it rather than not at all.
 */
export function armRevealFallback() {
  setTimeout(() => rootElement.classList.add('rdy'))
}
