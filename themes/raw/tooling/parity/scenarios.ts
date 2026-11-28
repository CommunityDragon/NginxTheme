// The pages `npm run parity` opens on both builds, the screens it opens them on and what it does
// on them before it compares. An action returns facts about the page (whether a menu opened, the
// search's results), which must come out the same on both builds.
import type { BrowserContextOptions, Page } from 'playwright'

export interface Scenario {
  name: string
  /** the path, on the preview server, of the folder to open */
  url: string
  device: BrowserContextOptions
  /** the theme stored before the page loads (localStorage.t): d dark, l light */
  theme?: 'd' | 'l'
  /** what to do once the page has settled */
  act?: (page: Page) => Promise<Record<string, unknown> | undefined>
}

const DESKTOP: BrowserContextOptions = { viewport: { width: 1440, height: 900 } }
const SHORT: BrowserContextOptions = { viewport: { width: 1000, height: 480 } }
const PHONE: BrowserContextOptions = {
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
}
const LANDSCAPE: BrowserContextOptions = { ...PHONE, viewport: { width: 844, height: 390 } }

/** A deep folder: the crumbs fold, and a phone gets the menu of hidden folders. */
const DEEP = '/latest/game/assets/characters/ahri/skins/base/particles/'
/** A folder of images, for the grid view. */
const ICONS = '/latest/plugins/rcp-be-lol-game-data/global/default/v1/champion-icons/'

/** Waits for the network to go quiet and the images on the page to finish, then a little more. */
export async function settle(page: Page) {
  await page.waitForLoadState('networkidle').catch(() => {})
  await page
    .waitForFunction(() => [...document.images].every(image => image.complete), null, {
      timeout: 15_000,
    })
    .catch(() => {})
  await page.waitForTimeout(1200)
}

const isRootClass = (page: Page, className: string) =>
  page.evaluate(name => document.documentElement.classList.contains(name), className)

async function scrollDown(page: Page) {
  await page.mouse.wheel(0, 700)
  await page.waitForTimeout(800)
  return undefined
}

async function gridView(page: Page) {
  await page.getByLabel('Grid view').first().click()
  await settle(page)
  return undefined
}

async function openPhoneMenu(page: Page) {
  await page.click('#nav-projects-button')
  await page.waitForTimeout(700)
  return { open: await isRootClass(page, 'is-phone-menu-open') }
}

async function openAndClosePhoneMenu(page: Page) {
  await openPhoneMenu(page)
  await page.click('#nav-projects-button')
  await page.waitForTimeout(700)
  return {
    open: await isRootClass(page, 'is-phone-menu-open'),
    sheetVisible: await page.isVisible('#phone-menu'),
  }
}

async function openFoldMenu(page: Page) {
  const button = page.getByLabel('Show hidden folders')
  const visible = await button.isVisible()
  if (visible) await button.click()
  await page.waitForTimeout(400)
  return { foldButtonVisible: visible }
}

/** Searches from the hero's field and returns the head of the results and their first links. */
async function search(page: Page) {
  await page.click('#hero-search-input')
  await page.keyboard.type('ahri/skins/base/ahri', { delay: 30 })
  // the first query downloads and builds the index
  await page.waitForFunction(
    () => {
      const card = document.querySelector<HTMLElement>('#search-results')
      return card && !card.hidden && card.querySelectorAll('a[href]').length > 5
    },
    null,
    { timeout: 120_000 },
  )
  await page.waitForTimeout(2500)
  return page.evaluate(() => {
    const card = document.querySelector('#search-results') as HTMLElement
    const links = [...card.querySelectorAll('a[href]')]
      .slice(0, 30)
      .map(link => link.getAttribute('href'))
    // the count line, without the time the search took
    const head = (card.firstElementChild?.textContent ?? '').replace(/[\d.,]+\s*ms/g, '#ms')
    return { head, links }
  })
}

export const SCENARIOS: Scenario[] = [
  { name: 'home-desktop', url: '/', device: DESKTOP },
  { name: 'home-desktop-light', url: '/', device: DESKTOP, theme: 'l' },
  { name: 'folder-desktop', url: '/latest/', device: DESKTOP },
  { name: 'folder-desktop-light', url: '/latest/', device: DESKTOP, theme: 'l' },
  { name: 'folder-desktop-sorted', url: '/latest/?C=M&O=D', device: DESKTOP },
  { name: 'folder-desktop-scrolled', url: '/latest/', device: DESKTOP, act: scrollDown },
  { name: 'deep-desktop', url: DEEP, device: DESKTOP },
  { name: 'icons-grid-desktop', url: ICONS, device: DESKTOP, act: gridView },
  { name: 'search-desktop', url: '/latest/', device: DESKTOP, act: search },
  { name: 'home-phone', url: '/', device: PHONE },
  { name: 'folder-phone', url: '/latest/', device: PHONE },
  { name: 'folder-phone-light', url: '/latest/', device: PHONE, theme: 'l' },
  { name: 'phone-menu-open', url: '/latest/', device: PHONE, act: openPhoneMenu },
  { name: 'phone-menu-closed', url: '/latest/', device: PHONE, act: openAndClosePhoneMenu },
  { name: 'deep-phone-fold-menu', url: DEEP, device: PHONE, act: openFoldMenu },
  { name: 'icons-grid-phone', url: ICONS, device: PHONE, act: gridView },
  { name: 'search-phone', url: '/latest/', device: PHONE, act: search },
  { name: 'home-landscape', url: '/', device: LANDSCAPE },
  { name: 'folder-landscape', url: '/latest/', device: LANDSCAPE },
  { name: 'folder-landscape-light', url: '/latest/', device: LANDSCAPE, theme: 'l' },
  { name: 'folder-short', url: '/latest/', device: SHORT },
  { name: 'home-short-light', url: '/', device: SHORT, theme: 'l' },
]
