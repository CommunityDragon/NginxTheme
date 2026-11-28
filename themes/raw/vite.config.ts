// Builds dist/, the contents of raw's /.theme/ folder, from index.html:
//   nginx-before.html, nginx-after.html  index.html cut at the listing slot into the fancyindex
//                                        header and footer, with head.js, the CSS and page.js inlined
//   r/search.<hash>.js                   the search dialog, import()ed by page.js on first use
//   r/worker.<hash>.js                   its worker (classic, IIFE)
//   r/<name>.<hash>.<ext>                every file from assets/ the HTML or the CSS references
// Every file under r/ has its content hash in its name, so it can be cached forever.
//
// In index.html and the CSS, refer to a file in assets/ as /assets/<name>; Vite swaps in the
// hashed URL it is deployed under, /.theme/r/<name>.<hash>.<ext>.
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import { inlineScript } from '../../tooling/vite/inline-script.ts'
import { nginxPages } from '../../tooling/vite/nginx-pages.ts'

const BASE = '/.theme/'
const target = ['chrome100', 'firefox100', 'safari15']
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url))
const files = { asset: '[name].[hash][extname]', chunk: '[name].[hash].js' }
const r = (f: string) => `r/${f}`

// Vite wraps import() in a helper that preloads the chunk's CSS and shared chunks. search.js has
// neither (nginx-pages checks), so the helper only has to call the import.
const noPreloadHelper: Plugin = {
  name: 'raw:no-preload-helper',
  load: id => (id === '\0vite/preload-helper.js' ? 'export const __vitePreload = f => f()' : null),
}

// page.js is inlined, so the search chunk can't import anything from it. A module both import
// (icons.js) is resolved a second time under another id for search.js, which bundles its own copy,
// as each file did when they were built separately.
const SEARCH = at('src/search.js')
const OWN = '?search' // marks the modules search.js imports
const ownSearchCopies: Plugin = {
  name: 'raw:own-search-copies',
  enforce: 'pre',
  async resolveId(source, importer, options) {
    if (!importer || source.includes('?') || (importer !== SEARCH && !importer.endsWith(OWN))) return null
    const res = await this.resolve(source, importer, { ...options, skipSelf: true })
    return res && !res.external && !res.id.includes('?') && !res.id.startsWith('\0') ? res.id + OWN : res
  },
}

export default defineConfig({
  root: at('.'),
  base: BASE,
  publicDir: false,
  appType: 'custom',
  plugins: [
    noPreloadHelper,
    ownSearchCopies,
    inlineScript({ target }),
    nginxPages({
      slot: '{{index}}</h1>',
      headerEnd: '<h1>',
      footStart: '<p id="nm" hidden>',
      base: BASE,
      origin: 'https://raw.communitydragon.org',
      inline: { entry: 'page', lazy: 'search' },
      // install-theme.sh checks the live footer for the search chunk it loads
      mark: { file: 'nginx-after.html', re: /r\/search\.[\w-]+\.js/ },
    }),
  ],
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
      input: { page: at('index.html') },
      output: { entryFileNames: r(files.chunk), chunkFileNames: r(files.chunk), assetFileNames: r(files.asset) },
      // a cycle between modules can run one before its dependencies are initialized
      onwarn(warning, warn) {
        if (warning.code === 'CIRCULAR_DEPENDENCY') throw new Error(warning.message)
        warn(warning)
      },
    },
  },
})
