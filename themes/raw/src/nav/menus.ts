// Nav menus (v5 navmenu): one panel under the nav grows from the button, then
// morphs between the menus, sliding the old one out and the new one in. A mouse
// opens them on hover; clicks, touch and the keyboard work as well.
import { $ } from '../lib/dom.ts'
import { navBar } from '../lib/context.ts'
import { phone } from './phone.ts'
import { menu, setShutMenus } from './phone-sheet.ts'

/** Sets up the dropdowns of the games, projects and links buttons. */
export function initMenus() {
  const btns = ['#gm', '#pj', '#lk'].map($)
  const pops = ['#gpop', '#ppop', '#lpop'].map($)
  const box = $('.nmp')
  const nm = $('.nm')
  const outs = new Map<HTMLElement, number>()
  let cur = -1
  let opened = 0
  let tOpen = 0
  let tShut = 0
  let tHide = 0
  const place = (i: number) => {
    const r = btns[i].getBoundingClientRect()
    const p = pops[i]
    const x = Math.max(8, Math.min(r.left, innerWidth - p.offsetWidth - 8))
    box.style.top = `${r.bottom + 8}px`
    box.style.left = `${x}px`
    nm.style.width = `${p.offsetWidth}px`
    nm.style.height = `${p.offsetHeight}px`
    nm.style.transformOrigin = `${r.left + r.width / 2 - x}px 0`
  }
  const open = (i: number) => {
    clearTimeout(tShut)
    clearTimeout(tHide)
    if (i === cur) return
    const p = pops[i]
    clearTimeout(outs.get(p))
    outs.delete(p)
    p.classList.remove('nmo')
    p.hidden = false
    if (cur < 0 || box.hidden || nm.classList.contains('nme')) {
      // first open: no slide, the panel scales in from the button
      for (const o of pops) if (o !== p) o.hidden = true
      box.hidden = false
      box.classList.add('ni')
      nm.classList.remove('nme')
      nm.classList.add('nms')
      p.classList.remove('nmi')
      place(i)
      void nm.offsetWidth
      box.classList.remove('ni')
      nm.classList.remove('nms')
    } else {
      const old = pops[cur]
      const fwd = i > cur
      p.style.setProperty('--nx', fwd ? '50%' : '-50%')
      old.style.setProperty('--nx', fwd ? '-50%' : '50%')
      p.classList.add('nmi')
      void nm.offsetWidth
      place(i)
      p.classList.remove('nmi')
      old.classList.add('nmo')
      outs.set(
        old,
        setTimeout(() => {
          outs.delete(old)
          old.classList.remove('nmo')
          if (pops[cur] !== old) old.hidden = true
        }, 350),
      )
      btns[cur].setAttribute('aria-expanded', 'false')
    }
    cur = i
    btns[i].setAttribute('aria-expanded', 'true')
  }
  const shut = (focus?: boolean) => {
    clearTimeout(tOpen)
    clearTimeout(tShut)
    if (cur < 0) return
    btns[cur].setAttribute('aria-expanded', 'false')
    if (focus) btns[cur].focus()
    cur = -1
    nm.classList.add('nme')
    tHide = setTimeout(() => {
      box.hidden = true
      nm.classList.remove('nme')
      for (const p of pops) p.hidden = true
    }, 150)
  }
  const later = () => {
    clearTimeout(tOpen)
    clearTimeout(tShut)
    tShut = setTimeout(shut, 50)
  }
  const links = () => (cur < 0 ? [] : [...pops[cur].querySelectorAll<HTMLElement>('a[href]')])
  btns.forEach((b, i) => {
    b.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'mouse' || phone.matches) return
      clearTimeout(tShut)
      clearTimeout(tOpen)
      if (cur >= 0) {
        if (cur !== i) opened = Date.now()
        open(i)
      } else
        tOpen = setTimeout(() => {
          opened = Date.now()
          open(i)
        }, 50)
    })
    b.addEventListener('pointerleave', e => e.pointerType === 'mouse' && later())
    // a click right after hover opened it keeps it open
    // On a phone the menu button opens the sheet; the game chip still opens its own dropdown, as on explore.
    b.onclick = e => {
      if (phone.matches && b === btns[1]) return (shut(), menu(undefined, !e.detail))
      if (phone.matches) menu(false)
      cur === i && Date.now() - opened > 400 ? shut() : open(i)
    }
    b.onkeydown = e => {
      const k = e.key
      if (phone.matches && b === btns[1]) return
      if (k === 'ArrowDown' || (k === 'Tab' && !e.shiftKey && cur === i)) {
        e.preventDefault()
        open(i)
        links()[0]?.focus()
      } else if (!phone.matches && (k === 'ArrowRight' || k === 'ArrowLeft')) {
        const vis = btns.filter(x => x.offsetParent)
        const n = vis[(vis.indexOf(b) + (k === 'ArrowRight' ? 1 : -1) + vis.length) % vis.length]
        if (!n) return
        e.preventDefault()
        n.focus()
        if (cur >= 0) open(btns.indexOf(n))
      }
    }
  })
  box.addEventListener('pointerenter', () => {
    clearTimeout(tShut)
    clearTimeout(tHide)
  })
  box.addEventListener('pointerleave', e => e.pointerType === 'mouse' && later())
  box.addEventListener('keydown', e => {
    const l = links()
    const j = l.indexOf(document.activeElement as HTMLElement)
    const k = e.key
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      e.preventDefault()
      const n = j + (k === 'ArrowDown' ? 1 : -1)
      n < 0 ? btns[cur]?.focus() : l[Math.min(n, l.length - 1)]?.focus()
    } else if (k === 'Tab') {
      if (e.shiftKey && j <= 0) {
        e.preventDefault()
        btns[cur]?.focus()
      } else if (!e.shiftKey && j === l.length - 1) {
        // on to whatever follows the button in the nav
        e.preventDefault()
        const b = btns[cur]
        const all = [...navBar.querySelectorAll<HTMLElement>('a[href],button,input')].filter(
          x => x.offsetParent && !box.contains(x),
        )
        shut()
        all[all.indexOf(b) + 1]?.focus()
      }
    }
  })
  box.addEventListener('click', e => (e.target as Element).closest('a') && shut())
  addEventListener('keydown', e => e.key === 'Escape' && cur >= 0 && shut(true))
  addEventListener(
    'pointerdown',
    e =>
      cur >= 0 &&
      !box.contains(e.target as Node) &&
      !btns.some(b => b.contains(e.target as Node)) &&
      shut(),
    { passive: true },
  )
  // a phone's toolbars coming and going resize the window too: only a new width moves the buttons
  let wide = innerWidth
  addEventListener('resize', () => innerWidth !== wide && ((wide = innerWidth), shut()), {
    passive: true,
  })
  setShutMenus(() => shut())
}
