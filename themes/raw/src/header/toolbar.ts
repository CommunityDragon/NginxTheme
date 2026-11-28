// The card's bar: Copy URL, and This folder as JSON.
import { $ } from '../lib/dom.ts'
import { pagePath } from '../lib/context.ts'

/** Sets up the bar's Copy URL button and points its JSON link at this folder. */
export function initToolbar() {
  const cp = $('#cp')
  cp.onclick = () =>
    navigator.clipboard.writeText(location.href).then(() => {
      cp.lastChild!.textContent = 'Copied'
      setTimeout(() => (cp.lastChild!.textContent = 'Copy URL'), 1500)
    })
  $<HTMLAnchorElement>('#js').href = `/json${pagePath}`
}
