// The search dialog's fixed values: how results are drawn (in slices of time, and in blocks of
// rows), the Display menu's choices and the icons of its buttons.

export const BLOCK = 100 // rows per content-visibility block
export const SET = 20 // blocks per outer block, so the browser only tracks a few hundred boxes
export const SLICE = 12 // ms of drawing per task
export const DWELL = 150 // ms a row scrolled to stays on screen before it gets its icon and highlights
export const VIEWS = { s: 'Name and folder', f: 'Full path', g: 'Grouped by folder' }
export const LIMITS = [1000, 10000, 50000]
/** v if ok(v), else d: a stored choice, checked against the ones above. */
export const pick = <T>(v: T, ok: (v: T) => boolean, d: T) => (ok(v) ? v : d)

export const SLIDERS =
  '<svg viewBox="0 0 24 24"><path d="M4 6h9m4 0h3M4 12h3m4 0h9M4 18h11m4 0h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/></svg>'
export const X = '<svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>'
