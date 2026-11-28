// Home: latest/pbe as cards, this season's patches as tiles, earlier seasons as a timeline below
// (other folders, e.g. hashes, aren't shown). Without JS it stays the full table.
import { escapeHtml } from '../lib/icons.ts'
import { $ } from '../lib/dom.ts'
import { pathSegments } from '../lib/context.ts'
import { timeAgo } from '../lib/format.ts'
import { sortPatches } from '../lib/patches.ts'
import { short, versionOf } from '../version/version-of.ts'
import { q } from './headers.ts'
import { names, tb } from './read.ts'
import { L } from './state.ts'
import type { Row } from './types.ts'

/** On the home page, keeps this season's tiles and adds the cards and the timeline; h1: the crumbs', retitled. */
export function initHome(h1: HTMLElement) {
  if (pathSegments.length) return
  const href = (r: Row) => r.cells[0].firstChild.getAttribute('href')!
  const by = new Map<string, Row>(L.rows.map(r => [href(r).replace(/\/$/, ''), r]))
  const nums = sortPatches([...by.keys()].filter(p => /^\d+\.\d+$/.test(p)))
  const major = parseInt(nums[0])
  const inSeason = (p: string) => parseInt(p) === major && /^\d+\.\d+$/.test(p)
  const cur = q.has('C')
    ? L.rows.filter(r => inSeason(href(r).replace(/\/$/, '')))
    : nums.filter(inSeason).map(p => by.get(p)!)
  for (const r of L.rows) if (!cur.includes(r)) r.remove()
  tb.append(...cur)
  by.get(nums[0])?.classList.add('nw')
  L.rows = cur
  names.length = 0
  for (const r of L.rows) names.push(r.cells[0].firstChild.textContent.toLowerCase())
  L.table.classList.add('tiles')
  h1.innerHTML = `<span class="sg">${major + 2010}</span><small>Season ${major}</small>`

  const arrow = '<svg viewBox="0 0 24 24"><path d="M7 17 17 7M8 7h9v9"/></svg>'
  const ch = document.createElement('div')
  ch.id = 'ch'
  ch.innerHTML = ['latest', 'pbe']
    .filter(p => by.has(p))
    .map(
      p =>
        `<a class="cc${p === 'pbe' ? ' pbe' : ''}" href="/${p}/"><span class="cn"><i class="dot${p === 'pbe' ? ' pbe' : ''}"></i><b>${p === 'latest' ? 'Live' : 'PBE'}</b><span>${p}</span>${arrow}</span><span class="cv">&nbsp;</span><span class="cm">&nbsp;</span></a>`,
    )
    .join('')
  $('#card').before(ch)
  for (const a of ch.children as HTMLCollectionOf<HTMLAnchorElement>) {
    versionOf(a.pathname.slice(1, -1)).then(m => {
      if (!m) return
      const [, v, build, branch] =
        /^(\d+\.\d+)\.(\d+)\+branch\.([^.+]+)/.exec(m.v) || ([undefined, short(m.v)] as string[])
      a.children[1].innerHTML = `${escapeHtml(v)}${build ? `<small>.${build}</small>` : ''}`
      a.children[2].innerHTML =
        [m.t && `Updated ${timeAgo(m.t)}`, branch && `<code>${escapeHtml(branch)}</code>`]
          .filter(Boolean)
          .join(' · ') || '&nbsp;'
    })
  }

  const seasons = new Map<number, string[]>()
  for (const p of nums)
    if (parseInt(p) !== major) seasons.set(parseInt(p), [...(seasons.get(parseInt(p)) || []), p])
  const chev = '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>'
  const old = document.createElement('section')
  old.id = 'old'
  old.innerHTML =
    '<h3>Earlier seasons</h3><ol class="tl">' +
    [...seasons]
      .map(
        ([m, l]) =>
          `<li><details><summary><b>${m + 2010}</b><span class="sn">Season ${m}</span><span class="rg">${l.at(-1)} – ${l[0]}</span><span class="nn">${l.length} patches</span>${chev}</summary><div class="cg">${l.map((p, i) => `<a href="${p}/" style="--i:${i}">${p}</a>`).join('')}</div></details></li>`,
      )
      .join('') +
    '</ol>'
  $('#card').after(old)
}
