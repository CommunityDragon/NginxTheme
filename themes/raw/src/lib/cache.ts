// JSON values kept in localStorage with the time they were stored. Storage can be full, blocked
// or broken, so every access is guarded: a read gives undefined, a write does nothing.

export const HOUR = 36e5
/** The value stored under k, if it was stored less than ttl ms ago. */
export const cached = (k: string, ttl: number) => {
  try {
    const v = JSON.parse(localStorage[k])
    return Date.now() - v.t < ttl ? v.d : undefined
  } catch {}
}
/** Store d under k, with the time. */
export const cache = (k: string, d: unknown) => {
  try {
    localStorage[k] = JSON.stringify({ t: Date.now(), d })
  } catch {}
}
