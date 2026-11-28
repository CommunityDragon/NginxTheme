// Search metadata, and the theme-color meta.
// nginx sends one <head> for every folder (the site-wide title, description and link
// preview, all an unfurler sees: none run JS). Search engines render, so each folder gets
// its own title, description, canonical URL, robots and breadcrumb trail here.
import { safeDecode } from '../lib/text.ts'
import { isPatchName, pagePatch, pagePath, rootElement, pathSegments } from '../lib/context.ts'

/**
 * Below the root, sets the folder's title and description (count: the rows in this folder, from
 * initListing). Everywhere, the canonical URL and the structured data: the trail back to the root,
 * or at the root the site. Inside a numbered patch's subfolders, robots noindex. Also keeps the
 * theme-color meta in step with the theme.
 */
export function initSeo(count: number) {
  const O = 'https://raw.communitydragon.org'
  const SITE = 'CommunityDragon RAW'
  const head = document.head
  const tag = <K extends keyof HTMLElementTagNameMap>(
    t: K,
    sel: string,
    set: (e: HTMLElementTagNameMap[K]) => void,
  ) => {
    let e = head.querySelector<HTMLElementTagNameMap[K]>(sel)
    if (!e) e = head.appendChild(document.createElement(t))
    set(e)
  }
  const meta = (k: string, v: string) =>
    tag('meta', `meta[name=${k}]`, m => ((m.name = k), (m.content = v)))
  // browser chrome follows the in-page theme, which can differ from the system one
  const tc = () => {
    for (const m of head.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]'))
      m.content = rootElement.classList.contains('dark') ? '#000' : '#f3f3f3'
  }
  tc()
  new MutationObserver(tc).observe(rootElement, { attributeFilter: ['class'] })

  const names = pathSegments.map(safeDecode)
  const ch = isPatchName(pagePatch) ? pagePatch : ''
  const chan = ch === 'pbe' ? 'PBE' : ch === 'latest' ? 'latest' : ch && `patch ${ch}`
  const sub = names.slice(ch ? 1 : 0)
  if (pathSegments.length) {
    // Titles name the page, not the path: "ahri - RAW - CommunityDragon". The folder path is in
    // the description and the breadcrumbs. latest is the default channel, so only PBE and past
    // patches are marked: "ahri (PBE)", "ahri (14.10)".
    const FILES = 'unpacked from the game client, converted to open formats and linkable.'
    const n = count ? `${count.toLocaleString('en')} files and folders, ` : ''
    const label = ch === 'pbe' ? 'PBE' : ch
    const tag = ch && ch !== 'latest' ? ` (${label})` : ''
    if (ch && !sub.length) {
      document.title = `${label} - RAW - CommunityDragon`
      meta('description', `Every file in League of Legends (${chan}): ${n}${FILES}`)
    } else {
      document.title = `${sub[sub.length - 1]}${tag} - RAW - CommunityDragon`
      meta(
        'description',
        `${sub.join('/')}/ in League of Legends${ch ? ` (${chan})` : ''}: ${n}${FILES}`,
      )
    }
  }
  // one URL per folder: the sort links (?C=N&O=A) are display state
  tag('link', 'link[rel=canonical]', l => ((l.rel = 'canonical'), (l.href = O + pagePath)))
  // inside numbered patches every folder repeats latest's tree: crawl them, index latest/pbe
  if (/^\d/.test(ch) && sub.length) meta('robots', 'noindex,follow')
  // the site at the root, the trail back to it everywhere else
  let p = '/'
  const items = [
    { name: SITE, item: `${O}/` },
    ...pathSegments.map((s, i) => ({
      name: !i && ch ? `LoL ${chan}` : names[i],
      item: O + (p += `${s}/`),
    })),
  ]
  const ld = document.createElement('script')
  ld.type = 'application/ld+json'
  ld.text = JSON.stringify(
    pathSegments.length
      ? {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, ...x })),
        }
      : {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: SITE,
          alternateName: 'CDragon RAW',
          url: `${O}/`,
          publisher: {
            '@type': 'Organization',
            name: 'CommunityDragon',
            url: 'https://explore.communitydragon.org/',
          },
        },
  )
  head.append(ld)
}
