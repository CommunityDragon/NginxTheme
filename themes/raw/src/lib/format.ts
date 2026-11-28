// Sizes and times as nginx lists them, and as the page shows them.
import { plural } from './text.ts'

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const UNIT: Record<string, number> = {
  B: 1,
  KiB: 1024,
  MiB: 1024 ** 2,
  GiB: 1024 ** 3,
  TiB: 1024 ** 4,
}
/** "25.9 KiB", as nginx lists a size -> bytes (0 when it is not a size) */
export const bytes = (s: string) => {
  const [n, u] = s.split(' ')
  return (n as unknown as number) * (UNIT[u] || 0) || 0 // the number string coerces
}
/** bytes -> "25.9 KiB": binary units, as nginx lists them and explore shows them */
export const human = (n: number) => {
  const u = ['B', 'KiB', 'MiB', 'GiB', 'TiB']
  let i = 0
  while (n >= 1024 && i < 4) (n /= 1024), i++
  return i ? `${n.toFixed(1)} ${u[i]}` : `${n} B`
}
/** when the page code started (epoch ms): relative times count from it */
const now = Date.now()
const thisYear = new Date().getUTCFullYear()
/** "2026-Jun-06 04:10" (UTC) -> epoch ms */
export function stamp(t: string) {
  return Date.UTC(
    +t.slice(0, 4),
    MON.indexOf(t.slice(5, 8)),
    +t.slice(9, 11),
    +t.slice(12, 14),
    +t.slice(15, 17),
  )
}
/** "2026-Jun-06 04:10" (UTC) -> "3 hours ago" / "6 Jun" / "6 Jun 2024" */
export function when(t: string) {
  return rel(stamp(t))
}
/** epoch ms -> "3 hours ago" / "6 Jun" / "6 Jun 2024" */
export function rel(ms: number) {
  const ago = (now - ms) / 6e4
  if (ago >= 0 && ago < 60) return ago < 1 ? 'just now' : `${Math.floor(ago)} min ago`
  if (ago >= 0 && ago < 1440) return plural(Math.floor(ago / 60), 'hour') + ' ago'
  if (ago >= 0 && ago < 10080) return plural(Math.floor(ago / 1440), 'day') + ' ago'
  const d = new Date(ms)
  const y = d.getUTCFullYear()
  return `${d.getUTCDate()} ${MON[d.getUTCMonth()]}${y === thisYear ? '' : ` ${y}`}`
}
