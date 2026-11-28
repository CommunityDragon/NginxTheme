// Turns the built index.html into the two files nginx's fancyindex wraps around its listing:
// everything before the slot becomes the header, everything after it the footer. The page's
// stylesheet and entry chunk are inlined, so a listing needs no request before first paint, and
// the only chunk left in the output is the one the entry import()s.
//
// Every assumption the inlining relies on is checked, and a build that breaks one fails.
import { basename } from 'node:path'
import type { Plugin, Rollup } from 'vite'
import { collapse, split } from './html.ts'

export interface NginxPagesOptions {
  /** where fancyindex writes the path and the table; it occurs once in the template */
  slot: string
  /** the header has to end with this, which fancyindex continues */
  headerEnd: string
  /** the footer has to start with this */
  footStart: string
  /** the build's base, which every theme file is served under */
  base: string
  /** og:image has to be an absolute URL, so it gets this origin */
  origin: string
  /** the chunk names of the entry that gets inlined and of the one chunk it import()s */
  inline: { entry: string; lazy: string }
  /** the reference the deploy checks for on the live server, so the build checks it too */
  mark: { file: string; re: RegExp }
  /** the built template, the header and the footer */
  files?: { template: string; header: string; footer: string }
}

// None of these may survive into a page: a template placeholder, a source or dev-server path, an
// unhashed asset, a comment, or a tag Vite adds that the inlining should have replaced.
const FORBIDDEN = [
  '{{',
  '/src/',
  '/@vite',
  '"/assets/',
  'url(/assets/',
  'data-inline',
  '<!--',
  'vite-ignore',
  'rel="modulepreload"',
  'type="module"',
  'rel="stylesheet"',
  '"./',
  "'./",
]

const once = (s: string, part: string) => s.split(part).length === 2
const literal = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const ascii = (s: string) => /^[\x20-\x7e\t\n\r]*$/.test(s)

