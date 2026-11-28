// Wiring the search to the page, once, when the search chunk loads.
//
// In order: the search's stylesheet; the two search fields and their option pills (the hero's,
// and the copy in the nav search's panel); the keyboard; the results card's buttons and the
// Display menu; and finally the search as it was, when coming back to this page from a result.
import { $ } from '../lib/dom.ts'
import { isTouchScreen } from './util.ts'
import {
  activeInput,
  bindElements,
  heroInput,
  navInput,
  navSearch,
  resultsCard,
  searchContext,
  searchKey,
  state,
} from './state.ts'
import { moveSlidingHighlights, setPatch, setRegex, setScope } from './controls.ts'
import { preloadPatch, scheduleSearch } from './worker-client.ts'
import { clearSearch } from './status.ts'
import { toggleDisplayMenu, updateDisplayMenu } from './results-head.ts'
import { drawResults } from './draw.ts'
import { adjacentRow } from './observe.ts'
import type { SearchContext } from '../shared/search-context.ts'
import css from './search.css?inline'

/**
 * Wires the search to the page.
 *
 * @param context what the page hands the search (search-launcher/context.ts)
 */
export function init(context: SearchContext) {
  bindElements(context)
  state.patch = context.patch
  // At the top of a patch, or outside one, there is no folder to search in.
  if (!context.dir) state.scope = 'g'

  const styleElement = document.createElement('style')
  styleElement.textContent = css
  document.head.append(styleElement)

  // Beside the progress bar along each field: the download or indexing progress, in words.
  for (const field of [heroInput, navInput])
    field.insertAdjacentHTML('afterend', '<span class="st" aria-hidden="true"></span>')

  // Thumbnails fade in once loaded (class "ld"), rather than popping in. load and error events
  // don't bubble, so they are caught on the way down (capture: true).
  for (const eventType of ['load', 'error'])
    resultsCard.addEventListener(
      eventType,
      (event: Event) =>
        (event.target as Element).matches?.('img.ic') &&
        (event.target as Element).classList.add('ld'),
      true,
    )

  // The nav search's panel (#np) gets a copy of the option pills under the hero search (#sw .so).
  const navPanel = $('#np')
  navPanel.append($('#sw .so').cloneNode(true))

  for (const optionsContainer of [$('#sw'), navPanel]) {
    optionsContainer.addEventListener('click', event => {
      const button = (event.target as Element).closest<HTMLElement>(
        'button[data-s],button[data-p],.rx',
      )
      if (!button) return

      if (button.dataset.s) setScope(button.dataset.s)
      else if (button.dataset.p) setPatch(button.dataset.p)
      else setRegex(!state.regex)

      // Put focus back in the field the options belong to. Not on a phone: there a tap leaves
      // the keyboard as it was (open while typing, closed while reading results).
      if (!isTouchScreen()) (optionsContainer === navPanel ? navInput : heroInput).focus()
    })
  }

  // Keep focus in the field while its option pills are used. A tap on a pill must not blur the
  // field first, or the options fold away under the finger before the tap lands.
  navPanel.onpointerdown = $('#sw .sf').onpointerdown = event =>
    (event.target as Element).closest('button') && event.preventDefault()

  // The nav panel's pill groups are only laid out once the nav search shows, so their sliding
  // highlights are placed then (and again once the web fonts have loaded and widths changed).
  navSearch.addEventListener('pointerenter', moveSlidingHighlights)
  navSearch.addEventListener('focusin', moveSlidingHighlights)
  document.fonts?.ready.then(moveSlidingHighlights)

  // The nav search's panel is open (class "on") while focus is anywhere inside the nav search.
  navSearch.addEventListener('focusin', () => navSearch.classList.add('on'))
  navSearch.addEventListener(
    'focusout',
    event =>
      navSearch.contains(event.relatedTarget as Node | null) || navSearch.classList.remove('on'),
  )
  if (navSearch.contains(document.activeElement)) navSearch.classList.add('on')

  for (const field of [heroInput, navInput]) {
    // The two fields always hold the same text: typing in one copies it to the other.
    field.oninput = () => {
      ;(field === heroInput ? navInput : heroInput).value = field.value
      scheduleSearch()
    }

    // Start loading the patch's file list as soon as a field is focused.
    field.addEventListener('focus', preloadPatch)

    field.onkeydown = event => {
      if (event.key === 'Enter') {
        // Search at once, without the typing pause.
        event.preventDefault()
        scheduleSearch(0)
        // On a phone, Enter (the keyboard's Search key) closes the keyboard so the results get
        // the screen.
        if (isTouchScreen()) field.blur()
      } else if (event.key === 'ArrowDown' && resultsCard.querySelector('.r')) {
        // Down arrow: into the results.
        event.preventDefault()
        resultsCard.querySelector<HTMLElement>('.r')!.focus()
      } else if (event.key === 'Escape') {
        // Escape clears the search; in an empty field it leaves the field.
        if (field.value) clearSearch()
        else field.blur()
      } else if (event.altKey && event.code === 'KeyR') {
        // Alt+R: regex on or off. event.code, since Alt changes the typed character on a Mac.
        event.preventDefault()
        setRegex(!state.regex)
      } else if (event.altKey && event.code === 'KeyL' && searchContext.dir) {
        // Alt+L: this folder or the whole patch (only inside a folder).
        event.preventDefault()
        setScope(state.scope === 'l' ? 'g' : 'l')
      }
    }
  }

  // The hero field's clear (X) button.
  $('#qx').onclick = () => {
    clearSearch()
    heroInput.focus()
  }

  // Keys inside the results card: the Display menu and moving between rows.
  resultsCard.onkeydown = event => {
    const focused = document.activeElement
    const openMenu = focused?.closest('#sv .popv')

    if (event.key === 'Escape') {
      // Escape closes the Display menu and puts focus back on its button. With the menu closed,
      // it clears the search and goes back to the field.
      if (toggleDisplayMenu(false)) return $('#sv>.tb').focus()
      clearSearch()
      activeInput().focus()
    } else if (openMenu && /^(ArrowDown|ArrowUp|Home|End)$/.test(event.key)) {
      // In the menu: the arrow keys move between items (wrapping around), Home and End jump to
      // the first and last.
      event.preventDefault()
      const menuItems = [...openMenu.querySelectorAll('button')]
      const focusedIndex = menuItems.indexOf(focused as HTMLButtonElement)
      menuItems[
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? menuItems.length - 1
            : (focusedIndex + (event.key === 'ArrowDown' ? 1 : menuItems.length - 1)) %
              menuItems.length
      ].focus()
    } else if (openMenu && event.key === 'Tab') {
      // Tab leaves the menu, closing it: Shift+Tab back to the Display button, Tab on to the
      // close button next to it.
      event.preventDefault()
      toggleDisplayMenu(false)
      ;(event.shiftKey ? $('#sv>.tb') : $('#sr .sx')).focus()
    } else if (
      focused?.matches('#sv>.tb') &&
      (event.key === 'ArrowDown' || event.key === 'ArrowUp')
    ) {
      // An arrow key on the Display button opens the menu, with focus on the chosen item.
      event.preventDefault()
      toggleDisplayMenu(true, true)
    } else if (
      focused?.classList.contains('r') &&
      (event.key === 'ArrowDown' || event.key === 'ArrowUp')
    ) {
      // Up and down move between result rows. Up from the first row goes back to the field.
      event.preventDefault()
      const nextRow = adjacentRow(focused, event.key === 'ArrowDown')
      nextRow ? nextRow.focus() : event.key === 'ArrowUp' && activeInput().focus()
    }
  }

  // Clicks on the results card's buttons. event.detail is the click count, which is 0 when the
  // button was pressed with the keyboard.
  resultsCard.onclick = event => {
    const button = (event.target as Element).closest('button')
    if (!button) return

    if (button.matches('.sx')) {
      // "Back to folder": clear the search. Focus goes to the field, except on a phone, where
      // that would raise the keyboard.
      clearSearch()
      if (!isTouchScreen()) activeInput().focus()
    } else if (button.matches('.gl,.sa')) {
      // "Search the whole patch" (.gl) and "Show all" (.sa). Both buttons disappear when the
      // answer they ask for arrives; when pressed with the keyboard, showAnswer() then moves
      // focus on.
      state.refocus = !event.detail
      if (button.matches('.gl')) return setScope('g')
      state.all = searchKey()
      scheduleSearch(0)
    } else if (button.matches('#sv>.tb')) {
      // The Display button. From the keyboard, focus goes into the menu.
      toggleDisplayMenu(!(button.parentNode as Element).classList.contains('on'), !event.detail)
    } else if (button.dataset.v) {
      // A path view in the Display menu: remember it and redraw the results.
      state.view = button.dataset.v
      try {
        localStorage.sv = state.view
      } catch {}
      updateDisplayMenu()
      if (state.res) drawResults()
    } else if (button.dataset.n) {
      // A result limit in the Display menu: remember it and search again.
      state.limit = +button.dataset.n
      try {
        localStorage.sn = state.limit
      } catch {}
      updateDisplayMenu()
      scheduleSearch(0)
    }
  }

  // A press anywhere outside the Display menu closes it.
  addEventListener(
    'pointerdown',
    event => (event.target as Element).closest?.('#sv') || toggleDisplayMenu(false),
  )

  // The menu was opened with the mouse and then tabbed away from: it closes as focus leaves it.
  resultsCard.addEventListener(
    'focusout',
    event =>
      event.relatedTarget &&
      !(event.relatedTarget as Element).closest('#sv') &&
      toggleDisplayMenu(false),
  )

  // Back from a result: restore the search from the history entry (see scheduleSearch()).
  const savedSearch = history.state
  if (savedSearch?.q) {
    heroInput.value = navInput.value = savedSearch.q
    if (savedSearch.p) setPatch(savedSearch.p, false)
    state.scope = savedSearch.s || state.scope
    state.regex = !!savedSearch.rx
  }
  setScope(state.scope, false)
  setRegex(state.regex, false)

  // Search for what is in the field, or start loading the file list if a field already has focus.
  if (heroInput.value.trim()) scheduleSearch(0)
  else if (document.activeElement === heroInput || document.activeElement === navInput)
    preloadPatch()
}
