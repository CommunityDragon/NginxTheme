// Where this page is, read once when the page code starts: its path and patch, and the two
// elements most of the page code works on.
import { $ } from './dom.ts'

export const path = location.pathname
export const segs = path.split('/').filter(Boolean)
export const patch = segs[0]
export const isPatch = (p: string) => /^(latest|pbe|\d+\.\d+)$/.test(p)
export const nav = $('#nav')
export const root = document.documentElement
