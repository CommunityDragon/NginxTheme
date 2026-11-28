// `vite` and `vite preview` answer folder URLs the way raw's nginx does: the header, the listing
// table fancyindex would write (rendered from raw's /json/ API by fancyindex.ts), then the footer.
//   dev      the header and footer are index.html as Vite serves it, so every edit shows at once
//   preview  they are the built nginx-before.html and nginx-after.html, the bytes production serves
// Everything else outside the base is raw's own: upstreamProxy() passes it through.
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { Connect, Plugin, ProxyOptions, ResolvedConfig } from 'vite'
import { type Entry, filterEntries, table } from './fancyindex.ts'
import { collapse, split } from './html.ts'

export interface FancyindexDevOptions {
  /** the server whose folders are listed */
  upstream: string
  /** where the table goes in index.html, as for nginx-pages */
  slot: string
  /** folder URLs that are not listings (raw's JSON API, thumbnails, the theme folder) */
  skip: RegExp
  /** the built header and footer, in the build's outDir */
  files?: { header: string; footer: string }
}

// fancyindex reads the folder on every request; /json/ is fetched again after this long
const TTL = 60_000

const literal = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function fancyindexDev(o: FancyindexDevOptions): Plugin {
  const files = o.files ?? { header: 'nginx-before.html', footer: 'nginx-after.html' }
  const cache = new Map<string, { at: number; entries: Entry[] }>()

  // The folder's entries as fancyindex lists them, or null when raw answers the URL with
  // anything but a listing (a 404, a redirect), which the proxy then passes on as it is.
  async function listing(pathname: string): Promise<Entry[] | null> {
    const hit = cache.get(pathname)
    if (hit && Date.now() - hit.at < TTL) return structuredClone(hit.entries)
    const r = await fetch(`${o.upstream}/json${pathname}`, { redirect: 'manual' })
    if (!r.ok) return null
    const entries = filterEntries((await r.json()) as Entry[])
    cache.set(pathname, { at: Date.now(), entries })
    return structuredClone(entries)
  }

  // `page` gives the halves around the slot: before ends with the <h1> the table continues
  const folders =
    (page: (url: string) => Promise<[before: string, after: string]>): Connect.NextHandleFunction =>
    async (req, res, next) => {
      try {
        const url = req.url ?? '/'
        const q = url.indexOf('?')
        const pathname = q < 0 ? url : url.slice(0, q)
        if (!['GET', 'HEAD'].includes(req.method ?? '') || !pathname.endsWith('/') || o.skip.test(pathname))
          return next()
        const entries = await listing(pathname)
        if (!entries) return next()
        const [before, after] = await page(url)
        // nginx sorts by the raw query string and shows the decoded path
        const body = before + table(decodeURIComponent(pathname), entries, q < 0 ? '' : url.slice(q + 1)) + after
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
        res.end(req.method === 'HEAD' ? undefined : body)
      } catch (e) {
        next(e)
      }
    }

  // prints where the listings are: Vite's own URLs point at the base, the theme folder
  const listingUrls = (config: ResolvedConfig, urls: { local: string[] } | null) => {
    for (const u of urls?.local ?? []) config.logger.info(`  ➜  Listings: ${new URL('/', u).href} (${o.upstream})`)
  }

  return {
    name: 'fancyindex-dev',
    configureServer(server) {
      const template = resolve(server.config.root, 'index.html')
      // used directly, not returned: it runs before Vite's own middlewares and the proxy
      server.middlewares.use(
        folders(async url =>
          split(
            collapse(await server.transformIndexHtml('/index.html', await readFile(template, 'utf8'), url)),
            o.slot,
          ),
        ),
      )
      const printUrls = server.printUrls.bind(server)
      server.printUrls = () => {
        printUrls()
        listingUrls(server.config, server.resolvedUrls)
      }
    },
    configurePreviewServer(server) {
      const dir = resolve(server.config.root, server.config.build.outDir)
      server.middlewares.use(
        folders(async () => [
          await readFile(resolve(dir, files.header), 'utf8'),
          await readFile(resolve(dir, files.footer), 'utf8'),
        ]),
      )
      const printUrls = server.printUrls.bind(server)
      server.printUrls = () => {
        printUrls()
        listingUrls(server.config, server.resolvedUrls)
      }
    },
  }
}

/** The dev and preview proxy: every URL outside `base` goes to `upstream`, as it would on raw. */
export function upstreamProxy(upstream: string, base: string): Record<string, ProxyOptions> {
  const own = new RegExp(`^https?://${literal(new URL(upstream).host)}(?=/|$)`)
  return {
    // in dev, Vite puts the base in front of the template's root URLs, /favicon.ico among them
    [`^${literal(base)}favicon\\.ico$`]: { target: upstream, changeOrigin: true, rewrite: () => '/favicon.ico' },
    [`^/(?!${literal(base.slice(1))})`]: {
      target: upstream,
      changeOrigin: true,
      // raw redirects a folder without its slash to an absolute URL; keep the browser here
      configure: proxy =>
        proxy.on('proxyRes', res => {
          const { location } = res.headers
          if (location) res.headers.location = location.replace(own, '') || '/'
        }),
    },
  }
}