export function nginxPages(o: NginxPagesOptions): Plugin {
  const files = o.files ?? { template: 'index.html', header: 'nginx-before.html', footer: 'nginx-after.html' }
  // `vite build --minify false` keeps helper names in the code; its output is for diffing only
  let unminified = false

  return {
    name: 'nginx-pages',
    apply: 'build',
    enforce: 'post',
    configResolved(config) {
      unminified = config.build.minify === false
    },
    // post: after Vite has written the template's tags and filled in the import() preload lists
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const fail: (message: string) => never = message => this.error(`nginx-pages: ${message}`)

        const template = bundle[files.template]
        if (template?.type !== 'asset') return fail(`no ${files.template} in the bundle`)
        delete bundle[files.template]

        // --- chunks: the entry, inlined, and the one chunk it loads with import() ---
        const chunks = Object.values(bundle).filter((c): c is Rollup.OutputChunk => c.type === 'chunk')
        const page = chunks.find(c => c.isEntry && c.name === o.inline.entry)
        const lazy = chunks.find(c => !c.isEntry && c.isDynamicEntry && c.name === o.inline.lazy)
        if (!page || !lazy || chunks.length !== 2)
          return fail(`expected the chunks ${o.inline.entry} and ${o.inline.lazy}, got ${chunks.map(c => c.fileName)}`)
        if (page.imports.length || lazy.imports.length)
          fail(`a shared chunk would load from the inlined page: ${[...page.imports, ...lazy.imports]}`)
        if (page.dynamicImports.join() !== lazy.fileName)
          fail(`${o.inline.entry} must import() only ${lazy.fileName}, not ${page.dynamicImports}`)
        if (lazy.viteMetadata?.importedCss.size) fail(`${o.inline.lazy} imports CSS; import it with ?inline`)
        const css = [...(page.viteMetadata?.importedCss ?? [])]
        if (css.length !== 1) fail(`expected one stylesheet for the page, got ${css.length}`)
        const style = bundle[css[0]]
        if (style?.type !== 'asset') return fail(`${css[0]} is not in the bundle`)

        // Inlined code runs with the listing's URL as its base, so the chunk Rollup imports by a
        // path relative to its own folder is imported by its absolute URL instead.
        let js = page.code.trim()
        const rel = JSON.stringify(`./${basename(lazy.fileName)}`)
        if (!once(js, rel)) fail(`${o.inline.entry} must name ${lazy.fileName} once, as ${rel}`)
        js = js.replace(rel, () => JSON.stringify(o.base + lazy.fileName))
        if (/\bimport\.meta\b/.test(js))
          fail(`${o.inline.entry} uses import.meta, which an inline classic script can't`)
        if (!unminified && /__vite/i.test(js)) fail(`${o.inline.entry} still holds a Vite marker or helper`)
        const top = this.parse(js).body.find(n => /^(Import|Export)/.test(n.type))
        if (top) fail(`${o.inline.entry} has a top-level ${top.type}`)
        // the inline <script> is classic, not a module: keep its top-level names out of the global
        // scope
        js = `(()=>{${js}})();`
        const cssText = String(style.source).trim()
        for (const [what, code, end] of [
          ['code', js, '</script'],
          ['CSS', cssText, '</style'],
        ])
          if (code.toLowerCase().includes(end) || !ascii(code)) fail(`the inlined ${what} contains ${end} or non-ASCII`)

        // --- the template ---
        let html = collapse(String(template.source))

        const og = [...html.matchAll(/<meta property="og:image" content="([^"]*)">/g)]
        if (og.length !== 1 || html.split('"og:image"').length !== 2) fail('expected exactly one og:image')
        const image = og[0][1]
        if (!image.startsWith(o.base) || !bundle[image.slice(o.base.length)])
          fail(`og:image ${image} is not a file of this build`)
        html = html.replace(og[0][0], () => og[0][0].replace(image, o.origin + image))

        const link = `<link rel="stylesheet" crossorigin href="${o.base}${css[0]}">`
        const entry = `<script type="module" crossorigin src="${o.base}${page.fileName}"></script>`
        if (!once(html, link)) fail(`expected Vite's stylesheet link once: ${link}`)
        if (!once(html, entry)) fail(`expected Vite's entry script once: ${entry}`)
        html = html.replace(link, '').replace(entry, '')

        // The CSS goes right after the first script, which has to be the inlined one in <head>
        // that sets the theme before anything is painted.
        const head = html.indexOf('</head>')
        const first = html.indexOf('<script')
        if (first < 0 || first > head || !html.startsWith('<script>', first))
          fail('the first tag in <head> that is a <script> must be an inline one (data-inline)')
        const firstEnd = html.indexOf('</script>', first) + '</script>'.length
        html = `${html.slice(0, firstEnd)}<style>${cssText}</style>${html.slice(firstEnd)}`
        if (!once(html, '</body>')) fail('expected one </body>')
        html = html.replace('</body>', () => `<script>${js}</script></body>`)
        delete bundle[page.fileName]
        delete bundle[css[0]]

        // --- the two halves ---
        const [before, after] = (() => {
          try {
            return split(html, o.slot)
          } catch (e) {
            return fail((e as Error).message)
          }
        })()
        if (!/^<!doctype html>/i.test(before)) fail(`${files.header} must start with <!doctype html>`)
        if (!before.endsWith(o.headerEnd))
          fail(`${files.header} must end with ${o.headerEnd}, which fancyindex continues`)
        if (!after.startsWith(o.footStart)) fail(`${files.footer} must start with ${o.footStart}`)
        if (!after.endsWith('</html>')) fail(`${files.footer} must end with </html>`)
        if (!before.slice(0, 1024).includes('<meta charset="utf-8">'))
          fail('<meta charset="utf-8"> must be in the first 1024 bytes')
        const at = (s: string) => before.indexOf(s)
        const order = [at('<script>'), at('<style>'), at('</style><script defer src='), at('</head>')]
        if (order.some((n, i) => n < 0 || (i && n <= order[i - 1])))
          fail('<head> must hold the inline script, then the <style>, then the deferred analytics script')

        const pages = { [files.header]: before, [files.footer]: after }
        for (const [name, text] of Object.entries(pages))
          for (const s of FORBIDDEN) if (text.includes(s)) fail(`${name} still contains ${s}`)
        if (!o.mark.re.test(pages[o.mark.file] ?? ''))
          fail(`${o.mark.file} must contain ${o.mark.re}, the deploy checks it`)

        // --- references: every file is used, and every file used is in the build ---
        const code = Object.values(bundle).filter(f => f.fileName.endsWith('.js'))
        for (const f of code) {
          const text = f.type === 'chunk' ? f.code : String(f.source)
          if (/["'`]\.\.?\//.test(text)) fail(`${f.fileName} has a relative URL; the pages only load absolute ones`)
        }
        const refs = new Set<string>()
        const ref = new RegExp(`${literal(o.base)}((?:[\\w-]+/)*[\\w.-]+)`, 'g')
        for (const text of [before, after, ...code.map(f => (f.type === 'chunk' ? f.code : String(f.source)))])
          for (const m of text.matchAll(ref)) refs.add(m[1])
        refs.delete('favicon.ico')
        for (const f of refs) if (!bundle[f]) fail(`${o.base}${f} is referenced but not in the build`)
        for (const f of Object.keys(bundle)) if (!refs.has(f)) fail(`${f} is in the build but nothing references it`)
        const icons = [...before.matchAll(/<link rel="icon" href="([^"]*)"/g)].map(m => m[1])
        if (icons.join() !== '/favicon.ico') fail(`the favicon must stay /favicon.ico, got ${icons}`)

        this.emitFile({ type: 'asset', fileName: files.header, source: before })
        this.emitFile({ type: 'asset', fileName: files.footer, source: after })
      },
    },
  }
}
