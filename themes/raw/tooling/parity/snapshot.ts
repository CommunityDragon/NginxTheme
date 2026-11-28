// Opens one scenario on one build and records what `npm run parity` compares: a screenshot, every
// element's computed style, the facts the scenario's action returns and the page's errors.
import type { Browser } from 'playwright'
import { type Scenario, settle } from './scenarios.ts'

/** An element (or its ::before or ::after): where it is, a hash of its style, and the style. */
export type ElementStyle = [label: string, hash: string, properties: [string, string][]]

export interface Snapshot {
  notes: Record<string, unknown>
  errors: string[]
  styles: ElementStyle[]
}

/**
 * Every element's computed style, in document order. It runs in the page, so it uses nothing from
 * outside itself. Two elements are left out because when they change depends on timing, not on
 * the theme's code:
 * - the ad script, which ads.ts adds once the visitor has paused for 8 s after the load;
 * - the hidden layout marker of rows-near-screen.ts, whose width flips at every resize event, and
 *   a mobile viewport fires those during the load at moments that vary from run to run.
 */
function readStyles(): ElementStyle[] {
  const hash = (text: string) => {
    let value = 2166136261
    for (let index = 0; index < text.length; index++)
      value = Math.imul(value ^ text.charCodeAt(index), 16777619)
    return (value >>> 0).toString(36)
  }
  // the element and up to three ancestors, by id or by tag and classes
  const label = (element: Element) => {
    const parts: string[] = []
    for (let node: Element | null = element; node && parts.length < 4; node = node.parentElement)
      parts.unshift(
        node.id
          ? `#${node.id}`
          : `${node.tagName.toLowerCase()}${[...node.classList].map(name => `.${name}`).join('')}`,
      )
    return parts.join(' > ')
  }
  const isTimed = (element: Element) =>
    (element instanceof HTMLScriptElement && element.src.includes('googlesyndication.com')) ||
    (element.tagName === 'I' &&
      element.parentElement?.id === 'listing-card' &&
      (element as HTMLElement).style.visibility === 'hidden')

  const styles: ElementStyle[] = []
  for (const element of document.querySelectorAll('*')) {
    if (isTimed(element)) continue
    for (const pseudo of [null, '::before', '::after']) {
      const style = getComputedStyle(element, pseudo)
      if (pseudo && style.content === 'none') continue
      // sorted by name, so custom properties declared in another order hash the same; the preview
      // server's port is left out of url()s
      const properties: [string, string][] = []
      for (let index = 0; index < style.length; index++)
        properties.push([
          style[index],
          style.getPropertyValue(style[index]).replace(/localhost:\d+/g, 'HOST'),
        ])
      properties.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      styles.push([label(element) + (pseudo ?? ''), hash(JSON.stringify(properties)), properties])
    }
  }
  return styles
}

/** Opens `scenario` on the build at `origin` and saves the screenshot to `screenshotFile`. */
export async function snapshot(
  browser: Browser,
  origin: string,
  scenario: Scenario,
  screenshotFile: string,
): Promise<Snapshot> {
  const context = await browser.newContext({
    ...scenario.device,
    reducedMotion: 'reduce',
    locale: 'en-US',
    timezoneId: 'UTC',
  })
  try {
    await context.addInitScript(theme => {
      try {
        localStorage.t = theme
      } catch {}
    }, scenario.theme ?? 'd')
    // Only the preview server answers: ads, analytics and fonts from elsewhere can't differ.
    await context.route('**/*', route =>
      ['localhost', '127.0.0.1'].includes(new URL(route.request().url()).hostname)
        ? route.continue()
        : route.abort(),
    )
    const page = await context.newPage()
    const errors: string[] = []
    const chunks = new Set<string>()
    page.on('pageerror', error => errors.push(`pageerror: ${error.message}`))
    page.on('console', message => {
      if (message.type() === 'error') errors.push(`console: ${message.text()}`)
    })
    page.on('request', request => {
      const chunk = request.url().match(/\/\.theme\/r\/(search|worker)\./)?.[1]
      if (chunk) chunks.add(chunk)
    })

    await page.goto(origin + scenario.url, { waitUntil: 'load', timeout: 60_000 })
    await page.waitForFunction(
      () => document.documentElement.classList.contains('is-ready'),
      null,
      {
        timeout: 30_000,
      },
    )
    await settle(page)
    // the search chunk loads by itself once the page is idle
    await page.waitForTimeout(1500)

    const notes: Record<string, unknown> = { ...(await scenario.act?.(page)) }
    notes.searchChunkLoaded = chunks.has('search')
    notes.dark = await page.evaluate(() =>
      document.documentElement.classList.contains('is-dark-theme'),
    )
    const styles = await page.evaluate(readStyles)
    await page.screenshot({ path: screenshotFile, timeout: 60_000 })
    return { notes, errors, styles }
  } finally {
    await context.close()
  }
}
