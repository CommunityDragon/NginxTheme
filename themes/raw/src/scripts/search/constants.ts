// Fixed values for the search dialog.
//
// draw.ts uses the block sizes and the time slice to put results into the page. observe.ts uses the
// dwell time to decide when a row gets its icon. results-head.ts builds the Display menu from the
// view and limit choices, and draws its buttons with the two SVG icons.

/**
 * Rows per block. Each block is a div with content-visibility, so off-screen blocks skip layout.
 */
export const ROWS_PER_BLOCK = 100

/**
 * Blocks per block set (the outer div). Grouping blocks keeps the number of boxes the browser has
 * to track down to a few hundred, even for hundreds of thousands of results.
 */
export const BLOCKS_PER_SET = 20

/** How long, in ms, one task may spend drawing results before it yields to the browser. */
export const DRAW_SLICE_MS = 12

/**
 * How long, in ms, a row must stay on screen before it gets its icon and match highlights, so
 * rows that only scroll past cost nothing.
 */
export const DWELL_MS = 150

/** The Display menu's path views and their labels, keyed by the name stored in localStorage.sv. */
export const PATH_VIEWS = {
  name: 'Name and folder',
  full: 'Full path',
  grouped: 'Grouped by folder',
}

/** A path view: a key of PATH_VIEWS. */
export type PathView = keyof typeof PATH_VIEWS

/** The Display menu's result limits (how many results are drawn), stored in localStorage.sn. */
export const RESULT_LIMITS = [1000, 10000, 50000]

/**
 * Returns `value` if it passes `isValid`, otherwise `fallback`. Used to check a choice read back
 * from localStorage against the choices above.
 */
export const pickValid = <Value>(
  value: Value,
  isValid: (value: Value) => boolean,
  fallback: Value,
) => (isValid(value) ? value : fallback)

/** The icon on the Display button: three sliders. */
export const SLIDERS_ICON =
  '<svg viewBox="0 0 24 24">' +
  '<path d="M4 6h9m4 0h3M4 12h3m4 0h9M4 18h11m4 0h1"/>' +
  '<circle cx="15" cy="6" r="2"/>' +
  '<circle cx="9" cy="12" r="2"/>' +
  '<circle cx="17" cy="18" r="2"/>' +
  '</svg>'

/** The icon on the close ("Back to folder") button: an X. */
export const CLOSE_ICON = '<svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>'
