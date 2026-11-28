// Builds dist/, the contents of raw's /.theme/ folder, from index.html:
//   nginx-before.html, nginx-after.html  index.html cut at the listing slot into the fancyindex
//                                        header and footer, with boot/no-flash.ts, the CSS and
//                                        main.ts inlined
//   r/search.<hash>.js                   the search dialog, import()ed by the page once it is idle
//   r/worker.<hash>.js                   its worker (classic, IIFE)
//   r/<name>.<hash>.<ext>                every file from assets/ the HTML or the CSS references
// Every file under r/ has its content hash in its name, so it can be cached forever.
//
// In index.html and the CSS, refer to a file in assets/ as /assets/<name>; Vite swaps in the
// hashed URL it is deployed under, /.theme/r/<name>.<hash>.<ext>.
//
// `npm run dev` and `npm run preview` serve raw's folders on http://localhost:8080 (PORT) with this
// theme around the listings from RAW (raw.communitydragon.org), and pass everything else on to RAW.
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import { fancyindexDev, upstreamProxy } from '../../tooling/vite/fancyindex-dev.ts'
import { inlineScript } from '../../tooling/vite/inline-script.ts'
import { nginxPages } from '../../tooling/vite/nginx-pages.ts'

const BASE = '/.theme/'
const LIVE = 'https://raw.communitydragon.org'
const RAW = process.env.RAW || LIVE
const PORT = Number(process.env.PORT) || 8080
const SLOT = '{{index}}</h1>'
const target = ['chrome100', 'firefox100', 'safari15']
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url))
const files = { asset: '[name].[hash][extname]', chunk: '[name].[hash].js' }
const r = (f: string) => `r/${f}`

// Vite wraps import() in a helper that preloads the chunk's CSS and shared chunks. search.ts has
// neither (nginx-pages checks), so the helper only has to call the import.
const noPreloadHelper: Plugin = {
  name: 'raw:no-preload-helper',
  load: id => (id === '\0vite/preload-helper.js' ? 'export const __vitePreload = f => f()' : null),
}

// The page code (main.ts and what it imports) is inlined, so the search chunk can't import anything
// from it. A module both import (lib/dom.ts, lib/icons.ts) is resolved a second time under another
// id for search.ts, which bundles its own copy, as each file did when they were built separately.
const SEARCH = at('src/search/dialog/search.ts')
const OWN = '?search' // marks the modules search.ts imports
const ownSearchCopies: Plugin = {
  name: 'raw:own-search-copies',
  enforce: 'pre',
  async resolveId(source, importer, options) {
    if (!importer || source.includes('?') || (importer !== SEARCH && !importer.endsWith(OWN)))
      return null
    const res = await this.resolve(source, importer, { ...options, skipSelf: true })
    return res && !res.external && !res.id.includes('?') && !res.id.startsWith('\0')
      ? res.id + OWN
      : res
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
      slot: SLOT,
      headerEnd: '<h1>',
      footStart: '<p id="listing-no-matches" hidden>',
      base: BASE,
      origin: LIVE,
      inline: { entry: 'page', lazy: 'search' },
      // install-theme.sh checks the live footer for the search chunk it loads
      mark: { file: 'nginx-after.html', re: /r\/search\.[\w-]+\.js/ },
    }),
    fancyindexDev({ upstream: RAW, slot: SLOT, skip: /^\/(json|t|\.theme)\// }),
  ],
  server: { port: PORT, strictPort: true, proxy: upstreamProxy(RAW, BASE) },
  preview: { port: PORT, strictPort: true, proxy: upstreamProxy(RAW, BASE) },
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
      output: {
        entryFileNames: r(files.chunk),
        chunkFileNames: r(files.chunk),
        assetFileNames: r(files.asset),
      },
      // a cycle between modules can run one before its dependencies are initialized
      onwarn(warning, warn) {
        if (warning.code === 'CIRCULAR_DEPENDENCY') throw new Error(warning.message)
        warn(warning)
      },
    },
  },
})
