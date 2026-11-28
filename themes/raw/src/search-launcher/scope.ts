// The search's scope, shown before the search loads: the search fields' placeholders ("Search in
// <folder>"), the nav field's with the folder in bold, and the scope and patch pills.
import { escapeHtml } from '../lib/icons.ts'
import { $ } from '../lib/dom.ts'
import type { SearchContext } from '../shared/search-context.ts'

/** Shows ctx's scope in the search fields and the pills, as search/controls.ts will. */
export function initScope(ctx: SearchContext) {
  // The pills under the hero search start out right, so nothing moves when the search wires them (search/init.ts).
  const where = ctx.dir ? ctx.dir.split('/').pop() : ctx.patch
  $<HTMLInputElement>('#q').placeholder = $<HTMLInputElement>('#nq').placeholder =
    `Search in ${where}`
  // The nav search shows its placeholder with the scope in bold, as the phone menu's Search row and
  // explore do. The field keeps its own (screen readers, :placeholder-shown), unpainted; .ph draws it
  // over the field and follows it whoever changes it (search/controls.ts narrows and widens the scope).
  {
    const n = $<HTMLInputElement>('#nq')
    const ph = $('#ms .ph')
    const put = () => {
      const m = /^(Search in )(.+)$/.exec(n.placeholder)
      ph.innerHTML = m ? `${m[1]}<b>${escapeHtml(m[2])}</b>` : escapeHtml(n.placeholder)
    }
    put()
    new MutationObserver(put).observe(n, { attributeFilter: ['placeholder'] })
  }
  // On home and at the top of a patch there is no folder to narrow to: "Current folder" would
  // search the whole patch, same as Global, so the scope pills are left out there.
  if (ctx.dir) $('.sc [data-s=l]').title = `${ctx.patch}/${ctx.dir}/ and its subfolders (Alt L)`
  else for (const g of document.querySelectorAll<HTMLElement>('.sc')) g.hidden = true
  if (!$(`.pt [data-p="${ctx.patch}"]`))
    $('.pt').insertAdjacentHTML(
      'beforeend',
      `<button type="button" data-p="${ctx.patch}">${ctx.patch}</button>`,
    )
  $(`.pt [data-p="${ctx.patch}"]`).classList.add('on')
}
