// The crumbs (breadcrumbs) in the card's heading: "/latest/game/assets/" becomes
// [• latest 16.23 v] › game › assets. They always stay on one line: when the path does not fit,
// the folders fold into a "…" menu from the left (the parent goes last), and a current folder too
// long for what is left ends in an ellipsis (its full name is in its title).
// Called by main.ts first of all; it hands the heading and refit to the listing and the version
// code.
import { escapeHtml } from '../lib/html.ts'
import { $ } from '../lib/dom.ts'
import { safeDecode } from '../lib/text.ts'
import { readCache } from '../lib/cache.ts'
import { pathSegments } from '../lib/context.ts'
import { isPatchName } from '../lib/patches.ts'

/** The down chevron, in the patch crumb and the menu button. */
const CHEVRON_DOWN_ICON = '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>'

/** The right-pointing separator between two crumbs. */
const SEPARATOR_ICON =
  '<svg class="crumbs-separator" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>'

/**
 * Writes the crumbs into the card's heading (h1) and keeps them to one line.
 *
 * @returns `h1`, the heading, and `refit`, which fits the crumbs again on the next frame.
 *   `refit(true)` does so even when the width is unchanged, for when the text in them changed.
 */
export function initCrumbs() {
  // On the root, the heading is just "All patches"; elsewhere one crumb is added per folder.
  let crumbsHtml = pathSegments.length
    ? ''
    : '<span class="crumbs-segment crumbs-current">All patches</span>'
  pathSegments.forEach((segment, index) => {
    const href = `/${pathSegments.slice(0, index + 1).join('/')}/`
    const folderName = escapeHtml(safeDecode(segment))

    if (index === 0 && isPatchName(segment)) {
      // The patch crumb: a link with a dot (a different one for "latest" and for "pbe") and the
      // version, plus a select (#version-menu-select, see version/patch-switcher.ts) to switch
      // patch.
      const dot =
        segment === 'latest'
          ? '<span class="channel-dot"></span>'
          : segment === 'pbe'
            ? '<span class="channel-dot is-pbe"></span>'
            : ''

      // The version that an alias points at (version/alias-pill.ts fills in the current one):
      // the last one known (of any age) shows from the start. If none is known, room is kept
      // for it (the class "is-version-pending"), so the crumbs do not move when it comes in.
      const alias = segment === 'latest' || segment === 'pbe'
      const lastKnownVersion = alias && readCache(`m:${segment}`, Infinity)?.v
      const versionPill = lastKnownVersion
        ? `<i id="version-menu-version">${escapeHtml(lastKnownVersion.split('.').slice(0, 2).join('.'))}</i>`
        : `<i id="version-menu-version"${alias ? ' class="is-version-pending">00.00' : '>'}</i>`
      crumbsHtml += `<span class="version-menu"><a href="${href}">${dot}${escapeHtml(segment)}${versionPill}</a><span class="version-menu-chevron">${CHEVRON_DOWN_ICON}<select id="version-menu-select" aria-label="Switch patch"><option>${escapeHtml(segment)}</option></select></span></span>`
    } else if (index === 0) crumbsHtml += '<a class="crumbs-segment" href="/">RAW</a>'

    // The "…" menu for the folders that do not fit, placed after the first crumb. It starts hidden;
    // fitCrumbs shows it when needed. (Its last child is the popup, filled in by fitCrumbs.)
    if (!index && pathSegments.length > 1)
      crumbsHtml += `<span id="crumbs-fold-menu" hidden>${SEPARATOR_ICON}<button class="crumbs-segment" type="button" aria-label="Show hidden folders" aria-expanded="false">…</button><span class="dropdown" role="menu"></span></span>`

    // The patch crumb above already covers the first folder.
    if (index === 0 && isPatchName(segment)) return

    // The last crumb is the current folder; the ones before it are links (class "crumbs-foldable")
    // that can fold into the menu.
    crumbsHtml +=
      index === pathSegments.length - 1
        ? `<span class="crumbs-current-group">${SEPARATOR_ICON}<span class="crumbs-segment crumbs-current" title="${folderName}">${folderName}</span></span>`
        : `<span class="crumbs-foldable">${SEPARATOR_ICON}<a class="crumbs-segment" href="${href}" title="${folderName}">${folderName}</a></span>`
  })

  const h1 = $('#listing-card h1')
  h1.innerHTML = crumbsHtml
  const foldMenu = $('#crumbs-fold-menu') as HTMLElement | null
  const currentFolder = h1.querySelector('.crumbs-current')
  let fittedWidth = -1

  /**
   * Folds as many folders into the "…" menu as it takes for the crumbs to fit on one line. Does
   * nothing on a path with a single folder (there is no menu then).
   */
  const fitCrumbs = (force?: boolean) => {
    if (!foldMenu) return
    // The same width with the same text fits the same: nothing to undo and redo.
    if (h1.clientWidth === fittedWidth && force !== true) return
    fittedWidth = h1.clientWidth

    // Start from everything showing, and the menu hidden.
    const folders = h1.querySelectorAll<HTMLElement>('.crumbs-foldable')
    folders.forEach(folder => (folder.hidden = false))
    foldMenu.hidden = true
    // while measuring, the current folder must not shrink (styles/listing/head.css: h1.is-measuring
    // .crumbs-current-group)
    h1.classList.add('is-measuring')

    // If the line overflows (by more than 1 px), show the menu and fold folders away from the
    // left until it fits; hiddenCount is how many are folded.
    let hiddenCount = 0
    if (h1.scrollWidth > h1.clientWidth + 1) {
      foldMenu.hidden = false
      while (hiddenCount < folders.length && h1.scrollWidth > h1.clientWidth + 1)
        folders[hiddenCount++].hidden = true
    }
    h1.classList.remove('is-measuring')

    // The menu lists the folded folders, each indented one step (--indent-step) more than the one
    // before it (--depth). The step is tighter when there are many.
    ;(foldMenu.lastChild as HTMLElement).style.setProperty(
      '--indent-step',
      hiddenCount > 5 ? '10px' : '16px',
    )
    ;(foldMenu.lastChild as Element).innerHTML =
      [...folders]
        .slice(0, hiddenCount)
        .map(
          (folder, depth) =>
            `<a role="menuitem" href="${(folder.lastChild as Element).getAttribute('href')}" style="--depth:${depth}"><i class="file-icon file-icon-folder"></i><span>${(folder.lastChild as Element).innerHTML}</span></a>`,
        )
        .join('') +
      // Touch has no title tooltip, so a current folder that is cut off is spelled out at the end
      // of the menu.
      (currentFolder && currentFolder.scrollWidth > currentFolder.clientWidth
        ? `<span class="menu-item-static" style="--depth:${hiddenCount}"><i class="file-icon file-icon-folder"></i><span>${currentFolder.innerHTML}</span></span>`
        : '')
    closeMenu()
  }

  /** Closes the "…" menu. */
  const closeMenu = () =>
    foldMenu &&
    (foldMenu.classList.remove('is-open'),
    foldMenu.children[1].setAttribute('aria-expanded', 'false'))

  // fitCrumbs measures, so it waits for the next frame. Called right away it would lay out the
  // whole page (the table is not enhanced yet), only for the table code, which runs after
  // initCrumbs(), to undo that.
  let pendingFrame = 0
  let forcePending = false
  const refit = (force?: boolean) => {
    // a forced refit stays forced even if a plain one is requested before the frame comes
    forcePending ||= force === true
    cancelAnimationFrame(pendingFrame)
    pendingFrame = requestAnimationFrame(() => {
      const forceNow = forcePending
      forcePending = false
      fitCrumbs(forceNow)
    })
  }

  if (foldMenu) {
    const menuButton = foldMenu.children[1] as HTMLElement
    const menuPopup = foldMenu.lastChild as HTMLElement

    menuButton.onclick = () => {
      if (foldMenu.classList.contains('is-open')) return closeMenu()
      foldMenu.classList.add('is-open')
      menuButton.setAttribute('aria-expanded', 'true')
      // Place the popup under the "…", kept inside the column.
      menuPopup.style.left = `${Math.max(0, Math.min(menuButton.offsetLeft - 6, h1.clientWidth - menuPopup.offsetWidth))}px`
    }

    // Close the menu on a press outside it, and on Escape (with the focus back on the button).
    addEventListener('pointerdown', event => foldMenu.contains(event.target as Node) || closeMenu())
    addEventListener(
      'keydown',
      event =>
        event.key === 'Escape' &&
        foldMenu.classList.contains('is-open') &&
        (closeMenu(), menuButton.focus()),
    )

    // Fit again whenever the heading changes size, and once the fonts have loaded (they change
    // the text's width even if the heading's size does not).
    new ResizeObserver(() => refit()).observe(h1)
    if (document.fonts?.status === 'loading') document.fonts.ready.then(() => refit(true))
  }

  refit()
  return { h1, refit }
}
