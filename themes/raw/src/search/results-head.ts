// The results card: its header and its one-message state.
//
// The header holds the count (an h1 that screen readers announce), the Display menu and the button
// back to the folder. When there is nothing to list, the card shows a single message instead of
// rows. results.ts decides which of these to show for each answer.
import { $ } from '../lib/dom.ts'
import { CLOSE_ICON, RESULT_LIMITS, SLIDERS_ICON, VIEWS } from './constants.ts'
import { mainElement, navInput, navSearch, resultsCard, state } from './state.ts'
import { newResultList } from './draw.ts'
import { resetObservers } from './observe.ts'

/**
 * Sets the results header, and makes the results card take the folder listing's place the first
 * time it is shown.
 *
 * @param html the header text, as HTML
 * @param kind 'err': an error, shown in red. 'none': nothing was found; the card's message says
 *   so, and the header is only read out to screen readers.
 */
export function showResultsHeader(html: string, kind = '') {
  // The card is hidden until the first answer of a search. Then it slides in (class "in", 250 ms).
  const isFirstShow = resultsCard.hidden
  if (isFirstShow) {
    resultsCard.classList.add('in')
    clearTimeout(state.inT)
    state.inT = setTimeout(() => resultsCard.classList.remove('in'), 250)
  }
  mainElement.classList.add('srch')
  document.documentElement.classList.add('sq')
  resultsCard.hidden = false

  // The header and an empty result list are built once per search, so the Display menu stays
  // open while the results change under it.
  if (!resultsCard.firstChild) {
    resultsCard.innerHTML = `<div class="sh"><h1 aria-live="polite"></h1><span class="sb"><span id="sv"><button class="tb" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="svm">${SLIDERS_ICON}<span>Display</span></button><div class="popv" id="svm" role="menu" aria-label="Display" aria-describedby="svt"></div></span><button class="tb sx" type="button">${location.pathname === '/' ? 'Back to home' : 'Back to folder'}${CLOSE_ICON}</button></span></div><div class="rl"></div>`
    updateDisplayMenu()
  }

  const header = resultsCard.firstChild as Element
  header.classList.toggle('err', kind === 'err')
  header.classList.toggle('none', kind === 'none' || kind === 'err')
  ;(header.firstChild as Element).innerHTML = html

  // Searching from the nav field: scroll so the results start at the top, below the nav bar and
  // below the nav's options panel when it is open.
  if (isFirstShow && document.activeElement === navInput) {
    const scrollTop = scrollY
    const navPanel = $('#np')

    // The bottom of the open options panel, relative to the viewport (0 when it is closed).
    const panelBottom =
      navSearch.classList.contains('on') && navPanel.offsetHeight
        ? navSearch.getBoundingClientRect().top + navPanel.offsetTop + navPanel.offsetHeight
        : 0

    // The scroll position that puts the results card 8 px below the nav bar, or the panel.
    const top =
      resultsCard.getBoundingClientRect().top +
      scrollTop -
      Math.max($('#nav>.w').getBoundingClientRect().bottom, panelBottom) -
      8

    // Only scroll up to it, never down.
    if (scrollTop > top) scrollTo({ top })
  }
}

/**
 * Shows one message in place of the results: no match, or an error. It goes on the same card as
 * the results.
 *
 * @param message the message, as HTML
 * @param detail a second paragraph, as HTML (e.g. the "Search the whole patch" button)
 * @param isError style the message as an error
 */
export function showEmptyMessage(message: string, detail = '', isError = false) {
  // Stop a draw in progress, and mark the drawing as done for the progress bar.
  state.job++
  state.drawn = 1
  resetObservers()
  newResultList(`rl ne${isError ? ' er' : ''}`).innerHTML =
    `<div class="no"><p>${message}</p>${detail && `<p>${detail}</p>`}</div>`
}

/**
 * Builds the Display menu's items the first time, and marks the ones currently chosen: how paths
 * read (VIEWS) and how many results to draw (RESULT_LIMITS).
 */
export function updateDisplayMenu() {
  const menuElement = $('#sv .popv') as HTMLElement | null
  if (!menuElement) return

  // The items are built once and afterwards only marked, so focus stays on the item you picked.
  // The arrow keys move between items (resultsCard.onkeydown in init.ts), so the items are left
  // out of the Tab order.
  if (!menuElement.firstChild) {
    /** One menu item: its data-* attribute, its label and an optional description under it. */
    const menuItem = (dataAttribute: string, label: string, description = '') =>
      `<button type="button" role="menuitemradio" tabindex="-1" ${dataAttribute}><span class="tx">${label}${description && `<small>${description}</small>`}</span></button>`

    menuElement.innerHTML =
      '<p id="svp" aria-hidden="true">Paths</p><div role="group" aria-labelledby="svp">' +
      menuItem('data-v="s"', VIEWS.s, 'Name first, its folder dimmed on the right') +
      menuItem('data-v="f"', VIEWS.f, 'The whole path, never cut off') +
      menuItem('data-v="g"', VIEWS.g, 'A heading per folder, its files below') +
      '</div><p id="svn" aria-hidden="true">Results</p><div role="group" aria-labelledby="svn">' +
      RESULT_LIMITS.map(limit =>
        menuItem(`data-n="${limit}"`, `Up to ${limit.toLocaleString()}`),
      ).join('') +
      '</div><p class="nt" id="svt">More than that? Use “Show all” above the results, each time.</p>'
  }

  for (const item of menuElement.querySelectorAll<HTMLElement>('[data-v],[data-n]')) {
    const isChosen = item.dataset.v
      ? item.dataset.v === state.view
      : +item.dataset.n! === state.limit
    item.classList.toggle('on', isChosen)
    item.setAttribute('aria-checked', isChosen)
  }
}

/**
 * Opens or closes the Display menu.
 *
 * @param open whether the menu should be open
 * @param focusChosen move focus onto the menu's chosen item (when it is opened with the keyboard)
 * @returns whether this call closed a menu that was open
 */
export function toggleDisplayMenu(open: boolean, focusChosen?: boolean) {
  const displayMenu = $('#sv') as HTMLElement | null
  if (!displayMenu) return false

  const wasOpen = displayMenu.classList.contains('on')
  displayMenu.classList.toggle('on', open)
  ;(displayMenu.firstChild as Element).setAttribute('aria-expanded', open)
  if (open && focusChosen) displayMenu.querySelector<HTMLElement>('.popv .on')?.focus()
  return wasOpen && !open
}
