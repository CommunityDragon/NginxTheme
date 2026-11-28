// Theme: no transition runs across the switch, or the nav's colour fade trails the page. The new
// colours take one style pass over the page (solid() reads layout), then whatever transitions that
// pass started skip to their end. (A class that turned transitions off cost a second full pass.)
import { $ } from '../lib/dom.ts'
import { rootElement } from '../lib/context.ts'
import { solid } from './solid.ts'

/** Switches the page to the dark or the light theme, and keeps the choice (boot/no-flash.ts reads it). */
export const setTheme = (dark: boolean) => {
  const had = new Set(document.getAnimations?.())
  rootElement.classList.toggle('dark', dark)
  try {
    localStorage.t = dark ? 'd' : 'l'
  } catch {}
  solid()
  for (const a of document.getAnimations?.() ?? [])
    if ('transitionProperty' in a && !had.has(a)) a.finish()
}

/** The nav's theme button. */
export function initThemeToggle() {
  $('#tt').onclick = () => setTheme(!rootElement.classList.contains('dark'))
}
