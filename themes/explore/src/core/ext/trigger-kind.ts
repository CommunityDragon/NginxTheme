// The kind of a row of virtual:cd-ext `triggers`: what starts its extension. The build writes it
// (tooling/extensions/manifests.ts), the host reads it (./host.ts); a number, so a row stays small
// in core, which is on every page.

/** what starts a row: page state (now, idle) or an interaction with its element (press, hover,
 *  focus) */
export const TriggerKind = { now: 0, idle: 1, press: 2, hover: 3, focus: 4 } as const;

/** added to a kind: the row only prefetches the extension's chunk */
export const PREFETCH_ONLY = 8;

/** a row's kind without its PREFETCH_ONLY flag */
export const triggerOf = (kind: number) => kind & 7;

/** press, hover or focus: the row waits for its element */
export const isInteraction = (kind: number) => (kind & 6) !== 0;
