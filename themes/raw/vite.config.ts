// Builds dist/, the contents of raw's /.theme/ folder:
//   nginx-before.html, nginx-after.html  fancyindex header/footer: head.js, style.css and page.js inlined
//   r/search.<hash>.js                   the search dialog, import()ed by page.js on first use
//   r/worker.<hash>.js                   its worker (classic, IIFE)
//   r/<name>.<hash>.<ext>                every file from assets/ the CSS or the HTML references
// Every file under r/ has its content hash in its name, so it can be cached forever.
//
// In src/, refer to a file in assets/ by the URL it is deployed under, /.theme/r/<name> (CSS url()
// and the two HTML files alike); the build swaps in the hashed name.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin, type Rollup, transformWithEsbuild } from 'vite'

const BASE = '/.theme/'
const target = ['chrome100', 'firefox100', 'safari15']
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url))
const SEARCH = at('src/search.js')
// marks the modules search.js imports, so they get their own copy in the search chunk (below)
const OWN = '?search'
const files = { asset: '[name].[hash][extname]', chunk: '[name].[hash].js' }
const r = (f: string) => `r/${f}`

function theme(): Plugin {
  return {
    name: 'raw-theme',
    enforce: 'pre',

    // Vite wraps import() in a helper that preloads the chunk's CSS and shared chunks. search.js
    // has neither (generateBundle checks), so the helper only has to call the import.
    load: id => (id === '\0vite/preload-helper.js' ? 'export const __vitePreload = f => f()' : null),

    // page.js is inlined, so the search chunk can't import anything from it. A module both import
    // (icons.js) is resolved a second time under another id for search.js, which bundles its own
    // copy, as each file did when they were built separately.
    async resolveId(source, importer, options) {
      if (!importer || source.includes('?') || (importer !== SEARCH && !importer.endsWith(OWN))) return null
      const res = await this.resolve(source, importer, { ...options, skipSelf: true })
      return res && !res.external && !res.id.includes('?') && !res.id.startsWith('\0') ? res.id + OWN : res
    },

    buildStart() {
      for (const f of ['src/head.js', 'src/nginx-before.html', 'src/nginx-after.html']) this.addWatchFile(at(f))
      for (const f of readdirSync(at('assets/'))) this.addWatchFile(at(`assets/${f}`))
    },

    // post: after Vite's own generateBundle has filled in the preload markers of import()
    generateBundle: { order: 'post', handler: inline },
  }
}

async function inline(this: Rollup.PluginContext, _o: Rollup.NormalizedOutputOptions, bundle: Rollup.OutputBundle) {
  const chunks = Object.values(bundle).filter((c): c is Rollup.OutputChunk => c.type === 'chunk')
  const page = chunks.find(c => c.isEntry && c.name === 'page')
  const search = chunks.find(c => c.facadeModuleId === SEARCH)
  if (!page || !search || chunks.length !== 2)
    return this.error(`expected two chunks, page and search; got ${chunks.map(c => c.fileName).join(', ')}`)
  if (page.imports.length || search.imports.length)
    this.error(`a shared chunk would load from the inlined page: ${[...page.imports, ...search.imports].join(', ')}`)
  if (search.viteMetadata!.importedCss.size) this.error('search.js imports CSS; import it with ?inline')
  const css = [...page.viteMetadata!.importedCss]
  if (css.length !== 1) this.error(`expected one stylesheet, got ${css.length}`)

  // Inlined code runs with the listing's URL as its base, so the chunk Rollup imports by a
  // path relative to r/ is imported by its absolute URL instead.
  let js = page.code.trim()
  const rel = `"./${search.fileName.slice(2)}"`
  if (js.split(rel).length !== 2 || page.dynamicImports.join() !== search.fileName)
    this.error(`page.js must import() ${search.fileName} once, as ${rel}`)
  js = js.replace(rel, () => JSON.stringify(BASE + search.fileName))
  if (/\bimport\.meta\b/.test(js)) this.error('page.js uses import.meta, which an inline classic script cannot')
  if (/__vite/i.test(js)) this.error('page.js still holds a Vite marker or helper')
  // the inline <script> is classic, not a module: keep its top-level names out of the global scope
  js = `(()=>{${js}})();`

  // Classic and synchronous: it has to run before first paint.
  const head = (
    await transformWithEsbuild(readFileSync(at('src/head.js'), 'utf8'), 'head.js', {
      minify: true,
      format: 'iife',
      target,
      legalComments: 'none',
      charset: 'ascii',
    })
  ).code.trim()

  // /.theme/r/<name> in the HTML -> the hashed file. A file the CSS references too was already
  // emitted with the same content, and Rollup hands back that same name.
  const emitted = new Map<string, string>()
  const asset = (f: string, name: string) => {
    if (!emitted.has(name)) {
      const file = at(`assets/${name}`)
      if (!existsSync(file)) this.error(`${f}: /.theme/r/${name} is not in assets/`)
      const ref = this.emitFile({ type: 'asset', name, originalFileName: `assets/${name}`, source: readFileSync(file) })
      emitted.set(name, this.getFileName(ref))
    }
    return BASE + emitted.get(name)
  }
  // Collapse the whitespace between tags; fancyindex appends the path right after "<h1>".
  const html = (f: string, parts: Record<string, string>) =>
    readFileSync(at(`src/${f}`), 'utf8')
      .replace(/>\s*\n\s*</g, '><')
      .replace(/\/\.theme\/r\/([\w.-]+)/g, (_, name) => asset(f, name))
      .replace(/\{\{(\w+)\}\}/g, (_, k) => {
        const s = parts[k]
        if (s === undefined) this.error(`${f}: no value for {{${k}}}`)
        if (/<\/script/i.test(s)) this.error(`${f}: inlined ${k} contains </script`)
        return s
      })
      .trim()

  const before = html('nginx-before.html', { head, css: String((bundle[css[0]] as Rollup.OutputAsset).source).trim() })
  if (!before.endsWith('<h1>')) this.error('nginx-before.html must end with the <h1> fancyindex fills in')
  const after = html('nginx-after.html', { js })
  delete bundle[page.fileName]
  delete bundle[css[0]]
  this.emitFile({ type: 'asset', fileName: 'nginx-before.html', source: before })
  this.emitFile({ type: 'asset', fileName: 'nginx-after.html', source: after })
}

export default defineConfig({
  base: BASE,
  publicDir: false,
  plugins: [theme()],
  resolve: {
    // CSS url(/.theme/r/<name>) -> assets/<name>, so Vite hashes it like any other asset
    alias: [{ find: /^\/\.theme\/r\/(?=[\w.-]+\.(?:avif|webp|png|jpg|woff2)$)/, replacement: at('assets/') }],
  },
  // ascii: non-ASCII characters are escaped, as they were before Vite
  esbuild: { legalComments: 'none', charset: 'ascii' },
  worker: {
    format: 'iife',
    rollupOptions: { output: { entryFileNames: r(files.chunk), assetFileNames: r(files.asset) } },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target,
    assetsDir: 'r',
    // every asset stays a file under r/, never a data: URL
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: { page: at('src/page.js') },
      output: { entryFileNames: r(files.chunk), chunkFileNames: r(files.chunk), assetFileNames: r(files.asset) },
      // a cycle between modules can run one before its dependencies are initialized
      onwarn(warning, warn) {
        if (warning.code === 'CIRCULAR_DEPENDENCY') throw new Error(warning.message)
        warn(warning)
      },
    },
  },
})
